"""PropertyMate - SQLite storage and schema (Python standard library only)."""

import os
import sqlite3
import tempfile

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if os.environ.get("VERCEL"):
    DATA_DIR = os.path.join(tempfile.gettempdir(), "propertymate-data")
else:
    DATA_DIR = os.path.join(BASE_DIR, "data")
DB_PATH = os.path.join(DATA_DIR, "propertymate.db")

SCHEMA = """
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT
);

CREATE TABLE IF NOT EXISTS agency (
    id                  INTEGER PRIMARY KEY CHECK (id = 1),
    name                TEXT,
    legal_name          TEXT,
    abn                 TEXT,
    licence             TEXT,
    address             TEXT,
    suburb              TEXT,
    state               TEXT,
    postcode            TEXT,
    phone               TEXT,
    email               TEXT,
    website             TEXT,
    plan                TEXT,
    price_per_property  REAL,
    gst                 INTEGER,
    trust_bsb           TEXT,
    trust_account       TEXT,
    since               TEXT
);

CREATE TABLE IF NOT EXISTS users (
    id          INTEGER PRIMARY KEY,
    name        TEXT,
    email       TEXT,
    role        TEXT,
    phone       TEXT,
    initials    TEXT,
    licence_no  TEXT,
    active      INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS owners (
    id          INTEGER PRIMARY KEY,
    name        TEXT,
    entity      TEXT,
    email       TEXT,
    phone       TEXT,
    abn         TEXT,
    address     TEXT,
    suburb      TEXT,
    state       TEXT,
    postcode    TEXT,
    bank_name   TEXT,
    bsb         TEXT,
    account     TEXT,
    portal_code TEXT,
    since       TEXT,
    notes       TEXT
);

CREATE TABLE IF NOT EXISTS properties (
    id          INTEGER PRIMARY KEY,
    address     TEXT,
    suburb      TEXT,
    state       TEXT,
    postcode    TEXT,
    owner_id    INTEGER REFERENCES owners(id),
    type        TEXT,
    beds        INTEGER,
    baths       INTEGER,
    cars        INTEGER,
    land_size   INTEGER,
    rent_weekly REAL,
    market_rent REAL,
    lat         REAL,
    lng         REAL,
    status      TEXT,
    manager_id  INTEGER REFERENCES users(id),
    listed_at   TEXT,
    headline    TEXT,
    features    TEXT,
    image_hue   INTEGER,
    notes       TEXT
);

CREATE TABLE IF NOT EXISTS tenants (
    id              INTEGER PRIMARY KEY,
    first_name      TEXT,
    last_name       TEXT,
    email           TEXT,
    phone           TEXT,
    id_type         TEXT,
    id_number       TEXT,
    emergency_name  TEXT,
    emergency_phone TEXT,
    portal_code     TEXT,
    since           TEXT
);

CREATE TABLE IF NOT EXISTS tenancies (
    id            INTEGER PRIMARY KEY,
    property_id   INTEGER REFERENCES properties(id),
    tenant_id     INTEGER REFERENCES tenants(id),
    start_date    TEXT,
    end_date      TEXT,
    rent_weekly   REAL,
    pay_frequency TEXT,
    bond          REAL,
    bond_lodged   TEXT,
    status        TEXT,
    review_due    TEXT,
    manager_id    INTEGER REFERENCES users(id),
    lease_type    TEXT,
    notes         TEXT
);

CREATE TABLE IF NOT EXISTS rent_reviews (
    id             INTEGER PRIMARY KEY,
    tenancy_id     INTEGER REFERENCES tenancies(id),
    current_rent   REAL,
    proposed_rent  REAL,
    market_median  REAL,
    due_date       TEXT,
    status         TEXT,
    notice_date    TEXT,
    completed_date TEXT,
    note           TEXT
);

CREATE TABLE IF NOT EXISTS ledger (
    id          INTEGER PRIMARY KEY,
    tenancy_id  INTEGER REFERENCES tenancies(id),
    entry_date  TEXT,
    type        TEXT,
    description TEXT,
    debit       REAL DEFAULT 0,
    credit      REAL DEFAULT 0,
    method      TEXT,
    reference   TEXT,
    status      TEXT,
    created_at  TEXT
);

CREATE TABLE IF NOT EXISTS bills (
    id            INTEGER PRIMARY KEY,
    property_id   INTEGER REFERENCES properties(id),
    owner_id      INTEGER REFERENCES owners(id),
    supplier      TEXT,
    category      TEXT,
    amount        REAL,
    gst           REAL,
    invoice_date  TEXT,
    due_date      TEXT,
    status        TEXT,
    submitted_by  TEXT,
    approved_by   TEXT,
    approved_at   TEXT,
    reference     TEXT,
    description   TEXT,
    job_id        INTEGER
);

CREATE TABLE IF NOT EXISTS owner_payments (
    id           INTEGER PRIMARY KEY,
    owner_id     INTEGER REFERENCES owners(id),
    period_start TEXT,
    period_end   TEXT,
    gross        REAL,
    fees         REAL,
    net          REAL,
    status       TEXT,
    paid_at      TEXT,
    reference    TEXT
);

CREATE TABLE IF NOT EXISTS statements (
    id           INTEGER PRIMARY KEY,
    owner_id     INTEGER REFERENCES owners(id),
    period_start TEXT,
    period_end   TEXT,
    gross        REAL,
    fees         REAL,
    net          REAL,
    status       TEXT,
    issued_at    TEXT,
    opened_at    TEXT
);

CREATE TABLE IF NOT EXISTS bank_txns (
    id          INTEGER PRIMARY KEY,
    txn_date    TEXT,
    description TEXT,
    amount      REAL,
    direction   TEXT,
    match_type  TEXT,
    match_id    INTEGER,
    status      TEXT,
    account     TEXT
);

CREATE TABLE IF NOT EXISTS maintenance (
    id            INTEGER PRIMARY KEY,
    property_id   INTEGER REFERENCES properties(id),
    tenancy_id    INTEGER REFERENCES tenancies(id),
    title         TEXT,
    category      TEXT,
    priority      TEXT,
    status        TEXT,
    reported_at   TEXT,
    scheduled_for TEXT,
    trade_id      INTEGER REFERENCES trades(id),
    cost          REAL,
    description   TEXT,
    approved_by   TEXT,
    completed_at  TEXT
);

CREATE TABLE IF NOT EXISTS trades (
    id               INTEGER PRIMARY KEY,
    name             TEXT,
    trade            TEXT,
    email            TEXT,
    phone            TEXT,
    abn              TEXT,
    rating           REAL,
    jobs_count       INTEGER,
    insurance_expiry TEXT,
    hourly_rate      REAL,
    notes            TEXT
);

CREATE TABLE IF NOT EXISTS inspections (
    id             INTEGER PRIMARY KEY,
    property_id    INTEGER REFERENCES properties(id),
    tenancy_id     INTEGER REFERENCES tenancies(id),
    type           TEXT,
    scheduled_for  TEXT,
    completed_at   TEXT,
    inspector      TEXT,
    status         TEXT,
    score          INTEGER,
    notes          TEXT,
    report_ref     TEXT,
    items_found    INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS compliance (
    id             INTEGER PRIMARY KEY,
    property_id    INTEGER REFERENCES properties(id),
    obligation     TEXT,
    category       TEXT,
    cycle_months   INTEGER,
    last_completed TEXT,
    next_due       TEXT,
    certificate_no TEXT,
    status         TEXT,
    reminder_sent  INTEGER DEFAULT 0,
    notes          TEXT
);

CREATE TABLE IF NOT EXISTS keys (
    id          INTEGER PRIMARY KEY,
    property_id INTEGER REFERENCES properties(id),
    label       TEXT,
    type        TEXT,
    location    TEXT,
    holder      TEXT,
    issued_to   TEXT,
    issued_at   TEXT,
    returned_at TEXT,
    status      TEXT
);

CREATE TABLE IF NOT EXISTS listings (
    id             INTEGER PRIMARY KEY,
    property_id    INTEGER REFERENCES properties(id),
    type           TEXT,
    advertised_rent REAL,
    available_from TEXT,
    status         TEXT,
    views          INTEGER,
    enquiries      INTEGER,
    portal_id      TEXT,
    description    TEXT
);

CREATE TABLE IF NOT EXISTS applications (
    id            INTEGER PRIMARY KEY,
    listing_id    INTEGER REFERENCES listings(id),
    property_id   INTEGER REFERENCES properties(id),
    applicant     TEXT,
    email         TEXT,
    phone         TEXT,
    score         INTEGER,
    status        TEXT,
    applied_at    TEXT,
    pets          TEXT,
    income        REAL,
    note          TEXT,
    references_ok INTEGER
);

CREATE TABLE IF NOT EXISTS documents (
    id          INTEGER PRIMARY KEY,
    name        TEXT,
    category    TEXT,
    property_id INTEGER,
    tenancy_id  INTEGER,
    owner_id    INTEGER,
    size_kb     INTEGER,
    uploaded_at TEXT,
    uploaded_by TEXT,
    doc_type    TEXT
);

CREATE TABLE IF NOT EXISTS workflows (
    id          INTEGER PRIMARY KEY,
    name        TEXT,
    description TEXT,
    trigger     TEXT,
    steps       TEXT,
    active      INTEGER,
    runs        INTEGER,
    last_run    TEXT
);

CREATE TABLE IF NOT EXISTS automations (
    id          INTEGER PRIMARY KEY,
    name        TEXT,
    description TEXT,
    trigger     TEXT,
    action      TEXT,
    category    TEXT,
    active      INTEGER,
    runs        INTEGER,
    last_run    TEXT
);

CREATE TABLE IF NOT EXISTS tasks (
    id          INTEGER PRIMARY KEY,
    title       TEXT,
    detail      TEXT,
    due_date    TEXT,
    owner_id    INTEGER,
    property_id INTEGER,
    priority    TEXT,
    status      TEXT,
    kind        TEXT
);

CREATE TABLE IF NOT EXISTS crm_contacts (
    id           INTEGER PRIMARY KEY,
    name         TEXT,
    email        TEXT,
    phone        TEXT,
    type         TEXT,
    suburb       TEXT,
    budget       REAL,
    source       TEXT,
    stage        TEXT,
    agent_id     INTEGER,
    last_contact TEXT,
    notes        TEXT
);

CREATE TABLE IF NOT EXISTS crm_deals (
    id             INTEGER PRIMARY KEY,
    contact_id     INTEGER REFERENCES crm_contacts(id),
    address        TEXT,
    suburb         TEXT,
    type           TEXT,
    value          REAL,
    stage          TEXT,
    probability    INTEGER,
    expected_close TEXT,
    agent_id       INTEGER,
    created_at     TEXT,
    note           TEXT
);

CREATE TABLE IF NOT EXISTS crm_listings (
    id            INTEGER PRIMARY KEY,
    address       TEXT,
    suburb        TEXT,
    price         REAL,
    type          TEXT,
    status        TEXT,
    days_on_market INTEGER,
    enquiries     INTEGER,
    inspections   INTEGER,
    agent_id      INTEGER,
    listed_at     TEXT,
    lat           REAL,
    lng           REAL
);

CREATE TABLE IF NOT EXISTS crm_activities (
    id         INTEGER PRIMARY KEY,
    contact_id INTEGER REFERENCES crm_contacts(id),
    deal_id    INTEGER REFERENCES crm_deals(id),
    type       TEXT,
    note       TEXT,
    at         TEXT,
    by         TEXT
);

CREATE TABLE IF NOT EXISTS audit (
    id        INTEGER PRIMARY KEY,
    at        TEXT,
    user      TEXT,
    action    TEXT,
    entity    TEXT,
    entity_id INTEGER,
    detail    TEXT
);

CREATE INDEX IF NOT EXISTS idx_ledger_tenancy ON ledger(tenancy_id, entry_date);
CREATE INDEX IF NOT EXISTS idx_tenancies_property ON tenancies(property_id);
CREATE INDEX IF NOT EXISTS idx_bills_property ON bills(property_id);
CREATE INDEX IF NOT EXISTS idx_inspections_property ON inspections(property_id);
CREATE INDEX IF NOT EXISTS idx_compliance_property ON compliance(property_id);
"""


def connect():
    os.makedirs(DATA_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=15)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db():
    conn = connect()
    conn.executescript(SCHEMA)
    conn.commit()
    return conn


def db_exists():
    return os.path.exists(DB_PATH)


def reset_db():
    if os.path.exists(DB_PATH):
        os.remove(DB_PATH)
    for suffix in ("-wal", "-shm"):
        p = DB_PATH + suffix
        if os.path.exists(p):
            os.remove(p)
    return init_db()
