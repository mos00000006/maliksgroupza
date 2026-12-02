// MALIKS PHASE 21 - CORRECTED INSTALLER V2

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const base = path.dirname(fileURLToPath(import.meta.url));
const root = process.cwd();

const dest = path.join(root, 'app/ecommerce-control.tsx');
const folder = path.join(base, 'PATCH_FILES');

// Verify repository location

if (!fs.existsSync(dest)) {
    throw new Error(
        'Open the terminal inside the maliksgroupza repository.'
    );
}

const original = fs.readFileSync(dest, 'utf8');

// Update existing E-Commerce Control

const edits = [
    [
        'import EcommerceStoreManager from "./ecommerce-store-manager";',
        'import EcommerceStoreManager from "./ecommerce-store-manager";\nimport WebsiteQuotations from "./website-quotations";'
    ],
    [
        'type Tab = "Overview" | "Products" | "Orders" | "B2B Accounts" | "Settings" | "Stores";',
        'type Tab = "Overview" | "Products" | "Orders" | "B2B Accounts" | "Settings" | "Stores" | "Website Quotations";'
    ],
    [
        '["Overview","Products","Orders","B2B Accounts","Stores","Settings"] as Tab[]',
        '["Overview","Products","Orders","Website Quotations","B2B Accounts","Stores","Settings"] as Tab[]'
    ],
    [
        '{tab === "Orders" && <div className={styles.content}>',
        '{tab === "Website Quotations" && <WebsiteQuotations />}\n\n    {tab === "Orders" && <div className={styles.content}>'
    ]
];

let updated = original;

for (const [before, after] of edits) {

    if (updated.includes(after)) {
        continue;
    }

    if (updated.split(before).length !== 2) {
        throw new Error(
            'Unexpected ecommerce-control.tsx version. No changes written.'
        );
    }

    updated = updated.replace(before, after);
}

// ONLY install Phase 21 files

const phase21Files = [
    'app/api/ecommerce/website-quotation-intake/route.ts',
    'app/api/ecommerce/website-quotation-shared.ts',
    'app/api/ecommerce/website-quotations/route.ts',
    'app/website-quotations.module.css',
    'app/website-quotations.tsx',
    'drizzle/20261202_website_quotations.sql'
];

const items = phase21Files.map(file => [
    path.join(folder, file),
    path.join(root, file)
]);

// Validate all files before installation

for (const [src, to] of items) {

    if (!fs.existsSync(src)) {
        throw new Error(
            'Missing patch file: ' + src
        );
    }

    if (
        fs.existsSync(to) &&
        !fs.readFileSync(to).equals(fs.readFileSync(src))
    ) {
        throw new Error(
            'Conflicting file: ' + to +
            '; no changes written.'
        );
    }
}

// Install validated Phase 21 files

console.log('');
console.log('========================================');
console.log(' MALIKS GROUP HUB - PHASE 21');
console.log(' CENTRAL WEBSITE QUOTATION INBOX');
console.log('========================================');
console.log('');

for (const [src, to] of items) {

    fs.mkdirSync(path.dirname(to), {
        recursive: true
    });

    fs.copyFileSync(src, to);

    console.log(
        '[OK] ' + path.relative(root, to)
    );
}

// Activate Website Quotations tab

if (updated !== original) {

    fs.writeFileSync(dest, updated, 'utf8');

    console.log(
        '[OK] E-Commerce Control updated'
    );

} else {

    console.log(
        '[OK] Website Quotations already activated'
    );

}

console.log('');
console.log('========================================');
console.log(' PHASE 21 INSTALLATION SUCCESSFUL');
console.log('========================================');
console.log('');
console.log('Next: npm run check');
console.log('');