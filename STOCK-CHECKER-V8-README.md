# Stock Checker V8 — Stock Controller Professional

Cumulative patch: includes V1–V7 and the V4 React lint hotfix. Extract into the repository root after backing up local modifications. Only patch files are included, not a complete repository. Run `npm run check`, then commit/push. Apply D1 migrations through the existing deployment workflow, including `0072`, `0073`, `0074` if not applied, and new `0075_stock_checker_sales.sql`. Do not use this patch if those migration numbers have since been reused for unrelated changes without reconciling them first.

## Import workflow
1. Open Stock Checker, select an authorised branch, find Stock Controller Professional.
2. Select the final completed month, download the CSV template. The header contains actual calendar month labels in oldest-to-newest order (13 months).
3. Reformat the source report to exactly that header, one active catalogue code per row, optional supplier field, 13 numeric net unit quantities. Preserve leading zeros as text. Enter explicit 0 for months without sales; blank values are rejected. Up to 100 products per batch. Quantities in units, with up to 3 decimals, no thousands separators. The native Touch365 Excel/CSV export is not yet directly mapped; do not import a raw report without reformatting.
4. Enter the source/reference, validate, inspect the mapping and totals, then confirm. A new import supersedes matching branch/product/period rows only; earlier batches remain in history. A missing product is not treated as a zero-sales item.
5. Filter the report by movement, department, supplier or product and export the displayed page. All KPI counts cover the filtered branch and period, before movement filter/pagination.

## Policy and limitations
- Dead/zero sales: total 0; slow: positive total under 6; regular: 6 to under 13; fast: 13 or more units in 13 months. These are initial policy defaults, not a universal inventory benchmark. Any negative month is classified for manual review even when net total is positive. Zero/slow lines are highlighted and do not receive automatic replenishment targets.
- Average = sum of 13 months / 13. For regular and fast products only, min = ceil(average) units and max = ceil(2 x average) units. Fractional quantities are supported for sales and recorded stock; policy targets round up to whole units, so review selling units and supplier pack sizes.
- Reorder = max minus confirmed Hub ledger stock, only if below min and no open branch order. Excess = positive stock above max. Historical periods are available but reorder/excess suggestions require the latest completed month. Unknown, inactive or negative balances do not generate suggestions. V7 external POS stock observations are not used for these calculations; reconcile ledger balances separately.
- Find excess at branches compares only permitted branches with same-period sales and confirmed positive excess. Each suggested transfer is an alternative capped by source excess and destination reorder, not a combined allocation or stock reservation. Pending transfers, open supplier POs and lead times are not automatically accounted for.
- Supplier name is supplied by the sales report, not a verified supplier master link. No supplier PO, stock order, stock adjustment, transfer or minimum-stock policy is automatically created or changed. V6 remains available for separately configured minimum-based branch requisitions; V8 recommendations are advisory and CSV exportable.
- No automatic live POS integration, direct native XLSX ingestion or scheduled imports in this release. Actual Touch365 report headers are required to build a native import mapping. Import history records actor, source, timestamp and row count.

## Verification
47 targeted Node/SQLite Stock Checker tests passed against the supplied Hub source with cumulative patch applied, including 8 new V8 tests. TypeScript syntax transpilation checked; full dependency-backed ESLint, type checking, build, live D1 deployment and browser testing remain required.
