# Maliks Hub — Stock Checker V2
Cumulative patch: includes all Stock Checker V1 files plus the V2 enquiry module. Apply to the supplied 1 December repository or to V1. Back up current changes first, and reconcile any edits made to matching files since that snapshot. Extract into the existing repository root (the folder containing package.json), not a nested folder.

## V2 additions
- Filter positive stock, insufficient stock, sufficient stock, zero and unknown. Sort highest recorded stock first or selected branch first. Required quantity gap excludes unknown balances.
- Add any authorised branch/product combination to the enquiry basket. Adding the same pair again updates its quantity and snapshot. Search additional products without losing the basket. Remove individual lines or clear the basket.
- Copy a structured enquiry for manual sharing or download it as a plain-text file. The enquiry asks the recipient to confirm physical stock and collection/transfer date. Nothing is automatically transmitted or reserved.
- Basket is temporary and resets when leaving Stock Checker or switching selected branch. Stock quantities are lookup snapshots, not real-time sellable stock. Refresh and re-add to update a line.
- Existing server-side branch permissions and read-only checker remain unchanged. No migration or new external integration.

## Installation and verification
Run `npm run check` in the repository root. Review changes, commit and push via your normal deployment process. Open Store Operations > Stock Checker.
Seven targeted Node tests passed (three V1 and four V2). Changed TSX files passed TypeScript syntax transpilation. Full build, lint, browser testing and production deployment have not been performed because project dependencies are not installed in this environment. No live branch stock or production data was changed.
