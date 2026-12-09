# Maliks Group Hub: 2027 consolidated readiness release

## Scope and evidence
V1 deployed (400 tests passed); V2 deployed (404 passed). This release adds read-only 2027 Readiness diagnostics inside System Control Centre, archives the supplied V7.3 Apps Script in source control, adds regression and local browser tests, improves snapshot labels/metadata checks, and fixes selected unused code and unstable memo dependencies. It does not certify live operations or change existing branch identifiers, purchase orders, stock or financial records. The live Apps Script was not accessed.

## Purchase order sync
`GOOGLE-SHEETS-SETUP/PO_V7.gs` is the previously supplied V7.3 source, not a new script deployment. Compare it against the installed Apps Script before any update. Preserve current Code.gs helpers, properties, dropdowns and triggers. Run checkPoBranchNames, diagnosePoV7, then syncPoV7Now as needed, reviewing all 19 names, all errors and active counts; never archive based on a filtered view. Test additions, edits in both directions, partial receipt, re-entered archived records, and deletion of a dedicated test PO only (two valid scans at least 60 seconds apart). Confirm spreadsheet and Hub independently. Readiness shows the last recorded service change, not a heartbeat.

## Backup and recovery
Existing in-Hub snapshots are restricted partial JSON exports. They do not represent a consistent point-in-time database or include R2 documents. An object/size match is not a restore test. Treat all snapshots as confidential. New snapshots include a SHA-256 metadata checksum, but the metadata check alone does not verify content.

The opt-in encrypted export workflow is disabled until HUB_BACKUPS_ENABLED=true. Before enabling, create an offline recovery keypair, independently verify the recipient fingerprint, keep the private key securely offline and test decryption. Configure repository variable HUB_BACKUP_RECIPIENT to the full public key fingerprint; secrets HUB_BACKUP_PUBLIC_KEY (armored public key), HUB_BACKUP_D1_TOKEN (least privilege D1 export permission), HUB_BACKUP_R2_ACCESS_KEY and HUB_BACKUP_R2_SECRET_KEY (read-only access to the Hub files bucket), and existing CLOUDFLARE_ACCOUNT_ID and MALIKS_GROUP_D1_DATABASE_ID. Review private repository/access policy, storage charges, backup size, and artifact retention. No private key belongs in CI. The workflow runs daily at 03:15 SAST once enabled; only the encrypted archive is uploaded (14-day artifact retention). Export is sequential, not atomic; consider a quiet trading window and separately verify Cloudflare point-in-time recovery. Download and retain encrypted copies in an approved independent recovery vault. Do not rely on GitHub retention alone.
The shell script can also run on a trusted administrator machine with npm ci, Wrangler, AWS CLI and GPG; pass an absolute new encrypted output path outside the repo. It does not write production data.
Recovery drill: decrypt to an isolated secured machine, verify SHA256SUMS, import D1 export into an isolated non-production database, restore R2 files into a separate private test bucket, map only test bindings, disable scheduled jobs and external messages, compare record counts and sample files, test branch users, and record RPO/RTO. Never execute restore against live D1 without approved downtime, fresh backup, and rollback plan. Restore the separate Operations Workers and Apps Script settings under their own tested recovery procedures.

## Browser testing
The browser smoke workflow builds the Hub and uses a disposable local D1 database with no production credentials. Desktop and mobile scenarios simulate a financial source failure and confirm failed figures are hidden. It is separate from the production deploy workflow and is not a comprehensive acceptance suite. Do not mark it passed until the workflow succeeds. Extend with catalogue edit, tasks, checklists, PO and role scenarios in an isolated environment.

## 2027 release acceptance (all required)
- Latest production deployment and automated regression tests pass.
- System Control Centre > 2027 Readiness: resolve or document all attention items.
- Validate branch list against actual trading locations; retain old branch IDs until an approved data crosswalk and migration plan exists.
- Verify current Apps Script trigger execution, row parity and month-end archive behavior for all authorized branches.
- Run each critical workflow with appropriate branch roles and test records; verify server-side role and branch denials.
- Test desktop/mobile, QR, print hardware, downloads, notifications, and external site quotation submission.
- Reconcile P&L, stock and POS using authoritative source records. Separate existing Hub/Operations stock ledgers must not both receive the same posting; do not enable unverified POS sales or financial posting.
- Complete and document encrypted export and isolated restore, including uploaded files and separate services.
- Record acceptance evidence, owner, date, defects, remediation, and management sign-off. No automated readiness endpoint can certify these manual requirements.
