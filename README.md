# Order Tracker

A single-user, self-hosted purchase and shipment manager. React 19, TypeScript, Vite, SCSS, PHP 8.1+ (8.3+ recommended), PDO and MySQL 8. Orders live in MySQL. Manual tracking works without any external service. Optional EasyPost tracking sends the carrier and tracking number for explicitly registered shipments.

## Features

- Username/password authentication, session expiration, CSRF tokens, database-backed login throttling.
- Order CRUD; multiple line items and multiple shipments per order.
- Order-page and carrier links; custom tracking URL overrides.
- Sortable columns, text search, status and purchase-type filters, summary counts.
- Archive/restore, permanent deletion with confirmation.
- Purchase categories: create, rename, deactivate/reactivate without deleting history.
- CSV export of the currently filtered view, with spreadsheet-formula protection.
- Responsive light/dark interface; theme preference stored in the browser.
- Configurable single currency (USD by default); total and line prices are entered separately. No currency conversion.

## Requirements

- MySQL 8.0.16+ (CHECK constraints enforced) and a dedicated database.
- PHP 8.1+ with pdo_mysql, mbstring, sessions; PHP CLI for account setup.
- Node.js 22+ recommended and npm for development/rebuilding (not needed on production server if using the included frontend/dist).
- HTTPS on any non-local installation; Apache or Nginx with PHP enabled.
- A shell with access to PHP CLI and MySQL or a MySQL admin interface.

## 1. Database

Using a database administrator, create a dedicated database and an application user.
Replace the illustrative password with your own strong password and choose the appropriate MySQL host:

```sql
CREATE DATABASE order_tracker CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'order_tracker'@'localhost' IDENTIFIED BY 'REPLACE_WITH_STRONG_PASSWORD';
GRANT SELECT, INSERT, UPDATE, DELETE ON order_tracker.* TO 'order_tracker'@'localhost';
```

Import schema and seed as the administrator, not the restricted runtime user:

```bash
mysql -u root -p order_tracker < database/schema.sql
mysql -u root -p order_tracker < database/seed.sql
```

On shared hosting, create your database and user through the hosting panel and import the two SQL files in order via phpMyAdmin. Change the DSN to match. Seed data adds categories only. Schema/seed are intended for a fresh database, not repeated imports over existing tables.

## 2. Configuration and account for local development

Copy the example configuration:

```bash
cp -n api/config/config.example.php api/config/config.local.php
```

Set the DSN, MySQL username/password, currency (ISO 4217 code), and **secure_cookies=false for local HTTP only**. Keep config.local.php private and untracked.

Create the owner account from the command line. No default user or public registration exists. Bash example (password is not stored in command history or command arguments):

```bash
read -rsp 'New password (12–72 bytes): ' OT_PASSWORD; echo
printf '%s' "$OT_PASSWORD" | php api/bin/account.php owner
unset OT_PASSWORD
```

Run the same command to change the password or username; this revokes existing authenticated sessions and clears the login lockout. Five failed attempts temporarily lock the single account for 15 minutes; the local account script can clear the lockout by setting a new password. Sessions expire after eight hours of inactivity, subject to the server's PHP session garbage collection settings.

## 3. Development

From the project root, run in terminal 1:

```bash
php -S 127.0.0.1:8080 -t api/public
```

From terminal 2:

```bash
cd frontend
npm ci
npm run dev
```

