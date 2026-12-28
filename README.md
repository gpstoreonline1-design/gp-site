# GPSTORE — browser-only Cloudflare deployment

The ten main HTML pages are at the project root. Shared CSS, JS, images, backend and database files are organized by folder. The supplied red GP brand banner, Instagram link, WhatsApp number and founder details are fixed in source code and are not editable from admin.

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
- Red GP banner: assets/gp-default-banner.png, used only when an active promotional banner is unavailable for a slot.
- Admin Banners fill the desktop carousel in sort order: the first banner goes in the centre, the second on the left and the third on the right. Subsequent banners appear in the swipeable row. Remaining empty desktop slots show the default banner. On mobile (including landscape, touch-only displays and mobile desktop-site mode), the carousel renders only uploaded active banners once one exists, with no built-in default images. A CSS guard also hides default slots defensively. Mobile homepages re-check banners when reopened or focused. Neutral placeholders display during loading; if the API is unavailable, the banner section stays hidden instead of showing a potentially incorrect default.
- All active categories remain visible when empty. Categories default to available items; choose All items to see sold-out items.
- Admin can add/edit/delete categories, replace or remove their photos, and manage products, offers, inventory, promotional banners, product policies, and enquiries. The fixed brand contacts are not editable through admin.

## Instagram Reels and related products update

No new D1 migration or database reset is needed. Reel entries are stored in the already existing records table under the reels section. Deploy the static and server files together.

In the admin panel, open Instagram Reels, paste a public Instagram Reel link (either /reel/ or /p/), optionally add a title and a portrait cover image, set its sort order and visibility, and save. Edit, hide or delete entries from the same section. The homepage section remains hidden until at least one visible Reel is saved. Visitors can browse portrait Reel cards horizontally: a centered card with neighboring cards peeking in on mobile, and five full cards at a time on desktop. Desktop rows with fewer than five Reels are centered as a group, and preview-frame scrollbars are suppressed without disabling horizontal browsing. Embeds scale proportionally with their reported content height when Instagram supplies it, or a conservative fallback height, and cover images use contain fitting. The replay popup fits within the available screen space and has a red outer scrollbar if exceptionally tall content needs scrolling. Tap/click a card to open the Instagram embed and use the fallback View on Instagram link if playback is restricted. Instagram controls embedding and playback for private, deleted, restricted or login-required Reels; a custom cover photo can ensure the preview card remains visually useful.

Product details show up to ten random distinct in-stock products from the same category, then a red Explore more catalogue card linking to catalog.html, even if no related items are available.

## Before launch

Verify real product photos, prices, inventory, store policies, and privacy handling. Enable appropriate Cloudflare protection and back up D1. WhatsApp opens a prepared message, but the customer still has to send it. Confirm operational behavior on the deployed website. API/database regression tests and source/build checks passed; production deployment and full visual browser testing remain unverified.

## Installable GP Store
The storefront includes an app manifest, GP logo and service worker. Install from the browser menu on supported devices. Store and admin data stay live; the service worker caches only versioned public static assets and never stores order or account data. Staff accounts and staff sales routes are disabled; legacy rows remain for historical preservation. The demo cleanup runs automatically against the configured database, and demos tied to open enquiries are hidden without erasing customer records.

## Product reviews and photo rules

Use the **Review link** button in admin Products to create a private, single-use link (valid for 30 days). Send it to one customer; generate another for the next customer. No form or review link is displayed publicly on product pages. Only holders of an unused invitation can submit. Name, rating, description and an optional uploaded photo are public; no phone number is requested. An empty or fully hidden review section is not shown. Admin can hide, restore or permanently delete reviews and their uploaded photos. A deleted product's reviews and invitations are removed along with its unreferenced database image blobs; shared images and past order history remain intact. New photo removals are applied when the product is saved. Static bundled artwork and externally hosted URLs cannot be deleted by D1. Previously cached media may remain on a browser until its old cache expires.

Product and variant uploads require exactly 750 × 1000 px (3:4 portrait), with up to 12 photos per product. Existing images are contained without cropping or stretching. Category cards use the original square red photographic layout; category photos can be uploaded separately (square recommended). Customer review photos are automatically fitted to a 4:3 canvas. Banners and sponsor assets keep their original ratios.

No new D1 migration is required. Keep the existing D1 database.

## SEO and search

Search across names, descriptions, keywords, categories, subcategories, barcodes and variant options via the shared header search icon, which opens a search field on demand. Search queries include out-of-stock published products by default. Hidden products remain excluded.

