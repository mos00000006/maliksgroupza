# Maliks Group Hub — Stock Checker
Patch for the supplied 1 December 2026 repository snapshot. Extract the contents into the root of the existing `maliksgroupza` repository (the folder containing `package.json`). Replace matching files. Do not extract into a new nested project.

## Install
1. Back up or commit your existing work before replacing files.
2. Copy the patch into the repository root.
3. In the VS Code terminal run `npm run check`. If successful, stage only the patch paths, commit, and push. Use the existing GitHub/Cloudflare deployment workflow.
4. Open Store Operations > Stock Checker, or `/stock-operations/checker` after signing in with a stock-authorised Hub account.

## Behaviour
- Search active catalogue by product name, internal code, or supplier SKU. A USB/Bluetooth scanner acting as a keyboard can enter an existing matching SKU; there is no universal barcode registry or camera scanner in this patch.
- Select a product to compare authorised active workspaces. An inactive ledger or an uninitialised SKU is displayed as unknown, never zero. The selected branch is highlighted and sorted first. Required-quantity filter, refresh and CSV export are included. CSV includes all permitted branches for the selected SKU, regardless of display filter.
- The underlying stock ledger is independent: sales, purchasing and external ERP/POS are not synchronised. Recorded stock is not guaranteed available for sale. Confirm physical stock before committing to a customer.
- Stock Checker is read-only; existing count workflow is accessible separately. No automatic adjustments or changes to existing balances or permissions.
- No new migration. Existing migrations 0025, 0056 and 0057 and authenticated Stock Operations access are required.

## Verification
18 targeted Node tests passed against the supplied SQLite stock schema, including the new checker tests, existing stock-ledger tests, stock-operations contract and stock-take tests. Changed TS/TSX files passed TypeScript transpile syntax validation. Full npm build/lint and Cloudflare deployment were not run in the execution environment (project dependencies not installed). Run `npm run check` before pushing. No production data or GitHub files were changed.
