# Tests

No installation needed (Node.js 20+ only). Tests are not included in the installer.

| Command | What it checks |
|---|---|
| `npm test` | CAP NORD numbering (FCNC/DCNC), missing / next numbers, IPC channels, and the CAP NORD PDF (texts, N° Order, RIB, pages, notes, amount in words). Runs offline. |
| `npm run test:server` | **Read-only** check of the server: every company (MRY, CHAIMAE, MULTI, CAPNORD) answers, and saved CAP NORD numbers follow the format. Sends only GET requests: it never creates, changes or deletes data. |

Test another server (for example a new machine):

```powershell
$env:TEST_API_URL = "http://localhost:8001"; npm run test:server
```
