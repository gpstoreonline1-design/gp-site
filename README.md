# GPSTORE — browser-only Cloudflare deployment

The eight main HTML pages are at the project root. Shared CSS, JS, images, backend and database files are organized by folder. The supplied red GP brand banner, Instagram link, WhatsApp number and founder details are fixed in source code and are not editable from admin.

## Your existing Cloudflare database

Database name: gpstore-db
Database ID: 2af352a6-5f0a-4eb5-81b0-b0485d69b520
Binding: DB

The correct database ID is already configured in wrangler.toml. Keep your existing D1 database and its records. If you already executed 0001_initial.sql, do not rerun it. If you have not applied the banner update, open the browser-based D1 Console and execute database/migrations/0002_default_gp_banner.sql once. No new migration is necessary for the fixed-contact update. A legacy settings record may still exist in D1 and is intentionally ignored by the public and admin APIs.

## Deploy using websites only — no PC software or command line

1. Extract this ZIP using your computer's built-in ZIP extraction.
2. On GitHub, create or open the GPSTORE repository. Upload everything from the extracted folder into the repository root, preserving the folders. Do not upload the ZIP itself or a folder containing the project. Use a private repository if preferred.
3. In Cloudflare's dashboard, go to Workers & Pages and connect the GitHub repository to a Pages project named gpstore. If an existing Pages project has another name, make the name in wrangler.toml match.
4. Configure the Git build:

       Production branch: main (or the branch used in GitHub)
       Framework preset: None
       Build command: npm run build
       Build output directory: dist
       Root directory: leave blank

   Cloudflare runs the build on its servers. You do not need to install Node.js, npm, Git or Wrangler on your PC. The build copies only the public storefront into dist, keeping the server code and migration files out of public static hosting.

5. Open the Pages project settings and set ADMIN_USERNAME as a plain variable (admin is the default). Set ADMIN_PASSWORD as a secret with a unique password of at least 14 characters. Do not share the password or store it in GitHub. Confirm that D1 is attached as DB using gpstore-db. Make sure production variables are configured.
6. Redeploy. Open the Pages URL, then /admin.html to sign in. Verify the public catalog, category empty states, admin access and WhatsApp enquiry flow.

If deploying a new database instead, use the D1 Dashboard Console to execute 0001_initial.sql and 0002_default_gp_banner.sql in order. Edit wrangler.toml online in GitHub to set the new database ID and name. Do not run the initial seed against an existing store, as it can restore deleted sample items.

## Fixed brand contacts and storefront

- Official Instagram: https://www.instagram.com/gpstore.in/
- Order and contact WhatsApp: +91 94006 49499
- Red GP banner: assets/gp-default-banner.png, permanently displayed on the homepage.
- Optional promotions can be created separately through the Banners section.
- All active categories remain visible when empty. Categories default to available items; choose All items to see sold-out items.
- Admin can add/edit/delete categories, replace or remove their photos, and manage products, offers, inventory, promotional banners, product policies, and enquiries. The fixed brand contacts are not editable through admin.

## Before launch

Verify real product photos, prices, inventory, store policies, and privacy handling. Enable appropriate Cloudflare protection and back up D1. WhatsApp opens a prepared message, but the customer still has to send it. Confirm operational behavior on the deployed website. API/database regression tests and source/build checks passed; production deployment and full visual browser testing remain unverified.

## Installable GP Store
The storefront includes an app manifest, GP logo and service worker. Install from the browser menu on supported devices. Store and admin data stay live; the service worker caches only versioned public static assets and never stores order or account data. Staff accounts and staff sales routes are disabled; legacy rows remain for historical preservation. The demo cleanup runs automatically against the configured database, and demos tied to open enquiries are hidden without erasing customer records.

## Post-delivery customer reviews

Mark a shipped enquiry as Delivered in admin. A private, order-specific review link is created automatically. Choose **Send review link** to open a prefilled WhatsApp message to the original customer, then send it yourself; there is no automated WhatsApp API. Copy review link is also available. Previously delivered enquiries have a Create review link button. Customers can review each purchased product option once with a 1–5 star rating and a written review. The admin Reviews tab shows the original ordered item, option, quantity, price, customer details, order reference and review date. Reviews are not publicly listed. The private link must be kept confidential. If a resolved enquiry is permanently deleted, its linked reviews are also deleted. The feature uses the existing records table; no SQL migration is needed.
