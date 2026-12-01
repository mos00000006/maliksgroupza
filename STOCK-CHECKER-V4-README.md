# Maliks Stock Checker V4 — Interbranch stock requests

Cumulative overlay for the original 1 December 2026 Hub archive, including V1–V3. Back up your repository and D1 database before deployment. If your local branch has unrelated changes to the same files, merge rather than blindly overwrite.

## Install
1. Extract this ZIP at the repository root (`maliksgroupza`, not inside another nested folder).
2. Run `npm run check` with the project's normal dependencies and Node >=22.13.
3. Apply `drizzle/0072_stock_checker_requests.sql` through the existing D1 migration pipeline, after prior migrations, especially 0056 and 0057. Confirm migration 0072 is unused in your current branch. Use `npm run db:migrate:local` for local testing; `npm run db:migrate:production` for the configured production database or your existing CI migration step. Do not run the production migration twice manually; Wrangler tracks applied migrations.
4. Deploy via the existing GitHub / Cloudflare workflow. Validate on a test branch first.

## Use
- Store Operations → Stock Checker V4. Choose the requesting branch from the top branch selector. Search or scan a product; add each item from the supplying branch into the enquiry basket.
- In Interbranch stock requests, select that supplying branch, enter the reason, and submit (1–40 products per request; separate request for each source).
- Only authorised branches from the current checker are selectable; single-branch users cannot request other branches until their access is extended. Staff at either participating branch can view the related request.
- A different source manager accepts/rejects. Acceptance creates one linked submitted stock transfer without stock movement. A second source manager approves or rejects the actual transfer using the V4 register or existing transfer register.
- Existing ledger triggers deduct source quantity at transfer approval if both ledgers are active. Source manager or DC/Transfers staff record dispatch reference. Destination manager, Receiving/GRV or DC/Transfers staff confirm full physical receipt with a note; existing separation-of-duties rules apply. Destination ledger credits on receipt. Dispatch itself does not post stock.
- Both inactive ledgers remain control-only, as in the original transfer workflow. Missing balances / insufficient source stock on active ledgers block posting. Requests do not reserve quantities.
- No partial receipt, quantity amendment, cancellation, auto-notifications, or external POS connection in V4. Do not confirm receipt if anything is missing or damaged. Escalate exceptions and follow management-approved corrective procedures. Transfer rejection closes that request; submit a replacement if needed.

## Verification
`node --test tests/stock-checker*.test.mjs`: 19 tests passed (12 existing and 7 new, including real SQLite migration/trigger tests and one static scope check). Full dependency installation, lint, production build, browser/device tests, actual Cloudflare D1 migration and live deployment not performed in this environment. Test with two source managers and a separate destination receiver before production use.