Cloudflare Pages Functions provides server-rendered product/category/catalog content, canonical links, per-page descriptions, product and organization JSON-LD, social previews, robots.txt and a dynamic sitemap.xml. Set the optional Pages environment variable SITE_URL to the actual production origin (for example, https://your-domain.example) to ensure canonical URLs and sitemap entries use the preferred domain instead of the incoming Pages hostname. Submit /sitemap.xml in Google Search Console after deploying. The review form, checkout, bag and admin pages are noindex; mobile numbers are never part of public markup. Ranking is not guaranteed.

This is the complete website source package, including the original brand/banner/founder images, package.json, wrangler.toml and existing database migrations. Replace matching project files in the existing Git repository, preserving any newer custom assets and the existing live D1 database. Deploy both static assets and the functions/server files. The new route configuration must be copied into the final dist directory by the existing build.

## Launch animation and sales analytics

Every full homepage load or refresh shows the branded, full-screen launch page and waits for the visitor to click **Launch GP Store**. The button triggers a 3–2–1 countdown, double confetti blast and automatic main-page reveal; no second button, skip or persistent browser/session flag. Browsing product, category, catalogue, offers and cart pages does not interrupt shopping with another launch screen. Reduced-motion browsers retain the manual countdown and use a short static celebration instead of confetti. No remote animation libraries are needed. For long-term search performance and visitor convenience, consider removing the full-screen gate after the launch campaign.

Sign in to the existing admin panel and choose **Analytics**. Select a year and refresh for the latest net delivered sales, quantities, order counts, return deductions, average order value and current open orders. Monthly assignment uses the delivered timestamp (legacy fallback to updated/created date) in Indian Standard Time. Net retained delivered sales use the saved final slip amount when present, otherwise the original enquiry total. Returned orders are excluded from net sales and their deduction is reported separately in the original delivery month; a return before delivery never created a sale. Unconfirmed, packed, shipped and cancelled orders do not count as sales. Actual payments, expenses, refunds and net profit are not tracked by the existing store.

Deleting any resolved order or a pending enquiry removes it from analytics, including its return deduction if applicable. Older anonymously archived deleted sales are also excluded from analytics; archive records are left in the database unless the associated existing order is explicitly deleted. Therefore previously reported sales totals may decrease after deploying this update. No new D1 migration or database reset is necessary. Back up D1 and deploy the full source including server and static files together.


## Order placement animation and tracking links

After **Place order**, checkout displays a submitting animation, then an animated acknowledgement once the enquiry is saved successfully; the existing WhatsApp handoff occurs after a short delay (a manual WhatsApp button is also available). Customers still need to send their enquiry and wait for GPSTORE to confirm it.

In Admin → Enquiries, confirm an order. It moves immediately into **Orders**, where its detail page opens. Use **Tracking link** on its card or detail page to view its private URL, copy it, open a preview, or share it with the customer's WhatsApp. Existing confirmed, packed, shipped and delivered orders also have the button; their individual tracking credentials are generated on first use. The same link displays current status as the admin updates it to Packed, Shipped, Delivered, Cancelled, or Returned. Each link is reusable until the underlying enquiry is deleted. The tracking page refreshes every 30 seconds while visible, or on demand. It shows the stored ordered items, quantities, prices, subtotal and final slip amount when set, but does not disclose the customer's name, phone, address or note. Share the link only with the intended customer. This is store-managed order tracking, not carrier GPS tracking.

No new D1 migration or database reset is required. The tracking secret is stored in the existing private order record. Deploy the full source, then build with the existing npm run build / dist setup. To keep a customer's tracking link working, retain their resolved enquiry; deleting it disables the link.


## Separate enquiries and order fulfillment

- **Enquiries:** new pending enquiries and enquiries cancelled before confirmation. Confirm an enquiry to reserve its tracked stock exactly once, move it into Orders, and create a tracking credential. Pending enquiries can be deleted or cancelled without changing inventory.
- **Orders:** Confirmed → Packed → Shipped → Delivered. Cancel an order before delivery; mark a shipped or delivered order Returned after the items are returned. A delivered order is not cancelled; use Returned instead. Status filters and reference search work in both menus.
- Cancelling a confirmed or packed order automatically releases its stock. For shipped cancellations and returns, explicitly choose whether saleable items have physically returned and should be restored to inventory. Without opting in, stock is not restored. An already cancelled or returned order cannot be processed twice. This records the status; it does not contact a delivery company or process a refund.
- You can permanently delete pending enquiries and cancelled, returned, or delivered orders. Cancel active confirmed/packed/shipped orders before deletion. Deleting an actually delivered order removes its sales and tracking but does not put delivered stock back into inventory. Returned sales deductions also disappear if the returned order is deleted.
- All changes use existing D1 records; no new migration is required. Back up the live database before deployment. Retain real orders needing tracking or sales history.


## Gallery and image loading

Product photos use a native horizontal swipe gallery, with previous/next arrows, thumbnails, keyboard navigation and mouse dragging. The image retains the original 750 × 1000 ratio and is contained without cropping. The first visible product photo is prioritized, nearby photos are loaded ahead, and other photos and thumbnails use asynchronous decoding and lazy/low-priority loading. Quantity changes do not reconstruct or reload the gallery. Public uploaded images may be reused in the browser cache for five minutes and revalidated using ETags; a deleted image returns 404 when revalidation occurs. This does not add a separate paid resizing service; uploaded photo size and network connection still affect load times.

Normal image long-press callouts, context menus, drag and selection are suppressed on product images and the delivery graphic. This is a deterrent, not digital-rights protection: screenshots, developer tools and direct image URLs can still capture publicly displayed images. The surrounding storefront and order forms remain selectable and interactive.
