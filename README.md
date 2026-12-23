# Crystal ERP — interactive demo

Arabic RTL, mobile-first, three independent demo packages:
- /asas — core sales, purchasing, inventory, accounts, expenses, reports
- /pro — adds returns, printing, stock count, alerts, cash and CSV
- /premium — adds quote-to-order-to-invoice, overdue receivables, local backup/restore, period lock, audit and email report preview

## Local verification

```sh
npm ci
npm test
npm run build
npm exec vite preview -- --host 127.0.0.1 --port 4173
```

With the preview server running, use Python Playwright and Chromium:
```sh
pip install playwright
python -m playwright install chromium
python tests/browser_smoke.py
```
Set CHROMIUM_PATH to an existing compatible Chromium executable if needed.

## Demo limitations
Each package uses independent browser localStorage, with resettable illustrative data and no login, server database, live email or real financial controls. The period lock is a simplified demo control that prevents edits to closed transactions. No production accounting certification. Backup files contain local demo data; restore replaces only the selected package after validation and confirmation.

## V2 release changes
Grouped invoice display and printing; live line totals and default prices; payment allocation; duplicate document conversion prevention; validated backup restore; period lock and report preview; tier-specific dashboard shortcuts; expanded tests.
