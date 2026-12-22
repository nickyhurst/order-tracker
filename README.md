# Order Tracker

A personal order tracker built with React, TypeScript, SCSS, PHP and MySQL.

## Features

- Desktop order table and mobile cards
- Expandable orders with multiple items
- Search, monthly filters and spending summaries
- Delivery highlights and quick status updates
- Automatic archiving of delivered orders
- Optional shipment tracking with EasyPost
- Optional [album artwork from Discogs](docs/discogs.md)

## Development

Follow the [setup guide](docs/setup.md) to configure MySQL and create your account. Then start the PHP API from the project root.

```bash
php -S 127.0.0.1:8080 -t api/public
```

In a second terminal, start the React app from the project root.

```bash
npm --prefix frontend ci
npm --prefix frontend run dev
```

## Build

Run from the project root to generate the PHP hosting package in `deploy/`.

```bash
npm --prefix frontend run build
bash scripts/package-production.sh
```

Keep `config.local.php` private and outside the web root.