Open the URL printed by Vite (usually http://localhost:5173). Its dev proxy forwards same-origin API requests to PHP. Use the owner credentials from step 2. Do not expose either development server publicly.

## 4. Production deployment (Apache/Nginx, including shared hosting)

The archive includes a validated compiled frontend. To rebuild it after modifying source:

```bash
cd frontend
npm ci
npm run build
cd ..
```

Prepare the deployment tree:

```bash
bash scripts/package-production.sh
```

The deployment directory has:

```text
deploy/
  public/             <-- configure this as your web document root
    index.html
    assets/
    api/index.php    <-- tiny PHP entry point
  order-tracker-private/
    api/             <-- all backend code and configuration
```

Keep the project source, SQL files, and credentials outside every public web root. The wrapper in `deploy/public/api/index.php` expects `order-tracker-private/` beside the site's document root. For example, if the document root is `public_html/`, upload the contents of `deploy/public/` there and place `deploy/order-tracker-private/` alongside `public_html/`. For a nested installation, verify the wrapper's relative path before uploading.

When upgrading from the old layout, packaging leaves `deploy/private/` untouched. Upload only the two directories shown above. Exclude every `config.local.php` from routine uploads and disable deletion of destination-only files. Preserve the server's existing `order-tracker-private/api/config/config.local.php`. Packaging leaves any existing private configuration in place. If you keep a local copy in the deployment folder, the folder contains secrets. Never share the whole folder or its archive.

For a new installation, create `order-tracker-private/api/config/config.local.php` on the server from the adjacent `config.example.php` template. Set real database credentials, desired currency and **secure_cookies=true**. Set file permissions so PHP can read the config but unrelated users cannot; enable HTTPS and configure redirects from HTTP to HTTPS. Configure PHP session storage and turn off display_errors. On production initialize or reset the user with the same step-2 CLI command, substituting the path to deploy/order-tracker-private/api/bin/account.php. If you already initialized the same database during development, you can skip account creation.

Apache: set the VirtualHost DocumentRoot to the public directory, enable PHP handling and allow access only to that directory. Nginx: set the site root to public, use index index.html, and route PHP scripts to your configured PHP-FPM socket. No SPA rewrite is required. Do not allow arbitrary PHP upload/execution.

Check that opening /api/index.php?route=session on the deployment returns JSON, not PHP source, and that a direct unauthenticated GET to route=orders returns 401.

### Optional API URL override

Vite uses relative ./api/index.php by default. A same-origin endpoint can be configured in frontend/.env.local using VITE_API_URL before rebuilding. The API intentionally does not permit cross-origin requests. Do not place secrets in VITE_ variables.

### Switching databases on one installation

Edit only the private server `config.local.php`. The server setting `'environment' => 'production'` selects `dsn` and `easypost`. Changing that one value to `'test'` selects `test_dsn` and `easypost_test`. The databases share the configured MySQL username and password. Only the test database name may end in `_test`, and that suffix is required for test mode. Legacy configurations without an environment default to production. An invalid mode or missing test DSN stops the request.

This setting applies to the whole site and CLI, including account resets. Save edits, sign out, change the setting, then reload and sign in. Expect an amber TEST MODE banner even on the login screen in test mode. Each environment uses its own session. Previously opened tabs should be reloaded. Only the selected database and webhook profile are active. Avoid switching away while expecting live tracking events.

Install the updated frontend and backend before switching. Packaging preserves existing private settings. If upgrading a server config manually, add the environment and test_dsn entries plus both EasyPost blocks from the template, retaining the original production connection settings. Keep real keys out of Git. Use a different webhook secret for each mode. Leave production tracking disabled until the production tracking table is installed.

### Optional automatic tracking with EasyPost

For [carriers requiring separate credentials](https://support.easypost.com/hc/en-us/articles/360044353091-Understanding-Trackers), unlinked packages default to manual tracking. The check uses the saved carrier name and a local list in `api/models/tracking.php`. It makes no provider requests. Existing linked trackers remain usable. If you connect a carrier account in EasyPost, add its normalized group name to the relevant private profile, for example `'connected_carriers' => ['fedex'],` inside `easypost`. This restores Start or Retry for that carrier. Prior reservations remain in the budget.

**Upgrading an existing tracking table:** Before uploading the new PHP files, import `database/add-tracking-activity.sql` once in each database with an existing package_trackers table. Fresh installations already include latest_activity in tracking.sql. For a previously registered package, use **Load activity** in Order History to retrieve its existing EasyPost tracker. New registrations and webhooks save the latest available scan automatically. Times display in the browser's local time zone. Normal dashboard loads read only the database.

Manual operation remains the default. The dashboard reads MySQL only. Only confirmed **Start tracking** or **Retry tracking** actions make outbound API calls. EasyPost receives the carrier and tracking number. It pushes subsequent scans to the signed webhook. Reload the dashboard to see changes.

1. Back up MySQL. Import [database/tracking.sql](database/tracking.sql) once as the schema administrator into the existing database. Do not reimport schema.sql or seed.sql. The optional table is required even on a fresh install if enabling tracking.
2. Verify PHP cURL, outgoing HTTPS, and accurate server time. Build and package both frontend and backend. Preserve the server's private configuration. Deploy the new PHP files before the frontend.
3. Start with a separate test database and EasyPost test credentials. Configure a webhook for the same account and mode at `https://orders.adalewyr.com/api/index.php?route=easypost`. Set a unique random webhook secret. Preserve query strings and the X-Path, X-Timestamp and X-Hmac-Signature-V2 headers. The endpoint accepts signed POST events without a browser session. See [signature verification](https://support.easypost.com/hc/en-us/articles/39826034964237-Webhook-HMAC-Validation).
4. In test mode, set api_key and webhook_secret in easypost_test only. Use an EZTK key, set enabled to true, and leave the simulated rate at 3 cents. In production, the separate easypost block requires an EZAK key and a confirmed maximum standalone tracker price rounded up to whole USD cents, at least 3. Keep limit_cents at 300 or lower. Check [billing and wallet funding](https://support.easypost.com/hc/en-us/articles/360042414212-Billing-Payments) before enabling production tracking.
5. Use [EasyPost test tracking codes](https://docs.easypost.com/docs/trackers) first. Save an open order with carrier and tracking number, reopen it, and choose **Start tracking** in Shipments. Confirm the reservation and verify webhook delivery in EasyPost. Never mix test and production data. Repeat setup with matching production credentials and webhook only when ready.

The monthly limit covers estimated registrations from this database in UTC calendar months. At three cents per package it allows 100 attempts. It cannot control account funding, taxes, rate changes or other clients. Failed or uncertain requests keep their reservation and are never retried automatically. For an unconfirmed open shipment, choose **Retry tracking** in history or the editor. Confirmation authorizes a lookup and, only if no tracker is found, a potentially billable registration. A matching tracker is linked without a new registration. Ambiguous results and lookup errors stop the retry. The original reservation must cover the current rate and belong to this UTC month. For older reservations or a stuck pending request, reconcile with EasyPost before making any database correction. The PHP error log records sanitized failure summaries. Do not clear the ledger to retry. An administrator can link a verified tracker ID to the matching reservation and request redelivery of the event.

Registration is keyed by carrier and tracking number, ignoring case and tracking-number whitespace. Editing an order preserves matching subscriptions. Changing either field may require a new registration. Deleting an order preserves the reservation and blocks reuse, including recycled codes, until administrative review. Pausing switches the display to manual values while the provider may continue sending scans. Set enabled to false to disable the whole integration and return to manual display. Disable the provider webhook too if retiring the integration.

Carrier updates are stored separately. The dashboard, filters and CSV use derived order statuses. All listed packages must be delivered before automatic completion. Manual Delivered, Returned and Cancelled take precedence. Pause all automatic tracking on an order to use its other manual statuses. Carrier exceptions remain visible on the shipment. No historical events are imported automatically.

Run `php tests/tracking.php` with cURL and PDO SQLite for offline checks. Use a disposable MySQL instance to verify locking and migration behavior before live use.

## 5. Maintenance and backup

- Keep a secure backup of the working configuration outside the repository. When rotating database credentials, update the server private config and any retained private copies. Verify sign-in and order loading. Restore from the secure backup if needed, using valid database credentials.

- Back up MySQL regularly and test restoration using a separate database. The CSV is convenient for review but is not a complete database backup.
- Keep PHP, MySQL, Node and npm dependencies patched.
- If you update the frontend, rebuild with npm run build and redeploy public assets.
- Changing category names affects all linked orders immediately; deactivating a category does not delete it.
- Editing order items/shipments replaces their child rows in one transaction. Child row IDs are internal and may change.
- Archived orders can be restored. Permanent deletion cascades to their item and shipment rows.
- Shipments track package numbers and delivered dates, not which individual item was packed into each shipment.
- For concurrent tabs the most recent successful edit wins; this is intentionally a small personal app, not a collaborative inventory system.
- Carrier URL templates are provided for UPS, USPS, FedEx, and DHL; other carriers can use a manual URL. Tracking numbers are encoded into URLs. Carrier links work independently of optional EasyPost updates.
- App's currency is configured server-side; price fields do not include automatic currency conversion or tax calculations.
- Secure cookies, database privileges, private files, server access, and HTTPS depend on correct deployment. Review before exposing publicly.

## 6. API

Base: /api/index.php?route= followed by a URL-encoded resource path. JSON responses, session cookies. All write requests require the X-CSRF-Token from GET session, and a JSON content type when sending a body. Login rotates the session ID and token, as does logout; clients must use the returned token. All data endpoints require the authenticated session.

| Method | route | Request / result |
| --- | --- | --- |
| GET | session | user or null, csrf, currency |
| POST | login | username, password -> session |
| POST | logout | -> cleared session |
| GET | orders | all orders with items, shipments and category |
| POST | orders | order draft -> 201 created order |
| GET | orders/:id | full order |
| PUT | orders/:id | full order draft -> saved order |
| PATCH | orders/:id | {"archived":true/false} -> updated order |
| DELETE | orders/:id | permanently remove -> {"ok":true} |
| GET | categories | all categories |
| POST | categories | name, is_active -> 201 category list |
| PUT | categories/:id | name, is_active -> updated category list |

Order draft example:

```json
{
  "purchase_type_id": 1,
  "retailer": "Example Record Shop",
  "order_number": "EXAMPLE-001",
  "order_url": "https://example.com/orders/001",
  "order_date": "2026-12-18",
  "status": "Ordered",
  "estimated_delivery": null,
  "actual_delivery": null,
  "total": "45.00",
  "notes": "Example only",
  "items": [{"name":"Album","quantity":2,"unit_price":"20.00"}],
  "shipments": []
}
```

Shipments accept carrier, tracking_number, tracking_url, delivery_date. Required fields: purchase type, retailer, date, status, one or more items; name and quantity for each item; tracking number for each shipment. Optional strings use empty strings; optional dates and prices use null. Currency amounts are decimal strings. Errors return {"error":"message"} with 400/401/403/404/409/413/415/422/429/500/503 as applicable.

## 7. Testing

- Frontend type check and production bundle: cd frontend && npm run build.
- Mock browser smoke test: python tests/frontend_smoke.py (Python Playwright + Chromium required). This tests the UI using mocked API responses; it does not exercise PHP/MySQL.
- PHP syntax check on your host: find api -name '*.php' -exec php -l {} \;
- Integration test on a dedicated test database: run tests/api_smoke.py with the development PHP server (see test file). It creates and cleans up a temporary order and deactivates its test category. Do not run against a production database.
- Verify production HTTPS cookie and session behavior, backup restoration, and responsive layouts before regular use.

Creation-time verification: TypeScript type check and Vite production bundle succeeded; the mocked browser smoke test passed in Chromium; PHP source parsed successfully using a PHP syntax parser. PHP/MySQL binaries were unavailable in the creation environment, so PHP runtime behavior and SQL require real-environment integration verification before production use.

## 8. Structure

```text
frontend/
  src/
    api/          API client and CSRF/session handling
    components/   order history, editor, tracking and shared controls
    hooks/        tracking actions, usage and request state
    pages/        dashboard, editor, login, categories
    styles/       SCSS tokens, feature styles and responsive layouts
    utils/        filtering, sorting, tracking status, formatting, links and CSV
    types.ts      shared frontend types
    App.tsx       routes and application state
  dist/           prebuilt deployable assets
api/
  bin/           private account setup/reset
  config/        PDO connection and private configuration example
  controllers/   orders, categories, tracking actions and EasyPost webhooks
  middleware/    routing, HTTP responses, field validation, sessions and CSRF
  models/        database operations, tracking reservations and EasyPost requests
  public/        API initialization and error handling
database/        schema and seed
scripts/         production packaging
tests/           offline tracking checks, browser and real-API smoke tests
```

### Reading the PHP code

Start at `api/public/index.php`. It loads the PHP files and calls
`dispatchRequest()` in `api/middleware/routes.php`. Follow the HTTP method
and route to the function that handles the request.

- **Save an order.** In `controllers/orders.php`, `saveOrder()` validates the
  submitted fields, items and shipments. In `models/orders.php`, `persistOrder()`
  checks the category under a database lock and saves all three tables in one
  transaction. A failed shipment insert rolls back the entire edit.
- **Open order history.** `fetchOrders()` calls `attachTracking()` in
  `models/tracking.php` when tracking is enabled. It reads saved scans from
  MySQL. The carrier and tracking number identify the package because editing
  an order can replace shipment IDs.
- **Start tracking.** `controllers/tracking.php` calls `reservePackage()` in
  `models/tracking-budget.php`. The transaction commits before
  `models/tracking-registration.php` contacts EasyPost through
  `models/easypost.php`. An unconfirmed registration retains its reservation.
  A retry checks for an existing tracker first.
- **Receive an update.** `controllers/easypost-webhook.php` checks the signature
  against the original request body. Registration, webhooks and manual activity
  refreshes share `storeScan()` in `models/tracking-scans.php` so older events
  cannot overwrite a newer shipment status.

The screenshot in docs/dashboard-example.png uses fictional test data.
