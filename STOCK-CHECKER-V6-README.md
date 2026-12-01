# Maliks Stock Checker V6 — replenishment and branch requisitions

Cumulative V1–V6 patch, including the V4 React lint hotfix. Back up or commit your current repository before extracting into its root. Existing independently modified files may require a merge. No additional migration is introduced in V6; existing migrations 0022 (branch stock orders), 0056/0057 (stock operations/ledger), 0072 (requests) and 0073 (minimums) must be applied. Run `npm run check`, then deploy using your normal workflow.

## Use
Open Store Operations → Stock Checker and select an authorised retail branch. Configure minimums in Stock Monitoring. In Stock replenishment & requisitions, filter by product name/code/category, see known below-minimum stock, current gap and existing open orders. Add up to 40 products, reduce proposed quantities if needed, choose priority and enter a reason. An authorised branch manager with Stock Orders access can send the basket. The saved reference is shown, with status `Sent to Warehouse`; review and track it in the existing Stock Orders / Buyer workflow. No supplier PO is automatically generated. Export current report page as CSV.

## Controls
- Suggested quantity = configured minimum minus recorded stock, only active catalogue, active ledger, known nonnegative balances and positive minimum. Unknown, unconfigured, negative and healthy balances excluded. Review negative balances separately.
- All existing nonterminal branch orders for a catalogue product (including drafts and returned orders) block the V6 suggestion, even where the order quantity is smaller than the gap. Open quantities are requested units, not confirmed receipts.
- Server validates scope, role, current gap, unique product IDs, positive quantities and open orders. A guarded SQL insert and line insert run in one D1 batch. A stable unique request reference permits retry. Stock balances are not updated or reserved.
- V6 uses existing branch stock orders, not supplier PO creation. Existing order workflow remains unchanged; pending supplier POs and transfers are not reconciled by V6. Manual legacy order creation can still bypass V6 recommendation checks. Buyer must confirm actual stock and purchasing commitments. No demand forecast or pack-size rules, external POS integration or automated notifications.
- V4 lint fix included; V5 branch monitoring is keyed by selected branch to reset old branch view.

## Verification
33 focused Node tests passed (27 existing, 6 V6), exercising SQLite statements with existing branch order schema, permission wiring, quantity validation, stale data, duplicate prevention, retry and no stock posting. TypeScript transpilation checks of changed TS/TSX files passed. Full dependency-based ESLint, type check, production build, browser and live D1 deployment are not verified in this environment; run the repository checks and smoke-test at a branch before rolling out.
