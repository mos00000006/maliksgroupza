# Maliks Stock Checker V5 — Stock Monitoring Dashboard

Cumulative patch: contains V1–V5; extract at the repository root (the folder containing package.json), replacing matching files. Back up/commit local changes first. This patch was developed against the supplied 1 December 2026 archive and the V4 patch; reconcile any newer custom changes before replacing files.

## Installation
1. Run `npm run check` in the repository root.
2. Commit/push after successful checks.
3. Apply D1 migrations in sequence, including `0072_stock_checker_requests.sql` (V4, if not yet applied) and `0073_stock_checker_minimums.sql` (V5). Use the existing deployment workflow, or `npm run db:migrate:production` if you manage production migrations manually. Do not use both concurrently. Deploy only after migration success.
4. In Hub > Store Operations > Stock Checker, choose an authorised branch using the Stock Operations branch selector, then scroll to Stock monitoring dashboard.

## Dashboard
- Out of stock: active ledger and confirmed zero balance.
- Below minimum: positive recorded quantity below the branch/product minimum.
- Unknown: inactive/missing ledger or no initialized product balance; never treated as zero.
- No minimum: positive known balance without a configured threshold.
- At/above minimum: positive known balance equal to or above configured minimum.
- Status counts reflect search and category filters, before status selection. Reports include all active catalogue products, not an independently verified branch assortment. Results are 50 rows per page; CSV exports only the displayed page.
- Authorised branch stock managers with write access set or disable product-specific minimums; a reason is mandatory. Minimums use integer thousandths of a unit, between 0.001 and 1,000,000 units. No default policy is assumed. Change history is recorded in `stock_checker_minimum_audit`; audit history has no separate UI yet. Concurrent policy writes use last successful write; audit records each change.
- Find stock opens the existing exact reference lookup. Duplicate references require product selection.
- No automatic orders, reservations, notifications, ledger changes or external POS connections. The dashboard is an on-demand alert view, not a scheduled alert service.

## Verification
`node --test tests/stock-checker*.test.mjs`: 27 tests passed against the supplied ledger migrations (including eight new V5 tests). API authorization checks in tests are source assertions, not live session integration tests. Full dependency-backed lint/build, browser tests and live D1 deployment remain outstanding; run `npm run check` and test permissions using a manager and a read-only employee before rollout.
