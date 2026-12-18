# Order Tracker

A single-user, self-hosted purchase and shipment manager. React 19, TypeScript, Vite, SCSS, PHP 8.1+ (8.3+ recommended), PDO and MySQL 8. All data lives in your MySQL database. No external tracking service or paid API is required. Statuses are manually maintained.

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
cp api/config/config.example.php api/config/config.local.php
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
  private/
    api/             <-- all backend code and configuration
```

Never expose the private directory, the project source, SQL files, or credentials through your public web root. The supplied wrapper uses a relative include to find its sibling private directory. If using a hosting panel with public_html, place the contents of deploy/public in public_html, and private/api in a sibling private folder outside public_html, or change the wrapper's require path to the absolute private API directory. The hash router supports installation at a subdirectory without rewrite rules; if deploying under a subdirectory, adjust the wrapper include path accordingly.

Copy deploy/private/api/config/config.example.php to config.local.php in that same directory. Set real database credentials, desired currency and **secure_cookies=true**. Set file permissions so PHP can read the config but unrelated users cannot; enable HTTPS and configure redirects from HTTP to HTTPS. Configure PHP session storage and turn off display_errors. On production initialize or reset the user with the same step-2 CLI command, substituting the path to deploy/private/api/bin/account.php. If you already initialized the same database during development, you can skip account creation.

Apache: set the VirtualHost DocumentRoot to the public directory, enable PHP handling and allow access only to that directory. Nginx: set the site root to public, use index index.html, and route PHP scripts to your configured PHP-FPM socket. No SPA rewrite is required. Do not allow arbitrary PHP upload/execution.

Check that opening /api/index.php?route=session on the deployment returns JSON, not PHP source, and that a direct unauthenticated GET to route=orders returns 401.

### Optional API URL override

Vite uses relative ./api/index.php by default. A same-origin endpoint can be configured in frontend/.env.local using VITE_API_URL before rebuilding. The API intentionally does not permit cross-origin requests. Do not place secrets in VITE_ variables.

## 5. Maintenance and backup

- Back up MySQL regularly and test restoration using a separate database. The CSV is convenient for review but is not a complete database backup.
- Keep PHP, MySQL, Node and npm dependencies patched.
- If you update the frontend, rebuild with npm run build and redeploy public assets.
- Changing category names affects all linked orders immediately; deactivating a category does not delete it.
- Editing order items/shipments replaces their child rows in one transaction. Child row IDs are internal and may change.
- Archived orders can be restored. Permanent deletion cascades to their item and shipment rows.
- Shipments track package numbers and delivered dates, not which individual item was packed into each shipment.
- For concurrent tabs the most recent successful edit wins; this is intentionally a small personal app, not a collaborative inventory system.
- Carrier URL templates are provided for UPS, USPS, FedEx, and DHL; other carriers can use a manual URL. Tracking numbers are encoded into URLs. No live status synchronization.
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
    components/   reusable form, status, icon and link components
    pages/        dashboard, editor, login, categories
    styles/       SCSS tokens, base, layout, components
    utils/        date, currency, carrier URLs, CSV
    types.ts      shared frontend types
    App.tsx       routes and application state
  dist/           prebuilt deployable assets
api/
  bin/           private account setup/reset
  config/        PDO connection and private configuration example
  controllers/   category and order operations
  middleware/    HTTP validation, sessions and CSRF
  models/        order persistence and transactional writes
  public/        API entry point/router
database/        schema and seed
scripts/         production packaging
tests/           browser and real-API smoke tests
```

The screenshot in docs/dashboard-example.png uses fictional test data.
