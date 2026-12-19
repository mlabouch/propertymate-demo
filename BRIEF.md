# PropertyMate — brief

**Last activity:** 25 Nov 2026 · **Files:** 21 (2.5 MB incl. screenshots and demo database)

**What this is:** A working local rebuild of PropertyMate, the property management platform for
Australian real-estate agencies that the business case describes as "runs end to end today".
It is a self-contained web application — Python standard library, SQLite and vanilla
JavaScript, no dependencies — seeded with a demonstration rent roll for a fictional Sydney
agency, Harbourline Property Co.

## Where it got to

The application runs at <http://127.0.0.1:4300> and covers the twenty modules the business
case lists: rent roll and tenancies, a rent ledger with reviews, bills held until an owner
approves them, owner payments and statements, bank reconciliation, maintenance and trades,
six inspection types, a compliance register of nine obligations with certificate cycles and a
30-day radar, a key register, leasing and applications, documents, six workflows and ten
automations, reports, insights, and owner and tenant portals — with a sales CRM in the same
login.

- 38 properties, 35 tenancies, 9 owners, 1,800 ledger entries, 243 compliance obligations
- Every list is filterable; every record has a detail page; every approval, payment, renewal,
  inspection, key movement, application decision and CRM stage change writes to the database
  and the audit trail
- Eight live reports with CSV export; insights on under-market rent, supplier performance and
  vacancy
- An interactive property map (Leaflet, vendored locally) showing managed properties and
  sales listings with clustered pins, layer filters, a side list and links to each record;
  the Sales listings screen also embeds a map of every listing above its table
- Portal previews open by code (owner `OW-1042`, tenant `TN-2001`) and the tenant repair form
  creates a real maintenance job
- Resetting the demo workspace rebuilds the seed from scratch
- Published at <https://propertymate-demo.vercel.app> behind a password gate
  (`SITE_PASSWORD`), with the source at
  <https://github.com/mlabouch/propertymate-demo>; Vercel deploys on push to `main`

## Key files

- `app.py` — HTTP server, JSON API, computed dashboard/arrears/insights/report endpoints, actions
- `db.py` — SQLite schema
- `seed.py` — deterministic demo rent roll, ledger, compliance register and CRM
- `static/js/core.js` — shell, router, tables, charts, modals
- `static/js/screens.js`, `static/js/screens2.js` — screens, actions and forms
- `static/css/app.css` — design system
- `README.md` — how to run it and what it deliberately omits
- `shots/final/` — screenshots of the main screens

## Open threads

- Bank feeds, rent collection inside the product, mobile inspections and production
  authentication are not built; the business case names these as the four gaps between a
  demonstration and a system that holds trust money. The app says so on the tenant portal and
  in the README rather than pretending otherwise. (inferred)
- Reconciliation is manual matching only, and migration tooling and state rule packs beyond
  NSW are absent. (inferred)
- All figures are generated demonstration data, not an offer of securities.

---

*Rebuilt 25 Nov 2026 from the PropertyMate business case, partner brief, one-pager and market
position deck held at the workspace root. The original application and chat history were lost
with an earlier machine.*
