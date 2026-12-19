# PropertyMate

A working demonstration of **PropertyMate**, the property management platform for
Australian real estate agencies described in the PropertyMate business case: rent roll
through to portals, with a sales CRM in the same login.

Live demo (password protected): <https://propertymate-demo.vercel.app>

It is a self-contained local web application — Python 3 standard library and SQLite on
the server, vanilla JavaScript and CSS in the browser. No npm install, no build step,
no external services.

```
PropertyMate/
  app.py              HTTP server, JSON API, actions, WSGI entry point
  db.py               SQLite schema and connection
  seed.py             deterministic demo rent roll
  data/               propertymate.db (created on first run)
  static/
    index.html
    css/app.css       design system
    js/core.js        shell, router, tables, charts, modals
    js/screens.js     operational screens
    js/screens2.js    portals, CRM, agency, actions
    js/map.js         property map and embedded listings map
    vendor/leaflet/   Leaflet and markercluster, vendored locally
  start.cmd           Windows launcher
```

## Run it

```powershell
python app.py --port 4300
```

Then open <http://127.0.0.1:4300>. On Windows you can also double-click `start.cmd`.

The first run creates and seeds `data/propertymate.db` (38 properties, 35 tenancies,
roughly 1,800 ledger entries). Delete that file, or use **Team → Reset demo data**, to
return to the original dataset.

## Password gate and Vercel

Set the `SITE_PASSWORD` environment variable to put the whole application behind a password
page (the same gate protects the API). When it is unset, the app is open — which is how it
runs locally by default. Set it locally to test:

```powershell
$env:SITE_PASSWORD = "choose-a-password"
python app.py --port 4300
```

The app is also deployable to Vercel: `app.py` exposes both a WSGI callable named `app` and
the `BaseHTTPRequestHandler` subclass `Handler`, either of which Vercel's Python runtime can
load. On Vercel, SQLite is created in `/tmp`, so the demo data resets on cold starts and
edits do not persist between instances; that is fine for a demonstration but a real
deployment would use a managed database.

## Screens

![Dashboard](shots/final/dashboard.png)

![Tenant portal](shots/final/tenant-portal.png)

![Compliance register](shots/final/compliance.png)

![Sales pipeline](shots/final/pipeline.png)

![Property map](shots/final/map.png)

## What is in it

**Portfolio** — rent roll, properties with eight-tab files, owners, a property map of the
managed portfolio and sales listings (the Sales listings screen also shows a map of every
listing above the table), an arrears workbench that scores every tenancy out of 100 and bands
it Watch / High / Critical.

**Tenancies** — tenancies, tenants, the trust rent ledger, rent reviews with a
bed-adjusted comparable median.

**Money** — supplier bills held until an owner approves, owner payments, statements,
bank reconciliation.

**Operations** — maintenance jobs with a trade panel, six inspection types (ingoing,
routine, outgoing, entry notice, open home, insurance / valuation), a compliance register
of nine obligations per property with certificate cycles and a 30-day radar, and a key
register.

**Growth** — leasing listings, applications with a score, documents, six workflows and
ten automations.

**Portals** — owner and tenant portal previews with real seeded data, including a tenant
repair form that opens a maintenance job.

**Sales CRM** — contacts, a six-stage pipeline, listings, and an activity feed.

**Reports and insights** — eight live reports (rent roll valuation, arrears ageing, owner
income, compliance audit, vacancy, trust trial balance, CRM conversion, portfolio
performance) and insights on under-market rent, supplier performance and vacancy.

## What it deliberately does not do

The business case is explicit that four things separate a strong demonstration from a
system an agency puts trust money through, and they are not in this build:

- bank feeds (reconciliation is manual matching)
- rent collection inside the product
- a mobile inspections app
- production-grade authentication and tenancy isolation — the portals are opened by
  code, not login

Migration tooling and state rule packs beyond New South Wales are also absent. All data
in the workspace is generated for demonstration and is not an offer of securities.
