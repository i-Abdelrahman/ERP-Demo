# Crystal ERP V3 — interactive demo
Arabic RTL, Cairo font, desktop/mobile preview and three independent packages:
- /asas — inventory, master records, invoices, accounts, basic reports, one treasury.
- /pro — adds separate registers, multi-treasury, returns/counts, detailed reports, CSV and print/PDF.
- /premium — adds documents, aging, stock activity analysis, period lock, audit, backup/restore, email preview.
V3 has its own localStorage namespace. V2 data is not deleted or silently migrated. Data is illustrative and no live email, backend, or actual payments are enabled.

## Verification
npm ci; npm test; npm run build
Start preview with npm exec vite preview -- --host 127.0.0.1 --port 4173.
Run python tests/browser_smoke.py (requires Python Playwright/Chromium; CHROMIUM_PATH optional, BASE_URL configurable).

## Accounting model
Separate party, cash, stock movements and invoice header/lines. Sale/purchase approvals, payments, returns, transfers and counts are atomic state transactions. Weighted average stock cost, rounded currency, three-decimal quantities. No tax engine, statutory general ledger, multiuser or server authorization. Reports by invoice date reflect current net amounts after returns; historical accounting as-of reporting is not implemented. Closed periods are demo controls. CSV is Excel-compatible rather than native XLSX. PDF via browser printing. Production data requires an actual database and reviewed financial policies.

## Rollback
V2 release commit a8c6f1ce7b5d41a482773ed43284bdd6c09872d9; separate storage keys keep prior local demo data intact.
