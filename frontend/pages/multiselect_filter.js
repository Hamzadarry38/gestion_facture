// Reusable multi-select dropdown filter component.
// Lets the user pick several values at once (like the "search type" dropdown).
// Usage:
//   MultiSelectFilter.init('hostElementId', {
//       options: [{ value: '01', label: 'Janvier' }, ...],
//       placeholder: 'Tous',
//       allLabel: 'Tous',
//       onChange: () => filterInvoices()
//   });
//   MultiSelectFilter.setOptions('hostElementId', newOptions); // for dynamic lists (clients)
//   MultiSelectFilter.getValues('hostElementId'); // -> array of selected values ([] means none selected = treat as "all")
//   MultiSelectFilter.clear('hostElementId');
(function () {
    const registry = new Map();

    function buildCheckbox(active) {
        const box = document.createElement('span');
        box.style.cssText = 'width:14px;height:14px;border-radius:3px;border:1.5px solid ' +
            (active ? '#4caf50' : '#555') + ';display:inline-flex;align-items:center;justify-content:center;' +
            'font-size:0.65rem;flex-shrink:0;transition:all 0.12s;color:#fff;background:' +
            (active ? '#4caf50' : 'transparent') + ';';
        box.textContent = active ? '\u2713' : '';
        return box;
    }

    function updateDisplayText(state) {
        const selected = Array.from(state.selected);
        const textEl = state.displayText;
        if (selected.length === 0) {
            textEl.textContent = state.placeholder;
        } else if (selected.length === 1) {
            const opt = state.options.find(o => o.value === selected[0]);
            textEl.textContent = opt ? opt.label : selected[0];
        } else if (selected.length === 2) {
            textEl.textContent = selected.map(v => {
                const opt = state.options.find(o => o.value === v);
                return opt ? opt.label : v;
            }).join(', ');
        } else {
            textEl.textContent = selected.length + ' sélectionnés';
        }
    }

    function updateAllRowLabel(state) {
        const allSelected = state.options.length > 0 &&
            state.options.every(o => state.selected.has(o.value));
        state.allText.textContent = allSelected ? 'Désélectionner tout' : 'Sélectionner tout';
    }

    function renderOptions(state) {
        state.optionsContainer.innerHTML = '';
        state.options.forEach((opt, idx) => {
            const row = document.createElement('div');
            row.style.cssText = 'display:flex;align-items:center;gap:0.6rem;padding:0.45rem 0.7rem;cursor:pointer;transition:background 0.12s;' +
                (idx > 0 ? 'border-top:1px solid #2a2a2a;' : '');
            row.onmouseover = () => { row.style.background = '#2d2d30'; };
            row.onmouseout = () => { row.style.background = 'transparent'; };

            const active = state.selected.has(opt.value);
            const box = buildCheckbox(active);
            const label = document.createElement('span');
            label.style.cssText = 'color:#d4d4d4;font-size:0.82rem;';
            label.textContent = opt.label;

            row.appendChild(box);
            row.appendChild(label);
            row.addEventListener('click', (e) => {
                e.stopPropagation();
                if (state.selected.has(opt.value)) state.selected.delete(opt.value);
                else state.selected.add(opt.value);
                renderOptions(state);
                updateDisplayText(state);
                updateAllRowLabel(state);
                if (typeof state.onChange === 'function') state.onChange();
            });
            state.optionsContainer.appendChild(row);
        });
        updateAllRowLabel(state);
    }

    function init(hostId, config) {
        const host = document.getElementById(hostId);
        if (!host) return;

        const state = {
            hostId,
            hostEl: host,
            options: (config.options || []).slice(),
            selected: new Set(),
            placeholder: config.placeholder || 'Tous',
            onChange: config.onChange
        };

        host.innerHTML = '';
        host.style.position = 'relative';

        // Display box
        const display = document.createElement('div');
        display.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:0.45rem 0.7rem;' +
            'background:#252526;border:1px solid #3e3e42;border-radius:6px;cursor:pointer;transition:all 0.15s;user-select:none;';
        const displayText = document.createElement('span');
        displayText.style.cssText = 'color:#ccc;font-size:0.82rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0;';
        displayText.textContent = state.placeholder;
        const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        arrow.setAttribute('width', '12');
        arrow.setAttribute('height', '12');
        arrow.setAttribute('viewBox', '0 0 24 24');
        arrow.setAttribute('fill', 'none');
        arrow.setAttribute('stroke', '#666');
        arrow.setAttribute('stroke-width', '2.5');
        arrow.style.cssText = 'flex-shrink:0;transition:transform 0.2s;margin-left:0.4rem;';
        arrow.innerHTML = '<polyline points="6 9 12 15 18 9"/>';
        display.appendChild(displayText);
        display.appendChild(arrow);

        // Dropdown
        const dropdown = document.createElement('div');
        dropdown.style.cssText = 'display:none;position:absolute;top:calc(100% + 3px);left:0;right:0;background:#252526;' +
            'border:1px solid #3e3e42;border-radius:6px;z-index:9999;box-shadow:0 6px 18px rgba(0,0,0,0.5);' +
            'max-height:300px;overflow-y:auto;';

        // "Select all" row
        const allRow = document.createElement('div');
        allRow.style.cssText = 'display:flex;align-items:center;gap:0.6rem;padding:0.55rem 0.7rem;cursor:pointer;' +
            'background:#2a2a2e;border-bottom:2px solid #3e3e42;transition:background 0.12s;';
        allRow.onmouseover = () => { allRow.style.background = '#323235'; };
        allRow.onmouseout = () => { allRow.style.background = '#2a2a2e'; };
        const allCheck = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        allCheck.setAttribute('width', '14');
        allCheck.setAttribute('height', '14');
        allCheck.setAttribute('viewBox', '0 0 24 24');
        allCheck.setAttribute('fill', 'none');
        allCheck.setAttribute('stroke', '#4caf50');
        allCheck.setAttribute('stroke-width', '2.5');
        allCheck.style.flexShrink = '0';
        allCheck.innerHTML = '<polyline points="20 6 9 17 4 12"/>';
        const allText = document.createElement('span');
        allText.style.cssText = 'color:#4caf50;font-size:0.82rem;font-weight:600;';
        allText.textContent = 'Sélectionner tout';
        allRow.appendChild(allCheck);
        allRow.appendChild(allText);

        const optionsContainer = document.createElement('div');

        dropdown.appendChild(allRow);
        dropdown.appendChild(optionsContainer);

        host.appendChild(display);
        host.appendChild(dropdown);

        state.display = display;
        state.displayText = displayText;
        state.arrow = arrow;
        state.dropdown = dropdown;
        state.allText = allText;
        state.optionsContainer = optionsContainer;

        // Toggle open/close
        display.addEventListener('click', (e) => {
            e.stopPropagation();
            const isOpen = dropdown.style.display !== 'none';
            // Close any other open dropdowns
            registry.forEach(s => {
                if (s !== state) closeDropdown(s);
            });
            if (isOpen) closeDropdown(state);
            else openDropdown(state);
        });

        // Select all / deselect all
        allRow.addEventListener('click', (e) => {
            e.stopPropagation();
            const allSelected = state.options.length > 0 &&
                state.options.every(o => state.selected.has(o.value));
            if (allSelected) {
                state.selected.clear();
            } else {
                state.options.forEach(o => state.selected.add(o.value));
            }
            renderOptions(state);
            updateDisplayText(state);
            updateAllRowLabel(state);
            if (typeof state.onChange === 'function') state.onChange();
        });

        renderOptions(state);
        updateDisplayText(state);

        registry.set(hostId, state);
    }

    function openDropdown(state) {
        state.dropdown.style.display = 'block';
        state.display.style.borderColor = '#4caf50';
        state.display.style.background = '#2a2a2e';
        state.arrow.style.transform = 'rotate(180deg)';
    }

    function closeDropdown(state) {
        state.dropdown.style.display = 'none';
        state.display.style.borderColor = '#3e3e42';
        state.display.style.background = '#252526';
        state.arrow.style.transform = 'rotate(0deg)';
    }

    function setOptions(hostId, options) {
        const state = registry.get(hostId);
        if (!state) return;
        const validValues = new Set((options || []).map(o => o.value));
        // Drop selections that no longer exist
        Array.from(state.selected).forEach(v => {
            if (!validValues.has(v)) state.selected.delete(v);
        });
        state.options = (options || []).slice();
        renderOptions(state);
        updateDisplayText(state);
    }

    function getValues(hostId) {
        const state = registry.get(hostId);
        if (!state) return [];
        return Array.from(state.selected);
    }

    function setValues(hostId, values) {
        const state = registry.get(hostId);
        if (!state) return;
        state.selected = new Set(values || []);
        renderOptions(state);
        updateDisplayText(state);
    }

    function clear(hostId) {
        const state = registry.get(hostId);
        if (!state) return;
        state.selected.clear();
        renderOptions(state);
        updateDisplayText(state);
    }

    function isInitialized(hostId) {
        const state = registry.get(hostId);
        if (!state) return false;
        // If the page was re-rendered (navigate away then back), the host <div> with this
        // id is a NEW element and the old one is detached. In that case we must re-init.
        const current = document.getElementById(hostId);
        if (!current || current !== state.hostEl || current.childNodes.length === 0) {
            return false;
        }
        return true;
    }

    // Global outside-click closes all dropdowns
    document.addEventListener('click', function (e) {
        registry.forEach(state => {
            const host = document.getElementById(state.hostId);
            if (host && !host.contains(e.target)) {
                closeDropdown(state);
            }
        });
    });

    window.MultiSelectFilter = { init, setOptions, getValues, setValues, clear, isInitialized };
})();
