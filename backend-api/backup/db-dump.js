// Full logical dump of the "public" schema without pg_dump:
//   schema-pre.sql   extensions, enum types, sequences, functions, tables (columns + defaults)
//   data/<table>.jsonl  one JSON array per row, values in PostgreSQL text format (exact: bytea, numeric, arrays, json...)
//   schema-post.sql  primary keys, unique/check constraints, indexes, foreign keys, triggers, views
//   manifest.json    tables, columns, row counts, sequence values
// restoreDatabase() rebuilds a database (that must be empty) from those files.
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const RAW_TYPES = { getTypeParser: () => (value) => value };
const FETCH_SIZE = 500;

function q(name) {
    return '"' + String(name).replace(/"/g, '""') + '"';
}

function lit(value) {
    return "'" + String(value).replace(/'/g, "''") + "'";
}

async function waitDrain(stream) {
    await new Promise((resolve) => stream.once('drain', resolve));
}

async function closeStream(stream) {
    await new Promise((resolve, reject) => {
        stream.on('error', reject);
        stream.end(resolve);
    });
}

async function readSchema(client, versionNum) {
    const hasGenerated = versionNum >= 120000;
    const hasProkind = versionNum >= 110000;

    const tables = (await client.query(`
        SELECT c.oid, c.relname
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
          AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = c.oid AND d.deptype = 'e')
        ORDER BY c.relname`)).rows;

    for (const table of tables) {
        table.columns = (await client.query(`
            SELECT a.attname AS name,
                   format_type(a.atttypid, a.atttypmod) AS type,
                   a.attnotnull AS notnull,
                   pg_get_expr(d.adbin, d.adrelid) AS def,
                   a.attidentity AS identity,
                   ${hasGenerated ? 'a.attgenerated' : "''"} AS generated
            FROM pg_attribute a
            LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
            WHERE a.attrelid = $1 AND a.attnum > 0 AND NOT a.attisdropped
            ORDER BY a.attnum`, [table.oid])).rows;

        table.constraints = (await client.query(`
            SELECT conname AS name, contype AS type, pg_get_constraintdef(oid) AS def
            FROM pg_constraint
            WHERE conrelid = $1 AND contype IN ('p', 'u', 'c', 'f', 'x')
            ORDER BY CASE contype WHEN 'p' THEN 0 WHEN 'u' THEN 1 WHEN 'c' THEN 2 WHEN 'x' THEN 3 ELSE 4 END, conname`,
            [table.oid])).rows;

        table.indexes = (await client.query(`
            SELECT pg_get_indexdef(i.indexrelid) AS def
            FROM pg_index i
            WHERE i.indrelid = $1
              AND NOT EXISTS (SELECT 1 FROM pg_constraint c WHERE c.conindid = i.indexrelid AND c.conrelid = i.indrelid)
            ORDER BY i.indexrelid`, [table.oid])).rows.map((r) => r.def);

        table.triggers = (await client.query(`
            SELECT pg_get_triggerdef(t.oid) AS def
            FROM pg_trigger t
            WHERE t.tgrelid = $1 AND NOT t.tgisinternal
            ORDER BY t.tgname`, [table.oid])).rows.map((r) => r.def);
    }

    const extensions = (await client.query(
        `SELECT extname FROM pg_extension WHERE extname <> 'plpgsql' ORDER BY extname`)).rows.map((r) => r.extname);

    const enums = (await client.query(`
        SELECT t.typname AS name, array_agg(e.enumlabel::text ORDER BY e.enumsortorder) AS labels
        FROM pg_type t
        JOIN pg_enum e ON e.enumtypid = t.oid
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE n.nspname = 'public'
        GROUP BY t.typname ORDER BY t.typname`)).rows;

    // Sequences: "internal" ones (deptype 'i') belong to identity columns and are recreated by the column itself
    const sequences = (await client.query(`
        SELECT c.relname AS name, format_type(s.seqtypid, NULL) AS type,
               s.seqstart AS start, s.seqincrement AS increment, s.seqmin AS min, s.seqmax AS max,
               s.seqcache AS cache, s.seqcycle AS cycle,
               dep.deptype AS dep_type, tc.relname AS owner_table, a.attname AS owner_column
        FROM pg_sequence s
        JOIN pg_class c ON c.oid = s.seqrelid
        JOIN pg_namespace n ON n.oid = c.relnamespace
        LEFT JOIN pg_depend dep ON dep.objid = c.oid AND dep.classid = 'pg_class'::regclass
             AND dep.refclassid = 'pg_class'::regclass AND dep.deptype IN ('a', 'i')
        LEFT JOIN pg_class tc ON tc.oid = dep.refobjid
        LEFT JOIN pg_attribute a ON a.attrelid = dep.refobjid AND a.attnum = dep.refobjsubid
        WHERE n.nspname = 'public'
        ORDER BY c.relname`)).rows;
    for (const seq of sequences) {
        const state = (await client.query(`SELECT last_value, is_called FROM ${q(seq.name)}`)).rows[0];
        seq.last_value = String(state.last_value);
        seq.is_called = state.is_called;
    }

    const functions = (await client.query(`
        SELECT pg_get_functiondef(p.oid) AS def
        FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND ${hasProkind ? "p.prokind IN ('f', 'p')" : 'NOT p.proisagg'}
          AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e')
        ORDER BY p.proname, p.oid`)).rows.map((r) => r.def);

    const views = (await client.query(`
        SELECT c.relname AS name, pg_get_viewdef(c.oid, true) AS def
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind = 'v'
        ORDER BY c.oid`)).rows;

    return { tables, extensions, enums, sequences, functions, views };
}

function buildPreSql(schema) {
    const lines = [
        '-- Schema (part 1/2): run before loading the data',
        'SET check_function_bodies = false;',
        ''
    ];
    for (const ext of schema.extensions) lines.push(`CREATE EXTENSION IF NOT EXISTS ${q(ext)};`);
    for (const en of schema.enums) {
        lines.push(`CREATE TYPE ${q(en.name)} AS ENUM (${en.labels.map(lit).join(', ')});`);
    }
    for (const seq of schema.sequences) {
        if (seq.dep_type === 'i') continue;
        lines.push(`CREATE SEQUENCE ${q(seq.name)} AS ${seq.type} INCREMENT BY ${seq.increment} ` +
            `MINVALUE ${seq.min} MAXVALUE ${seq.max} START WITH ${seq.start} CACHE ${seq.cache}` +
            `${seq.cycle ? ' CYCLE' : ' NO CYCLE'};`);
    }
    for (const fn of schema.functions) lines.push(fn.trim().replace(/;?$/, ';'));
    lines.push('');
    for (const table of schema.tables) {
        const cols = table.columns.map((c) => {
            let col = `    ${q(c.name)} ${c.type}`;
            if (c.generated === 's') col += ` GENERATED ALWAYS AS (${c.def}) STORED`;
            else if (c.identity === 'a') col += ' GENERATED ALWAYS AS IDENTITY';
            else if (c.identity === 'd') col += ' GENERATED BY DEFAULT AS IDENTITY';
            else if (c.def !== null) col += ` DEFAULT ${c.def}`;
            if (c.notnull) col += ' NOT NULL';
            return col;
        });
        lines.push(`CREATE TABLE ${q(table.relname)} (\n${cols.join(',\n')}\n);`);
    }
    return lines.join('\n') + '\n';
}

function buildPostSql(schema) {
    const lines = ['-- Schema (part 2/2): run after loading the data', ''];
    for (const table of schema.tables) {
        for (const con of table.constraints.filter((c) => c.type !== 'f')) {
            lines.push(`ALTER TABLE ${q(table.relname)} ADD CONSTRAINT ${q(con.name)} ${con.def};`);
        }
    }
    for (const table of schema.tables) {
        for (const idx of table.indexes) lines.push(idx + ';');
    }
    for (const table of schema.tables) {
        for (const con of table.constraints.filter((c) => c.type === 'f')) {
            lines.push(`ALTER TABLE ${q(table.relname)} ADD CONSTRAINT ${q(con.name)} ${con.def};`);
        }
    }
    for (const seq of schema.sequences) {
        if (seq.dep_type === 'a' && seq.owner_table && seq.owner_column) {
            lines.push(`ALTER SEQUENCE ${q(seq.name)} OWNED BY ${q(seq.owner_table)}.${q(seq.owner_column)};`);
        }
    }
    for (const seq of schema.sequences) {
        const target = seq.dep_type === 'i'
            ? `pg_get_serial_sequence(${lit(q(seq.owner_table))}, ${lit(seq.owner_column)})`
            : lit(q(seq.name));
        lines.push(`SELECT setval(${target}, ${seq.last_value}, ${seq.is_called});`);
    }
    for (const table of schema.tables) {
        for (const trg of table.triggers) lines.push(trg + ';');
    }
    for (const view of schema.views) {
        lines.push(`CREATE VIEW ${q(view.name)} AS\n${view.def.trim().replace(/;$/, '')};`);
    }
    return lines.join('\n') + '\n';
}

/**
 * Dumps the whole public schema of the database behind `pool` into `outDir`.
 * Runs in one REPEATABLE READ READ ONLY transaction: every table comes from the same instant.
 */
async function dumpDatabase(pool, outDir) {
    fs.mkdirSync(path.join(outDir, 'data'), { recursive: true });
    const client = await pool.connect();
    try {
        await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
        await client.query("SET LOCAL TIME ZONE 'UTC'");
        await client.query("SET LOCAL DateStyle = 'ISO, YMD'");
        await client.query("SET LOCAL IntervalStyle = 'postgres'");
        await client.query('SET LOCAL extra_float_digits = 3');
        await client.query("SET LOCAL bytea_output = 'hex'");

        const versionNum = Number((await client.query('SHOW server_version_num')).rows[0].server_version_num);
        const serverVersion = (await client.query('SHOW server_version')).rows[0].server_version;
        const database = (await client.query('SELECT current_database() AS db')).rows[0].db;
        const schema = await readSchema(client, versionNum);

        fs.writeFileSync(path.join(outDir, 'schema-pre.sql'), buildPreSql(schema));
        fs.writeFileSync(path.join(outDir, 'schema-post.sql'), buildPostSql(schema));

        const manifestTables = [];
        let totalRows = 0;
        for (const table of schema.tables) {
            const columns = table.columns.filter((c) => c.generated !== 's');
            const file = `data/${table.relname}.jsonl`;
            const out = fs.createWriteStream(path.join(outDir, file), { encoding: 'utf8' });
            let rows = 0;
            const selectList = columns.length ? columns.map((c) => q(c.name)).join(', ') : 'NULL';
            await client.query(`DECLARE backup_cursor NO SCROLL CURSOR FOR SELECT ${selectList} FROM ${q(table.relname)}`);
            for (;;) {
                const res = await client.query({ text: `FETCH ${FETCH_SIZE} FROM backup_cursor`, rowMode: 'array', types: RAW_TYPES });
                if (!res.rows.length) break;
                for (const row of res.rows) {
                    if (!out.write(JSON.stringify(columns.length ? row : []) + '\n')) await waitDrain(out);
                }
                rows += res.rows.length;
            }
            await client.query('CLOSE backup_cursor');
            await closeStream(out);
            totalRows += rows;
            manifestTables.push({
                name: table.relname,
                file,
                rows,
                columns: columns.map((c) => ({ name: c.name, type: c.type })),
                identityAlways: table.columns.some((c) => c.identity === 'a')
            });
        }
        await client.query('COMMIT');

        const manifest = {
            format: 'gestion-facture-db-v1',
            createdAt: new Date().toISOString(),
            database,
            serverVersion,
            tables: manifestTables,
            totalRows,
            sequences: schema.sequences.length,
            views: schema.views.length,
            functions: schema.functions.length
        };
        fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
        return manifest;
    } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
    } finally {
        client.release();
    }
}

async function insertBatch(client, table, columns, rows) {
    const values = [];
    const groups = rows.map((row) => {
        const params = row.map((value) => {
            values.push(value);
            return `$${values.length}`;
        });
        return `(${params.join(', ')})`;
    });
    const override = table.identityAlways ? ' OVERRIDING SYSTEM VALUE' : '';
    await client.query(
        `INSERT INTO ${q(table.name)} (${columns.map(q).join(', ')})${override} VALUES ${groups.join(', ')}`,
        values
    );
}

/**
 * Rebuilds the database behind `pool` from a dump folder.
 * By default the database must have no tables in "public". With { replace: true } the current "public"
 * schema is dropped and rebuilt (used by the import from the app, after a safety backup).
 * Everything runs in one transaction: on any error the database is left exactly as it was.
 */
async function restoreDatabase(pool, dumpDir, options = {}) {
    const opts = typeof options === 'function' ? { log: options } : options;
    const log = opts.log || (() => {});
    const manifest = JSON.parse(fs.readFileSync(path.join(dumpDir, 'manifest.json'), 'utf8'));
    if (manifest.format !== 'gestion-facture-db-v1') throw new Error(`unknown dump format: ${manifest.format}`);

    const client = await pool.connect();
    try {
        const existing = (await client.query(
            `SELECT count(*)::int AS n FROM pg_tables WHERE schemaname = 'public'`)).rows[0].n;
        if (existing > 0 && !opts.replace) {
            throw new Error('the target database already has tables: restore only into a new, empty database');
        }
        await client.query('BEGIN');
        if (opts.replace) {
            // Inside the transaction: if anything below fails, the old schema and data come back untouched
            await client.query('DROP SCHEMA public CASCADE');
            await client.query('CREATE SCHEMA public');
            await client.query('GRANT ALL ON SCHEMA public TO PUBLIC');
        }
        await client.query(fs.readFileSync(path.join(dumpDir, 'schema-pre.sql'), 'utf8'));
        let restoredRows = 0;
        for (const table of manifest.tables) {
            const columns = table.columns.map((c) => c.name);
            const maxRows = Math.max(1, Math.floor(30000 / Math.max(1, columns.length)));
            const input = fs.createReadStream(path.join(dumpDir, table.file), { encoding: 'utf8' });
            const lines = readline.createInterface({ input, crlfDelay: Infinity });
            let batch = [];
            let count = 0;
            for await (const line of lines) {
                if (!line) continue;
                batch.push(JSON.parse(line));
                if (batch.length >= maxRows) {
                    await insertBatch(client, table, columns, batch);
                    count += batch.length;
                    batch = [];
                }
            }
            if (batch.length) {
                if (columns.length) await insertBatch(client, table, columns, batch);
                else for (let i = 0; i < batch.length; i++) await client.query(`INSERT INTO ${q(table.name)} DEFAULT VALUES`);
                count += batch.length;
            }
            if (count !== table.rows) throw new Error(`${table.name}: ${count} rows read, ${table.rows} expected`);
            restoredRows += count;
            log(`  ${table.name}: ${count}`);
        }
        await client.query(fs.readFileSync(path.join(dumpDir, 'schema-post.sql'), 'utf8'));
        await client.query('COMMIT');
        return { tables: manifest.tables.length, rows: restoredRows };
    } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
    } finally {
        client.release();
    }
}

module.exports = { dumpDatabase, restoreDatabase };
