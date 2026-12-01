# Maliks Hub — Stock Checker V3 (cumulative patch)

Extract this ZIP into the existing repository root containing package.json, replacing matching files after backing up any local changes. It contains V1, V2 and V3; reconcile edits made to matching files since the original 1 December snapshot. Existing migrations 0056 and 0057 are prerequisites; no new database migration or dependency is needed.

## Camera and exact lookup
- Go to Store Operations > Stock Checker. Select Scan with camera and permit camera access. Hold one product barcode in view. On a successful read, the camera closes and an exact lookup begins automatically.
- Exact mode matches active catalogue product code or supplier SKU, preserving leading zeros. One result opens branch comparison automatically; duplicate references display all matching products (up to 40; refine if more). Unknown barcodes are not guessed or auto-created. The scan does not reserve, change or post stock.
- The camera uses the browser's native BarcodeDetector API, only on supported secure (HTTPS) browsers. Supported formats vary by device; the scanner requests the intersection of EAN-13, EAN-8, UPC-A, UPC-E, Code 128, Code 39, ITF, QR and Data Matrix. QR content must be a product reference, not a website URL. No image is uploaded. Camera tracks stop after a scan, closing, leaving the page or a detected error.
- On browsers without native detection (including many iPhones), use manual exact entry or a keyboard-wedge USB/Bluetooth scanner. Select Exact barcode / scanner mode, focus the input, and scan; Enter submits. Uncheck exact mode for normal product-description search. No additional barcode registry has been added: supplier packaging barcodes must already match a catalogue reference. No GS1 parsing or URL QR decoding is included.

## Verification
12 targeted Node tests passed (V1/V2 regression plus V3 tests), and changed TypeScript/TSX files passed syntax transpilation. These do not constitute full browser, type, lint or deployment validation. Full project dependencies were not installed in the build environment. Run npm run check and deploy normally. Test with a real mapped barcode on Android and manual mode on iPhone, verify duplicate and unknown codes, and confirm camera permission and cleanup on the deployed HTTPS domain. No production stock was accessed or modified.
