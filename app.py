"""PropertyMate - local web application server.

Python standard library only. Serves the single-page app from ./static and a
JSON API over SQLite. Run:  python app.py --port 4300
"""

import argparse
import hashlib
import hmac
import io
import json
import os
import re
import sqlite3
import sys
import threading
import traceback
import urllib.parse
from datetime import date, datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import db
import seed

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(BASE_DIR, "static")

MIME = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
    ".woff2": "font/woff2",
}

TODAY = date.today()


def iso(d):
    return d.strftime("%Y-%m-%d")


def add_months(d, months):
    y = d.year + (d.month - 1 + months) // 12
    m = (d.month - 1 + months) % 12 + 1
    import calendar
    day = min(d.day, calendar.monthrange(y, m)[1])
    return date(y, m, day)


def q(conn, sql, args=()):
    return [dict(r) for r in conn.execute(sql, args).fetchall()]


def q1(conn, sql, args=()):
    row = conn.execute(sql, args).fetchone()
    return dict(row) if row else None


def days_until(value):
    if not value:
        return None
    return (date.fromisoformat(value) - TODAY).days


def money(x):
    return round(float(x or 0) + 1e-9, 2)


# --------------------------------------------------------------------------
# Resource queries
# --------------------------------------------------------------------------

RESOURCES = {
    "properties": {
        "sql": """
            SELECT p.*, o.name AS owner_name, o.entity AS owner_entity, o.portal_code AS owner_portal_code,
                   m.name AS manager_name,
                   (SELECT t.id FROM tenancies t WHERE t.property_id = p.id AND t.status IN ('active','ending')
                     ORDER BY t.start_date DESC LIMIT 1) AS tenancy_id,
                   (SELECT t.rent_weekly FROM tenancies t WHERE t.property_id = p.id AND t.status IN ('active','ending')
                     ORDER BY t.start_date DESC LIMIT 1) AS current_rent,
                   (SELECT t.end_date FROM tenancies t WHERE t.property_id = p.id AND t.status IN ('active','ending')
                     ORDER BY t.start_date DESC LIMIT 1) AS lease_end,
                   (SELECT tn.first_name || ' ' || tn.last_name FROM tenancies t JOIN tenants tn ON tn.id = t.tenant_id
                     WHERE t.property_id = p.id AND t.status IN ('active','ending') LIMIT 1) AS tenant_name,
                   (SELECT COUNT(*) FROM compliance cp WHERE cp.property_id = p.id AND cp.next_due < :today) AS compliance_overdue,
                   (SELECT COUNT(*) FROM maintenance mm WHERE mm.property_id = p.id AND mm.status NOT IN ('completed','rejected')) AS open_jobs
            FROM properties p
            LEFT JOIN owners o ON o.id = p.owner_id
            LEFT JOIN users m ON m.id = p.manager_id
        """,
        "search": ["p.address", "p.suburb", "o.name", "p.headline"],
        "order": "p.suburb, p.address",
    },
    "tenancies": {
        "sql": """
            SELECT t.*, p.address, p.suburb, p.postcode, p.type AS property_type, p.status AS property_status,
                   tn.first_name, tn.last_name, tn.first_name || ' ' || tn.last_name AS tenant_name,
                   tn.email AS tenant_email, tn.phone AS tenant_phone, tn.portal_code AS tenant_portal_code,
                   o.id AS owner_id, o.name AS owner_name, u.name AS manager_name,
                   ROUND(COALESCE((SELECT SUM(l.debit - l.credit) FROM ledger l WHERE l.tenancy_id = t.id), 0), 2) AS balance
            FROM tenancies t
            JOIN properties p ON p.id = t.property_id
            JOIN tenants tn ON tn.id = t.tenant_id
            LEFT JOIN owners o ON o.id = p.owner_id
            LEFT JOIN users u ON u.id = t.manager_id
        """,
        "search": ["p.address", "p.suburb", "tn.first_name", "tn.last_name", "o.name"],
        "order": "p.suburb, p.address",
    },
    "tenants": {
        "sql": """
            SELECT tn.*, tn.first_name || ' ' || tn.last_name AS name, p.id AS property_id, p.address, p.suburb,
                   t.id AS tenancy_id, t.status AS tenancy_status, t.rent_weekly, t.end_date
            FROM tenants tn
            LEFT JOIN tenancies t ON t.tenant_id = tn.id AND t.status IN ('active','ending')
            LEFT JOIN properties p ON p.id = t.property_id
        """,
        "search": ["tn.first_name", "tn.last_name", "tn.email", "p.address"],
        "order": "tn.last_name",
    },
    "owners": {
        "sql": """
            SELECT o.*, 
                   (SELECT COUNT(*) FROM properties p WHERE p.owner_id = o.id) AS property_count,
                   (SELECT ROUND(SUM(t.rent_weekly), 0) FROM tenancies t JOIN properties p ON p.id = t.property_id
                     WHERE p.owner_id = o.id AND t.status IN ('active','ending')) AS weekly_rent,
                   (SELECT COUNT(*) FROM statements s WHERE s.owner_id = o.id AND s.status = 'issued') AS unopened_statements
            FROM owners o
        """,
        "search": ["o.name", "o.entity", "o.suburb", "o.email"],
        "order": "o.name",
    },
    "bills": {
        "sql": """
            SELECT b.*, p.address, p.suburb, o.name AS owner_name, o.entity AS owner_entity
            FROM bills b
            LEFT JOIN properties p ON p.id = b.property_id
            LEFT JOIN owners o ON o.id = b.owner_id
        """,
        "search": ["b.supplier", "b.description", "b.reference", "p.address", "o.name"],
        "order": "b.invoice_date DESC",
    },
    "ledger": {
        "sql": """
            SELECT l.*, t.rent_weekly, p.address, p.suburb, tn.first_name || ' ' || tn.last_name AS tenant_name,
                   t.id AS tenancy_id
            FROM ledger l
            JOIN tenancies t ON t.id = l.tenancy_id
            JOIN properties p ON p.id = t.property_id
            JOIN tenants tn ON tn.id = t.tenant_id
        """,
        "search": ["l.description", "l.reference", "p.address", "tn.last_name"],
        "order": "l.entry_date DESC, l.id DESC",
    },
    "maintenance": {
        "sql": """
            SELECT m.*, p.address, p.suburb, tr.name AS trade_name, tr.trade AS trade_type,
                   tn.first_name || ' ' || tn.last_name AS tenant_name, o.name AS owner_name
            FROM maintenance m
            LEFT JOIN properties p ON p.id = m.property_id
            LEFT JOIN trades tr ON tr.id = m.trade_id
            LEFT JOIN tenancies t ON t.id = m.tenancy_id
            LEFT JOIN tenants tn ON tn.id = t.tenant_id
            LEFT JOIN owners o ON o.id = p.owner_id
        """,
        "search": ["m.title", "m.description", "p.address", "tr.name"],
        "order": "CASE m.priority WHEN 'Urgent' THEN 0 WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END, m.reported_at DESC",
    },
    "trades": {
        "sql": """
            SELECT tr.*,
                   (SELECT COUNT(*) FROM maintenance m WHERE m.trade_id = tr.id AND m.status NOT IN ('completed','rejected')) AS open_jobs,
                   (SELECT ROUND(AVG(m.cost), 0) FROM maintenance m WHERE m.trade_id = tr.id AND m.status = 'completed') AS avg_cost
            FROM trades tr
        """,
        "search": ["tr.name", "tr.trade", "tr.email"],
        "order": "tr.name",
    },
    "inspections": {
        "sql": """
            SELECT i.*, p.address, p.suburb, tn.first_name || ' ' || tn.last_name AS tenant_name, o.name AS owner_name
            FROM inspections i
            LEFT JOIN properties p ON p.id = i.property_id
            LEFT JOIN tenancies t ON t.id = i.tenancy_id
            LEFT JOIN tenants tn ON tn.id = t.tenant_id
            LEFT JOIN owners o ON o.id = p.owner_id
        """,
        "search": ["p.address", "i.type", "i.inspector", "tn.last_name"],
        "order": "CASE WHEN i.status = 'scheduled' THEN 0 ELSE 1 END, i.scheduled_for",
    },
    "compliance": {
        "sql": """
            SELECT c.*, p.address, p.suburb, o.name AS owner_name, o.id AS owner_id
            FROM compliance c
            JOIN properties p ON p.id = c.property_id
            LEFT JOIN owners o ON o.id = p.owner_id
        """,
        "search": ["p.address", "c.obligation", "c.certificate_no"],
        "order": "c.next_due",
    },
    "keys": {
        "sql": """
            SELECT k.*, p.address, p.suburb FROM keys k JOIN properties p ON p.id = k.property_id
        """,
        "search": ["p.address", "k.label", "k.holder"],
        "order": "k.status, p.address",
    },
    "listings": {
        "sql": """
            SELECT l.*, p.address, p.suburb, p.beds, p.baths, p.type AS property_type,
                   (SELECT COUNT(*) FROM applications a WHERE a.listing_id = l.id) AS application_count,
                   (SELECT COUNT(*) FROM applications a WHERE a.listing_id = l.id AND a.status = 'new') AS new_applications
            FROM listings l JOIN properties p ON p.id = l.property_id
        """,
        "search": ["p.address", "p.suburb", "l.portal_id"],
        "order": "l.status, l.available_from",
    },
    "applications": {
        "sql": """
            SELECT a.*, p.address, p.suburb, l.advertised_rent
            FROM applications a
            LEFT JOIN properties p ON p.id = a.property_id
            LEFT JOIN listings l ON l.id = a.listing_id
        """,
        "search": ["a.applicant", "a.email", "p.address"],
        "order": "a.applied_at DESC",
    },
    "documents": {
        "sql": """
            SELECT d.*, p.address, p.suburb, o.name AS owner_name
            FROM documents d
            LEFT JOIN properties p ON p.id = d.property_id
            LEFT JOIN owners o ON o.id = d.owner_id
        """,
        "search": ["d.name", "d.category", "p.address", "o.name"],
        "order": "d.uploaded_at DESC",
    },
    "rent_reviews": {
        "sql": """
            SELECT r.*, t.rent_weekly AS current_tenancy_rent, p.address, p.suburb,
                   tn.first_name || ' ' || tn.last_name AS tenant_name, o.name AS owner_name
            FROM rent_reviews r
            JOIN tenancies t ON t.id = r.tenancy_id
            JOIN properties p ON p.id = t.property_id
            JOIN tenants tn ON tn.id = t.tenant_id
            LEFT JOIN owners o ON o.id = p.owner_id
        """,
        "search": ["p.address", "tn.last_name"],
        "order": "r.due_date",
    },
    "owner_payments": {
        "sql": """
            SELECT op.*, o.name AS owner_name, o.entity AS owner_entity
            FROM owner_payments op JOIN owners o ON o.id = op.owner_id
        """,
        "search": ["o.name", "op.reference"],
        "order": "op.period_start DESC, o.name",
    },
    "statements": {
        "sql": """
            SELECT s.*, o.name AS owner_name, o.entity AS owner_entity
            FROM statements s JOIN owners o ON o.id = s.owner_id
        """,
        "search": ["o.name"],
        "order": "s.period_start DESC, o.name",
    },
    "bank_txns": {
        "sql": "SELECT * FROM bank_txns",
        "search": ["description", "account"],
        "order": "txn_date DESC, id DESC",
    },
    "workflows": {
        "sql": "SELECT * FROM workflows",
        "search": ["name", "description", "trigger"],
        "order": "active DESC, name",
    },
    "automations": {
        "sql": "SELECT * FROM automations",
        "search": ["name", "description", "category"],
        "order": "active DESC, name",
    },
    "tasks": {
        "sql": """
            SELECT t.*, u.name AS assignee, u.initials, p.address, p.suburb
            FROM tasks t
            LEFT JOIN users u ON u.id = t.owner_id
            LEFT JOIN properties p ON p.id = t.property_id
        """,
        "search": ["t.title", "t.detail", "p.address", "u.name"],
        "order": "CASE t.status WHEN 'open' THEN 0 ELSE 1 END, t.due_date",
    },
    "crm_contacts": {
        "sql": """
            SELECT c.*, u.name AS agent_name,
                   (SELECT COUNT(*) FROM crm_deals d WHERE d.contact_id = c.id) AS deal_count,
                   (SELECT ROUND(SUM(d.value), 0) FROM crm_deals d WHERE d.contact_id = c.id AND d.stage != 'Settled') AS pipeline_value
            FROM crm_contacts c LEFT JOIN users u ON u.id = c.agent_id
        """,
        "search": ["c.name", "c.email", "c.suburb", "c.phone"],
        "order": "c.last_contact DESC",
    },
    "crm_deals": {
        "sql": """
            SELECT d.*, c.name AS contact_name, c.email AS contact_email, u.name AS agent_name
            FROM crm_deals d LEFT JOIN crm_contacts c ON c.id = d.contact_id LEFT JOIN users u ON u.id = d.agent_id
        """,
        "search": ["d.address", "d.suburb", "c.name"],
        "order": "d.expected_close",
    },
    "crm_listings": {
        "sql": """
            SELECT l.*, u.name AS agent_name FROM crm_listings l LEFT JOIN users u ON u.id = l.agent_id
        """,
        "search": ["l.address", "l.suburb"],
        "order": "l.status, l.days_on_market DESC",
    },
    "crm_activities": {
        "sql": """
            SELECT a.*, c.name AS contact_name FROM crm_activities a LEFT JOIN crm_contacts c ON c.id = a.contact_id
        """,
        "search": ["a.note", "c.name"],
        "order": "a.at DESC, a.id DESC",
    },
    "users": {
        "sql": "SELECT * FROM users",
        "search": ["name", "email", "role"],
        "order": "id",
    },
    "audit": {
        "sql": "SELECT * FROM audit",
        "search": ["user", "action", "detail"],
        "order": "at DESC, id DESC",
    },
}

ALIAS = {
    "properties": "p", "tenancies": "t", "tenants": "tn", "owners": "o", "bills": "b",
    "ledger": "l", "maintenance": "m", "trades": "tr", "inspections": "i", "compliance": "c",
    "keys": "k", "listings": "l", "applications": "a", "documents": "d", "rent_reviews": "r",
    "owner_payments": "op", "statements": "s", "bank_txns": "", "workflows": "", "automations": "",
    "tasks": "t", "crm_contacts": "c", "crm_deals": "d", "crm_listings": "l",
    "crm_activities": "a", "users": "", "audit": "",
}

FILTER_COLUMNS = {
    "properties": {"status": "p.status", "suburb": "p.suburb", "type": "p.type"},
    "tenancies": {"status": "t.status"},
    "bills": {"status": "b.status", "category": "b.category"},
    "maintenance": {"status": "m.status", "priority": "m.priority", "category": "m.category"},
    "inspections": {"type": "i.type"},
    "compliance": {},
    "keys": {"status": "k.status"},
    "listings": {"status": "l.status"},
    "applications": {"status": "a.status", "listing_id": "a.listing_id"},
    "documents": {"category": "d.category"},
    "tasks": {"status": "t.status", "priority": "t.priority"},
    "crm_contacts": {"stage": "c.stage", "type": "c.type"},
    "crm_deals": {"stage": "d.stage", "type": "d.type"},
    "crm_listings": {"status": "l.status", "type": "l.type"},
    "automations": {"category": "category"},
}

RELATED = {
    "properties": [
        ("tenancies", "tenancies", "property_id", "Tenancies"),
        ("bills", "bills", "property_id", "Bills"),
        ("maintenance", "maintenance", "property_id", "Maintenance"),
        ("inspections", "inspections", "property_id", "Inspections"),
        ("compliance", "compliance", "property_id", "Compliance"),
        ("keys", "keys", "property_id", "Keys"),
        ("listings", "listings", "property_id", "Listings"),
        ("documents", "documents", "property_id", "Documents"),
    ],
    "tenancies": [
        ("ledger", "ledger", "tenancy_id", "Ledger"),
        ("rent_reviews", "rent_reviews", "tenancy_id", "Rent reviews"),
        ("inspections", "inspections", "tenancy_id", "Inspections"),
        ("maintenance", "maintenance", "tenancy_id", "Maintenance"),
        ("documents", "documents", "tenancy_id", "Documents"),
    ],
    "owners": [
        ("properties", "properties", "owner_id", "Properties"),
        ("statements", "statements", "owner_id", "Statements"),
        ("owner_payments", "owner_payments", "owner_id", "Owner payments"),
    ],
    "crm_contacts": [
        ("crm_deals", "crm_deals", "contact_id", "Deals"),
        ("crm_activities", "crm_activities", "contact_id", "Activity"),
    ],
    "maintenance": [("bills", "bills", "job_id", "Linked bills")],
    "listings": [("applications", "applications", "listing_id", "Applications")],
}

PATCHABLE = {
    "properties": ["status", "rent_weekly", "headline", "notes", "manager_id"],
    "tenancies": ["status", "rent_weekly", "end_date", "review_due", "notes"],
    "owners": ["email", "phone", "notes", "portal_code"],
    "bills": ["status", "approved_by"],
    "maintenance": ["status", "cost", "trade_id", "scheduled_for", "priority"],
    "compliance": ["notes"],
    "keys": ["holder", "issued_to", "status", "location"],
    "applications": ["status", "note"],
    "tasks": ["status", "due_date", "priority"],
    "automations": ["active"],
    "workflows": ["active"],
    "crm_contacts": ["stage", "last_contact", "notes"],
    "crm_deals": ["stage", "probability", "expected_close", "note"],
    "crm_listings": ["status"],
    "rent_reviews": ["status", "proposed_rent", "notice_date"],
    "documents": ["category"],
}


def decorate(resource, row):
    if not row:
        return row
    if resource == "tenancies":
        rent = row.get("rent_weekly") or 0
        bal = row.get("balance") or 0
        weeks = round(bal / rent, 1) if rent and bal > 0 else 0
        row["arrears_weeks"] = weeks
        row["risk_score"], row["risk_band"] = risk(bal, rent)
        row["days_to_end"] = days_until(row.get("end_date"))
    elif resource == "compliance":
        d = days_until(row.get("next_due"))
        row["days_left"] = d
        row["status"] = "overdue" if d is not None and d < 0 else ("due_soon" if d is not None and d <= 30 else "current")
    elif resource == "inspections":
        if row.get("status") == "scheduled" and days_until(row.get("scheduled_for")) is not None \
                and days_until(row.get("scheduled_for")) < 0:
            row["status"] = "overdue"
        row["days_away"] = days_until(row.get("scheduled_for"))
    elif resource == "bills":
        row["days_overdue"] = max(0, -(days_until(row.get("due_date")) or 0)) if row.get("status") == "pending" else 0
    elif resource == "properties":
        row["display_status"] = "Vacant" if row.get("status") == "vacant" else "Leased"
        row["annual_rent"] = round((row.get("current_rent") or row.get("rent_weekly") or 0) * 52, 2)
    elif resource == "tasks":
        row["days_away"] = days_until(row.get("due_date"))
    elif resource == "applications":
        row["days_ago"] = -(days_until(row.get("applied_at")) or 0)
    return row


def risk(balance, rent_weekly):
    if not balance or balance <= 0:
        return 0, "Clear"
    weeks = balance / rent_weekly if rent_weekly else 0
    score = min(100, int(round(weeks * 20 + 8 * min(weeks, 4))))
    band = "Critical" if score >= 70 else ("High" if score >= 40 else "Watch")
    return score, band


# --------------------------------------------------------------------------
# API handlers
# --------------------------------------------------------------------------

def api_bootstrap(conn):
    agency = q1(conn, "SELECT * FROM agency WHERE id = 1")
    counts = q1(conn, """
        SELECT (SELECT COUNT(*) FROM properties) properties,
               (SELECT COUNT(*) FROM tenancies WHERE status IN ('active','ending')) tenancies,
               (SELECT COUNT(*) FROM owners) owners,
               (SELECT COUNT(*) FROM maintenance WHERE status NOT IN ('completed','rejected')) open_jobs,
               (SELECT COUNT(*) FROM compliance WHERE next_due < :today) compliance_overdue,
               (SELECT COUNT(*) FROM tasks WHERE status = 'open') open_tasks,
               (SELECT COUNT(*) FROM applications WHERE status = 'new') new_applications,
               (SELECT COUNT(*) FROM bank_txns WHERE status = 'unmatched') unmatched
    """, {"today": iso(TODAY)})
    user = q1(conn, "SELECT * FROM users WHERE id = 2")
    seeded = q1(conn, "SELECT value FROM settings WHERE key = 'seeded_on'")
    return {
        "agency": agency,
        "user": user,
        "counts": counts,
        "today": iso(TODAY),
        "seeded_on": seeded["value"] if seeded else iso(TODAY),
        "billing": billing_summary(conn),
    }


def billing_summary(conn):
    agency = q1(conn, "SELECT * FROM agency WHERE id = 1")
    props = q1(conn, "SELECT COUNT(*) n FROM properties")["n"]
    price = agency["price_per_property"]
    monthly_incl = round(props * price, 2)
    ex = round(monthly_incl / 1.1, 2)
    return {
        "plan": agency["plan"],
        "properties": props,
        "price_per_property": price,
        "monthly_incl_gst": monthly_incl,
        "monthly_ex_gst": ex,
        "gst": round(monthly_incl - ex, 2),
        "annual_incl_gst": round(monthly_incl * 12, 2),
        "seats": 6,
        "seats_included": 10,
        "next_invoice": iso(add_months(TODAY.replace(day=1), 1)),
    }


def api_dashboard(conn):
    counts = q1(conn, """
        SELECT (SELECT COUNT(*) FROM properties) properties,
               (SELECT COUNT(*) FROM properties WHERE status = 'vacant') vacant,
               (SELECT COUNT(*) FROM tenancies WHERE status IN ('active','ending')) tenancies,
               (SELECT COUNT(*) FROM owners) owners
    """)
    weekly = q1(conn, "SELECT COALESCE(SUM(rent_weekly),0) v FROM tenancies WHERE status IN ('active','ending')")["v"]
    bal_rows = q(conn, """
        SELECT t.id, t.rent_weekly, p.address, p.suburb,
               tn.first_name || ' ' || tn.last_name AS tenant_name,
               ROUND(SUM(l.debit - l.credit),2) AS balance
        FROM tenancies t
        JOIN properties p ON p.id = t.property_id
        JOIN tenants tn ON tn.id = t.tenant_id
        JOIN ledger l ON l.tenancy_id = t.id
        WHERE t.status IN ('active','ending')
        GROUP BY t.id HAVING balance > 0
        ORDER BY balance / t.rent_weekly DESC
    """)
    arrears_total = round(sum(r["balance"] for r in bal_rows), 2)
    bands = {"Clear": 0, "Watch": 0, "High": 0, "Critical": 0}
    for r in bal_rows:
        _, band = risk(r["balance"], r["rent_weekly"])
        bands[band] += 1
    bands["Clear"] = counts["tenancies"] - len(bal_rows)

    comp = q1(conn, """
        SELECT COUNT(*) total,
               SUM(CASE WHEN next_due < :today THEN 1 ELSE 0 END) overdue,
               SUM(CASE WHEN next_due >= :today AND next_due <= :soon THEN 1 ELSE 0 END) due_soon,
               SUM(CASE WHEN next_due > :soon THEN 1 ELSE 0 END) current
        FROM compliance
    """, {"today": iso(TODAY), "soon": iso(TODAY + timedelta(days=30))})

    jobs = q1(conn, """
        SELECT COUNT(*) open,
               SUM(CASE WHEN priority IN ('Urgent','High') THEN 1 ELSE 0 END) urgent,
               SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) completed
        FROM maintenance WHERE status NOT IN ('completed','rejected')
    """)
    insp = q1(conn, "SELECT COUNT(*) n FROM inspections WHERE status = 'scheduled' AND scheduled_for BETWEEN :a AND :b",
              {"a": iso(TODAY), "b": iso(TODAY + timedelta(days=14))})
    reviews = q1(conn, "SELECT COUNT(*) n FROM rent_reviews WHERE status != 'Complete' AND due_date <= :d",
                 {"d": iso(TODAY + timedelta(days=90))})["n"]
    unread = q1(conn, "SELECT COUNT(*) n FROM statements WHERE status = 'issued'")["n"]

    # Six-month ledger trend
    trend = q(conn, """
        SELECT substr(entry_date,1,7) month,
               ROUND(SUM(CASE WHEN type = 'rent' THEN debit ELSE 0 END),2) charged,
               ROUND(SUM(CASE WHEN type = 'rent' THEN credit ELSE 0 END),2) collected
        FROM ledger WHERE entry_date >= :from
        GROUP BY month ORDER BY month
    """, {"from": iso(add_months(TODAY.replace(day=1), -5))})

    by_suburb = q(conn, """
        SELECT p.suburb, COUNT(*) properties, ROUND(SUM(t.rent_weekly),0) weekly
        FROM tenancies t JOIN properties p ON p.id = t.property_id
        WHERE t.status IN ('active','ending')
        GROUP BY p.suburb ORDER BY weekly DESC LIMIT 8
    """)

    upcoming = q(conn, """
        SELECT 'Compliance' kind, c.obligation title, p.address, p.suburb, c.next_due due, c.id ref
        FROM compliance c JOIN properties p ON p.id = c.property_id
        WHERE c.next_due < :soon
        ORDER BY c.next_due LIMIT 4
    """, {"soon": iso(TODAY + timedelta(days=30))})
    upcoming += q(conn, """
        SELECT 'Inspection' kind, i.type title, p.address, p.suburb, i.scheduled_for due, i.id ref
        FROM inspections i JOIN properties p ON p.id = i.property_id
        WHERE i.status IN ('scheduled','overdue')
        ORDER BY i.scheduled_for LIMIT 3
    """)
    upcoming += q(conn, """
        SELECT 'Task' kind, t.title title, p.address, p.suburb, t.due_date due, t.id ref
        FROM tasks t LEFT JOIN properties p ON p.id = t.property_id
        WHERE t.status = 'open'
        ORDER BY t.due_date LIMIT 3
    """)
    upcoming.sort(key=lambda x: x["due"] or "")

    recent = q(conn, "SELECT * FROM audit ORDER BY at DESC, id DESC LIMIT 7")

    return {
        "kpis": {
            "properties": counts["properties"],
            "occupied": counts["tenancies"],
            "vacant": counts["vacant"],
            "occupancy": round(100 * counts["tenancies"] / counts["properties"], 1) if counts["properties"] else 0,
            "weekly_rent": round(weekly, 2),
            "annual_rent": round(weekly * 52, 2),
            "arrears": arrears_total,
            "arrears_tenancies": len(bal_rows),
            "arrears_pct": round(100 * arrears_total / (weekly * 52 / 12), 1) if weekly else 0,
            "compliance_overdue": comp["overdue"] or 0,
            "compliance_due_soon": comp["due_soon"] or 0,
            "compliance_total": comp["total"] or 0,
            "open_jobs": jobs["open"] or 0,
            "urgent_jobs": jobs["urgent"] or 0,
            "inspections_14d": insp["n"] or 0,
            "rent_reviews_90d": reviews,
            "unread_statements": unread,
            "owners": counts["owners"],
            "band_critical": bands["Critical"],
            "band_high": bands["High"],
            "band_watch": bands["Watch"],
        },
        "bands": bands,
        "trend": trend,
        "by_suburb": by_suburb,
        "top_arrears": [dict(r, **dict(zip(("risk_score", "risk_band"), risk(r["balance"], r["rent_weekly"])))) for r in bal_rows[:6]],
        "upcoming": upcoming,
        "recent": recent,
        "compliance": comp,
    }


def api_rent_roll(conn, args):
    suburb = args.get("suburb", [""])[0]
    rows = q(conn, RESOURCES["tenancies"]["sql"] + """
        WHERE t.status IN ('active','ending') AND (:suburb = '' OR p.suburb = :suburb)
        ORDER BY p.suburb, p.address
    """, {"suburb": suburb})
    rows = [decorate("tenancies", r) for r in rows]
    comp = {(r["property_id"], r["obligation"]): r for r in q(conn, "SELECT * FROM compliance")}
    for r in rows:
        overdue = q1(conn, "SELECT COUNT(*) n FROM compliance WHERE property_id = :p AND next_due < :t",
                     {"p": r["property_id"], "t": iso(TODAY)})["n"]
        r["compliance_overdue"] = overdue
        r["review_in"] = days_until(r.get("review_due"))
    total_weekly = round(sum(r["rent_weekly"] for r in rows), 2)
    return {
        "rows": rows,
        "totals": {
            "properties": len(rows),
            "weekly": total_weekly,
            "annual": round(total_weekly * 52, 2),
            "monthly": round(total_weekly * 52 / 12, 2),
            "arrears": round(sum(max(0, r["balance"]) for r in rows), 2),
            "suburbs": sorted({r["suburb"] for r in rows}),
        },
    }


def api_arrears(conn):
    rows = q(conn, """
        SELECT t.id, t.rent_weekly, t.start_date, t.end_date, p.address, p.suburb,
               tn.first_name || ' ' || tn.last_name AS tenant_name, tn.phone, tn.email,
               u.name AS manager_name,
               ROUND(SUM(l.debit - l.credit),2) AS balance,
               MAX(CASE WHEN l.credit > 0 THEN l.entry_date END) AS last_payment
        FROM tenancies t
        JOIN properties p ON p.id = t.property_id
        JOIN tenants tn ON tn.id = t.tenant_id
        JOIN ledger l ON l.tenancy_id = t.id
        LEFT JOIN users u ON u.id = t.manager_id
        WHERE t.status IN ('active','ending')
        GROUP BY t.id HAVING balance > 0
        ORDER BY balance / t.rent_weekly DESC
    """)
    for r in rows:
        r["weeks"] = round(r["balance"] / r["rent_weekly"], 1)
        r["risk_score"], r["risk_band"] = risk(r["balance"], r["rent_weekly"])
        r["last_payment_days"] = -(days_until(r["last_payment"]) or 0) if r["last_payment"] else None
    return {
        "rows": rows,
        "totals": {
            "count": len(rows),
            "value": round(sum(r["balance"] for r in rows), 2),
            "critical": sum(1 for r in rows if r["risk_band"] == "Critical"),
            "high": sum(1 for r in rows if r["risk_band"] == "High"),
            "watch": sum(1 for r in rows if r["risk_band"] == "Watch"),
        },
    }


def api_insights(conn):
    # Under-market: current rent against the comparable market rent held on the property
    under = []
    for t in q(conn, """
        SELECT t.id, t.rent_weekly, p.address, p.suburb, p.beds, p.type, p.market_rent,
               tn.first_name || ' ' || tn.last_name AS tenant_name, t.review_due, o.name AS owner_name
        FROM tenancies t JOIN properties p ON p.id = t.property_id
        JOIN tenants tn ON tn.id = t.tenant_id LEFT JOIN owners o ON o.id = p.owner_id
        WHERE t.status IN ('active','ending')
    """):
        med = t["market_rent"]
        if med and t["rent_weekly"] < med * 0.96:
            gap = round(med - t["rent_weekly"], 0)
            under.append(dict(t, median=round(med, 0), gap_week=gap, gap_year=round(gap * 52, 0),
                              gap_pct=round(100 * gap / med, 1)))
    under.sort(key=lambda r: r["gap_year"], reverse=True)

    suppliers = q(conn, """
        SELECT tr.id, tr.name, tr.trade, tr.rating, tr.jobs_count,
               COUNT(m.id) jobs, ROUND(AVG(m.cost),0) avg_cost,
               ROUND(SUM(m.cost),0) total_spend,
               SUM(CASE WHEN m.status = 'completed' THEN 1 ELSE 0 END) completed
        FROM trades tr LEFT JOIN maintenance m ON m.trade_id = tr.id
        GROUP BY tr.id ORDER BY tr.rating DESC
    """)

    vacant = q(conn, """
        SELECT p.id, p.address, p.suburb, p.rent_weekly, p.beds, p.type,
               l.available_from, l.views, l.enquiries
        FROM properties p LEFT JOIN listings l ON l.property_id = p.id
        WHERE p.status = 'vacant'
        ORDER BY l.views DESC
    """)
    for v in vacant:
        v["days_vacant"] = -(days_until(v["available_from"]) or 0) if v["available_from"] else 0
        v["lost_rent"] = round(v["rent_weekly"] * max(0, v["days_vacant"]) / 7, 0)

    comp_hot = q(conn, """
        SELECT obligation, COUNT(*) total,
               SUM(CASE WHEN next_due < :today THEN 1 ELSE 0 END) overdue
        FROM compliance GROUP BY obligation HAVING overdue > 0 ORDER BY overdue DESC
    """, {"today": iso(TODAY)})

    return {
        "under_market": under,
        "suppliers": suppliers,
        "vacant": vacant,
        "compliance_hotspots": comp_hot,
        "summary": {
            "under_market_count": len(under),
            "under_market_value": round(sum(u["gap_year"] for u in under), 0),
            "vacant_count": len(vacant),
            "vacant_weekly": round(sum(v["rent_weekly"] for v in vacant), 0),
            "supplier_spend": round(sum(s["total_spend"] or 0 for s in suppliers), 0),
        },
    }


REPORTS = {
    "rent-roll-valuation": ("Rent roll valuation", "Capitalised management fee at 3.0x, the multiple paid for a clean metropolitan rent roll."),
    "arrears-ageing": ("Arrears ageing", "Outstanding rent by age band, the report a principal reads before a portfolio review."),
    "owner-income": ("Owner income statement", "Gross rent, fees and net to owners across the last three statement periods."),
    "compliance-audit": ("Compliance audit", "Every obligation by status, with the certificates a regulator would ask for."),
    "vacancy": ("Vacancy and lost rent", "Vacant properties, days on market and the rent they are not earning."),
    "trust-trial-balance": ("Trust trial balance", "Debits, credits and balance by ledger type for the trust account."),
    "crm-conversion": ("CRM conversion", "Pipeline by stage with weighted value and conversion."),
    "portfolio-performance": ("Portfolio performance", "Achieved rent against suburb median for every managed property."),
}


def api_report(conn, key):
    if key == "rent-roll-valuation":
        rows = q(conn, """
            SELECT p.address, p.suburb, p.beds, o.name AS owner_name, t.rent_weekly, t.start_date,
                   ROUND(t.rent_weekly * 52, 2) annual_rent,
                   ROUND(t.rent_weekly * 52 * 0.08, 2) annual_fee,
                   ROUND(t.rent_weekly * 52 * 0.08 * 3, 0) capital_value
            FROM tenancies t JOIN properties p ON p.id = t.property_id LEFT JOIN owners o ON o.id = p.owner_id
            WHERE t.status IN ('active','ending') ORDER BY capital_value DESC
        """)
        return {"key": key, "title": REPORTS[key][0], "note": REPORTS[key][1],
                "columns": [("address", "Property"), ("suburb", "Suburb"), ("owner_name", "Owner"),
                            ("rent_weekly", "Weekly", "money"), ("annual_rent", "Annual rent", "money"),
                            ("annual_fee", "Annual fee", "money"), ("capital_value", "Capital value", "money")],
                "rows": rows,
                "totals": {"capital_value": sum(r["capital_value"] for r in rows),
                           "annual_rent": round(sum(r["annual_rent"] for r in rows), 2),
                           "annual_fee": round(sum(r["annual_fee"] for r in rows), 2)}}
    if key == "arrears-ageing":
        rows = q(conn, """
            SELECT p.address, p.suburb, tn.first_name || ' ' || tn.last_name AS tenant_name,
                   t.rent_weekly, ROUND(SUM(l.debit - l.credit),2) balance
            FROM tenancies t JOIN properties p ON p.id = t.property_id
            JOIN tenants tn ON tn.id = t.tenant_id JOIN ledger l ON l.tenancy_id = t.id
            WHERE t.status IN ('active','ending')
            GROUP BY t.id HAVING balance > 0 ORDER BY balance DESC
        """)
        for r in rows:
            days = round(r["balance"] / r["rent_weekly"] * 7)
            r["band"] = "1-7 days" if days <= 7 else ("8-14 days" if days <= 14 else ("15-30 days" if days <= 30 else "31+ days"))
        return {"key": key, "title": REPORTS[key][0], "note": REPORTS[key][1],
                "columns": [("address", "Property"), ("suburb", "Suburb"), ("tenant_name", "Tenant"),
                            ("rent_weekly", "Weekly", "money"), ("balance", "Outstanding", "money"), ("band", "Age band")],
                "rows": rows, "totals": {"balance": round(sum(r["balance"] for r in rows), 2)}}
    if key == "owner-income":
        rows = q(conn, """
            SELECT o.name AS owner_name, s.period_start, s.period_end, s.gross, s.fees, s.net, s.status
            FROM statements s JOIN owners o ON o.id = s.owner_id
            ORDER BY s.period_start DESC, o.name LIMIT 40
        """)
        return {"key": key, "title": REPORTS[key][0], "note": REPORTS[key][1],
                "columns": [("owner_name", "Owner"), ("period_start", "From", "date"), ("period_end", "To", "date"),
                            ("gross", "Gross", "money"), ("fees", "Fees", "money"), ("net", "Net", "money"),
                            ("status", "Status", "badge")],
                "rows": rows, "totals": {"gross": round(sum(r["gross"] for r in rows), 2),
                                          "fees": round(sum(r["fees"] for r in rows), 2),
                                          "net": round(sum(r["net"] for r in rows), 2)}}
    if key == "compliance-audit":
        rows = q(conn, """
            SELECT obligation, COUNT(*) total,
                   SUM(CASE WHEN next_due < :today THEN 1 ELSE 0 END) overdue,
                   SUM(CASE WHEN next_due >= :today AND next_due <= :soon THEN 1 ELSE 0 END) due_soon,
                   SUM(CASE WHEN next_due > :soon THEN 1 ELSE 0 END) current,
                   ROUND(100.0 * SUM(CASE WHEN next_due >= :today THEN 1 ELSE 0 END) / COUNT(*), 1) compliance
            FROM compliance GROUP BY obligation ORDER BY overdue DESC, obligation
        """, {"today": iso(TODAY), "soon": iso(TODAY + timedelta(days=30))})
        return {"key": key, "title": REPORTS[key][0], "note": REPORTS[key][1],
                "columns": [("obligation", "Obligation"), ("total", "Properties"), ("current", "Current"),
                            ("due_soon", "Due soon"), ("overdue", "Overdue"), ("compliance", "% compliant")],
                "rows": rows, "totals": {"total": sum(r["total"] for r in rows),
                                          "overdue": sum(r["overdue"] for r in rows)}}
    if key == "vacancy":
        rows = q(conn, """
            SELECT p.address, p.suburb, p.rent_weekly, l.available_from, l.views, l.enquiries,
                   CAST(julianday(:today) - julianday(l.available_from) AS INTEGER) days_vacant
            FROM properties p LEFT JOIN listings l ON l.property_id = p.id WHERE p.status = 'vacant'
            ORDER BY days_vacant DESC
        """, {"today": iso(TODAY)})
        for r in rows:
            r["lost_rent"] = round((r["rent_weekly"] or 0) * max(0, r["days_vacant"] or 0) / 7, 0)
        return {"key": key, "title": REPORTS[key][0], "note": REPORTS[key][1],
                "columns": [("address", "Property"), ("suburb", "Suburb"), ("rent_weekly", "Weekly", "money"),
                            ("days_vacant", "Days vacant"), ("views", "Views"), ("enquiries", "Enquiries"),
                            ("lost_rent", "Lost rent", "money")],
                "rows": rows, "totals": {"lost_rent": sum(r["lost_rent"] for r in rows)}}
    if key == "trust-trial-balance":
        rows = q(conn, """
            SELECT type, ROUND(SUM(debit),2) debits, ROUND(SUM(credit),2) credits,
                   ROUND(SUM(debit - credit),2) balance, COUNT(*) entries
            FROM ledger GROUP BY type ORDER BY type
        """)
        return {"key": key, "title": REPORTS[key][0], "note": REPORTS[key][1],
                "columns": [("type", "Type"), ("entries", "Entries"), ("debits", "Debits", "money"),
                            ("credits", "Credits", "money"), ("balance", "Balance", "money")],
                "rows": rows, "totals": {"debits": round(sum(r["debits"] for r in rows), 2),
                                          "credits": round(sum(r["credits"] for r in rows), 2),
                                          "balance": round(sum(r["balance"] for r in rows), 2)}}
    if key == "crm-conversion":
        rows = q(conn, """
            SELECT stage, COUNT(*) deals, ROUND(SUM(value),0) value,
                   ROUND(AVG(probability),0) avg_probability,
                   ROUND(SUM(value * probability / 100.0),0) weighted
            FROM crm_deals GROUP BY stage ORDER BY weighted DESC
        """)
        return {"key": key, "title": REPORTS[key][0], "note": REPORTS[key][1],
                "columns": [("stage", "Stage"), ("deals", "Deals"), ("value", "Value", "money"),
                            ("avg_probability", "Avg probability"), ("weighted", "Weighted", "money")],
                "rows": rows, "totals": {"value": sum(r["value"] for r in rows),
                                          "weighted": sum(r["weighted"] for r in rows)}}
    if key == "portfolio-performance":
        rows = q(conn, """
            SELECT p.address, p.suburb, p.beds, p.market_rent, t.rent_weekly
            FROM properties p JOIN tenancies t ON t.property_id = p.id
            WHERE t.status IN ('active','ending') ORDER BY p.suburb, p.address
        """)
        for r in rows:
            r["suburb_median"] = r["market_rent"]
            r["variance"] = round(r["rent_weekly"] - r["market_rent"]) if r["market_rent"] else None
        rows.sort(key=lambda r: (r["variance"] if r["variance"] is not None else 0))
        return {"key": key, "title": REPORTS[key][0], "note": REPORTS[key][1],
                "columns": [("address", "Property"), ("suburb", "Suburb"), ("beds", "Beds"),
                            ("rent_weekly", "Achieved", "money"), ("suburb_median", "Comparable rent", "money"),
                            ("variance", "Variance", "money")],
                "rows": rows, "totals": {"variance": sum(r["variance"] or 0 for r in rows)}}
    return None


def api_owner_portal(conn, code):
    owner = q1(conn, "SELECT * FROM owners WHERE portal_code = :c", {"c": code})
    if not owner:
        return None
    props = q(conn, """
        SELECT p.*, t.rent_weekly AS let_rent, t.id AS tenancy_id, t.end_date,
               tn.first_name || ' ' || tn.last_name AS tenant_name
        FROM properties p LEFT JOIN tenancies t ON t.property_id = p.id AND t.status IN ('active','ending')
        LEFT JOIN tenants tn ON tn.id = t.tenant_id WHERE p.owner_id = :o ORDER BY p.address
    """, {"o": owner["id"]})
    statements = q(conn, "SELECT * FROM statements WHERE owner_id = :o ORDER BY period_start DESC LIMIT 6", {"o": owner["id"]})
    payments = q(conn, "SELECT * FROM owner_payments WHERE owner_id = :o ORDER BY period_start DESC LIMIT 6", {"o": owner["id"]})
    jobs = q(conn, """
        SELECT m.*, p.address FROM maintenance m JOIN properties p ON p.id = m.property_id
        WHERE p.owner_id = :o AND m.status NOT IN ('completed','rejected') ORDER BY m.reported_at DESC
    """, {"o": owner["id"]})
    comp = q(conn, """
        SELECT c.*, p.address FROM compliance c JOIN properties p ON p.id = c.property_id
        WHERE p.owner_id = :o AND c.next_due <= :soon ORDER BY c.next_due
    """, {"o": owner["id"], "soon": iso(TODAY + timedelta(days=60))})
    for c in comp:
        c["status"] = "overdue" if c["next_due"] < iso(TODAY) else "due_soon"
    return {"owner": owner, "properties": props, "statements": statements, "payments": payments,
            "jobs": jobs, "compliance": comp,
            "totals": {"properties": len(props), "weekly": round(sum((p["let_rent"] or 0) for p in props), 2),
                       "unopened": sum(1 for s in statements if s["status"] == "issued")}}


def api_tenant_portal(conn, code):
    tenant = q1(conn, "SELECT * FROM tenants WHERE portal_code = :c", {"c": code})
    if not tenant:
        return None
    tenancy = q1(conn, """
        SELECT t.*, p.address, p.suburb, p.postcode, p.beds, p.baths, p.type AS property_type,
               u.name AS manager_name, u.email AS manager_email, u.phone AS manager_phone,
               ROUND(COALESCE((SELECT SUM(l.debit - l.credit) FROM ledger l WHERE l.tenancy_id = t.id),0),2) balance
        FROM tenancies t JOIN properties p ON p.id = t.property_id LEFT JOIN users u ON u.id = t.manager_id
        WHERE t.tenant_id = :t AND t.status IN ('active','ending') ORDER BY t.start_date DESC LIMIT 1
    """, {"t": tenant["id"]})
    if not tenancy:
        return {"tenant": tenant, "tenancy": None, "ledger": [], "documents": [], "inspections": [], "jobs": []}
    ledger = q(conn, "SELECT * FROM ledger WHERE tenancy_id = :t ORDER BY entry_date DESC, id DESC LIMIT 14",
               {"t": tenancy["id"]})
    docs = q(conn, "SELECT * FROM documents WHERE tenancy_id = :t ORDER BY uploaded_at DESC LIMIT 8",
             {"t": tenancy["id"]})
    inspections = q(conn, "SELECT * FROM inspections WHERE tenancy_id = :t AND status IN ('scheduled','completed') ORDER BY scheduled_for LIMIT 6",
                    {"t": tenancy["id"]})
    jobs = q(conn, "SELECT * FROM maintenance WHERE tenancy_id = :t ORDER BY reported_at DESC LIMIT 8",
             {"t": tenancy["id"]})
    for j in jobs:
        j["days_ago"] = -(days_until(j["reported_at"]) or 0)
    return {"tenant": tenant, "tenancy": tenancy, "ledger": ledger, "documents": docs,
            "inspections": inspections, "jobs": jobs,
            "balance_weeks": round(max(0, tenancy["balance"]) / tenancy["rent_weekly"], 1) if tenancy["rent_weekly"] else 0}


def api_search(conn, term):
    like = f"%{term}%"
    out = []
    for label, sql, fields in [
        ("Property", "SELECT id, address || ', ' || suburb AS label, suburb AS sub FROM properties WHERE address LIKE :q OR suburb LIKE :q LIMIT 5", None),
        ("Tenant", "SELECT id, first_name || ' ' || last_name AS label, email AS sub FROM tenants WHERE first_name LIKE :q OR last_name LIKE :q OR email LIKE :q LIMIT 5", None),
        ("Owner", "SELECT id, name AS label, email AS sub FROM owners WHERE name LIKE :q OR entity LIKE :q LIMIT 4", None),
        ("Contact", "SELECT id, name AS label, suburb AS sub FROM crm_contacts WHERE name LIKE :q LIMIT 4", None),
        ("Bill", "SELECT id, supplier AS label, reference AS sub FROM bills WHERE supplier LIKE :q OR reference LIKE :q LIMIT 3", None),
    ]:
        for r in q(conn, sql, {"q": like}):
            out.append({"type": label, "id": r["id"], "label": r["label"], "sub": r["sub"]})
    return out


# --------------------------------------------------------------------------
# Writes
# --------------------------------------------------------------------------

def audit(conn, action, entity, entity_id, detail):
    conn.execute("INSERT INTO audit (at,user,action,entity,entity_id,detail) VALUES (?,?,?,?,?,?)",
                 (datetime.now().strftime("%Y-%m-%d %H:%M"), "Sofia Marchetti", action, entity, entity_id, detail))


def record_payment(conn, body):
    tid = int(body["tenancy_id"])
    amount = money(body.get("amount"))
    if amount <= 0:
        raise ValueError("Amount must be greater than zero")
    t = q1(conn, "SELECT t.*, p.address FROM tenancies t JOIN properties p ON p.id = t.property_id WHERE t.id = :id", {"id": tid})
    if not t:
        raise ValueError("Tenancy not found")
    today = body.get("date") or iso(TODAY)
    ref = f"PMT-{int(datetime.now().timestamp()) % 1000000:06d}"
    conn.execute("""INSERT INTO ledger (tenancy_id,entry_date,type,description,debit,credit,method,reference,status,created_at)
                    VALUES (?,?,?,?,?,?,?,?,?,?)""",
                 (tid, today, body.get("type", "rent"), body.get("description") or f"Rent received - {t['address']}",
                  0, amount, body.get("method", "Bank transfer"), ref, "posted", iso(TODAY)))
    conn.commit()
    bal = q1(conn, "SELECT ROUND(COALESCE(SUM(debit-credit),0),2) v FROM ledger WHERE tenancy_id = :t", {"t": tid})["v"]
    audit(conn, "Recorded payment", "ledger", tid, f"{amount:.2f} received, balance now {bal:.2f}")
    conn.commit()
    return {"ok": True, "balance": bal, "reference": ref}


def complete_inspection(conn, iid, body):
    score = int(body.get("score") or 85)
    notes = body.get("notes") or "Inspection completed."
    conn.execute("UPDATE inspections SET status='completed', completed_at=:d, score=:s, notes=:n WHERE id=:id",
                 {"d": iso(TODAY), "s": score, "n": notes, "id": iid})
    insp = q1(conn, "SELECT * FROM inspections WHERE id=:id", {"id": iid})
    if insp and insp["type"] == "Routine" and insp["tenancy_id"]:
        nxt = add_months(TODAY, 6)
        conn.execute("""INSERT INTO inspections (property_id,tenancy_id,type,scheduled_for,status,notes,report_ref)
                        VALUES (?,?,?,?,?,?,?)""",
                     (insp["property_id"], insp["tenancy_id"], "Routine", iso(nxt), "scheduled",
                      "Six-monthly routine inspection.", f"INS-{9000 + insp['property_id']}"))
    audit(conn, "Completed inspection", "inspections", iid, f"{insp['type']} completed, score {score}")
    conn.commit()
    return {"ok": True, "next": iso(add_months(TODAY, 6))}


def renew_compliance(conn, cid, body):
    row = q1(conn, "SELECT * FROM compliance WHERE id=:id", {"id": cid})
    if not row:
        raise ValueError("Obligation not found")
    completed = body.get("completed") or iso(TODAY)
    cert = body.get("certificate_no") or row.get("certificate_no") or f"CERT-{row['id']:06d}"
    nxt = add_months(date.fromisoformat(completed), row["cycle_months"])
    conn.execute("""UPDATE compliance SET last_completed=:c, next_due=:n, certificate_no=:cert, reminder_sent=0
                    WHERE id=:id""", {"c": completed, "n": iso(nxt), "cert": cert, "id": cid})
    audit(conn, "Renewed compliance", "compliance", cid, f"{row['obligation']} renewed to {iso(nxt)}")
    conn.commit()
    return {"ok": True, "next_due": iso(nxt), "certificate_no": cert}


def issue_statement(conn, sid):
    s = q1(conn, "SELECT s.*, o.name FROM statements s JOIN owners o ON o.id=s.owner_id WHERE s.id=:id", {"id": sid})
    if not s:
        raise ValueError("Statement not found")
    conn.execute("UPDATE statements SET status='issued', issued_at=:d WHERE id=:id", {"d": iso(TODAY), "id": sid})
    audit(conn, "Issued statement", "statements", sid, f"Statement issued to {s['name']}")
    conn.commit()
    return {"ok": True}


def pay_owner(conn, pid):
    p = q1(conn, "SELECT * FROM owner_payments WHERE id=:id", {"id": pid})
    if not p:
        raise ValueError("Payment not found")
    conn.execute("UPDATE owner_payments SET status='paid', paid_at=:d WHERE id=:id", {"d": iso(TODAY), "id": pid})
    audit(conn, "Paid owner", "owner_payments", pid, f"Owner payment {p['reference']} settled")
    conn.commit()
    return {"ok": True}


def match_txn(conn, txid, body):
    t = q1(conn, "SELECT * FROM bank_txns WHERE id=:id", {"id": txid})
    if not t:
        raise ValueError("Transaction not found")
    target_type = body.get("match_type") or "ledger"
    target_id = body.get("match_id")
    conn.execute("UPDATE bank_txns SET status='matched', match_type=:m, match_id=:mid WHERE id=:id",
                 {"m": target_type, "mid": target_id, "id": txid})
    audit(conn, "Matched transaction", "bank_txns", txid, f"{t['description']} matched")
    conn.commit()
    return {"ok": True}


def reset_demo(conn):
    conn.close()
    fresh = db.reset_db()
    seed.seed(fresh)
    fresh.close()
    return {"ok": True}


# --------------------------------------------------------------------------
# HTTP
# --------------------------------------------------------------------------

class Handler(BaseHTTPRequestHandler):
    server_version = "PropertyMate/1.0"

    def log_message(self, fmt, *args):
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

    # ------------------------------------------------------------ password gate
    def _site_password(self):
        return os.environ.get("SITE_PASSWORD") or ""

    def _auth_token(self):
        key = ("propertymate:" + self._site_password()).encode("utf-8")
        return hmac.new(key, b"pm-session-v1", hashlib.sha256).hexdigest()

    def _cookies(self):
        raw = self.headers.get("Cookie") or ""
        out = {}
        for part in raw.split(";"):
            if "=" in part:
                k, v = part.strip().split("=", 1)
                out[k] = v
        return out

    def _authorised(self):
        password = self._site_password()
        if not password:
            return True
        supplied = self._cookies().get("pm_auth", "")
        return hmac.compare_digest(supplied, self._auth_token())

    def _request_path(self):
        """Path seen by the client, also when Vercel rewrites everything to /api/index."""
        path = urllib.parse.urlparse(self.path).path
        original = self.headers.get("x-vercel-original-path")
        if original:
            return urllib.parse.urlparse(original).path
        if path in ("/api/index", "/api/index/"):
            for name in ("x-forwarded-uri", "x-original-url", "x-vercel-original-url"):
                value = self.headers.get(name)
                if value:
                    return urllib.parse.urlparse(value).path
        return path

    def _request_query(self):
        query = urllib.parse.urlparse(self.path).query
        if query:
            return query
        for name in ("x-vercel-original-path", "x-forwarded-uri", "x-original-url", "x-vercel-original-url"):
            value = self.headers.get(name)
            if value and "?" in value:
                return value.split("?", 1)[1]
        return ""

    def _redirect(self, location, clear_cookie=False):
        self.send_response(302)
        self.send_header("Location", location)
        if clear_cookie:
            self.send_header("Set-Cookie", "pm_auth=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def _login_page(self, error=""):
        note = '<p class="err">' + error + "</p>" if error else ""
        return (
            "<!doctype html><html lang=\"en-AU\"><head><meta charset=\"utf-8\">"
            "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">"
            "<title>PropertyMate \u00b7 Private demo</title>"
            "<style>"
            "body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;"
            "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;"
            "background:linear-gradient(150deg,#0c2823,#123f39 55%,#0a1d27);color:#eaf4f0;padding:24px}"
            ".card{width:100%;max-width:400px;background:#fff;color:#10212e;border-radius:16px;"
            "padding:34px 32px 30px;box-shadow:0 30px 80px rgba(0,0,0,.4)}"
            ".mark{width:44px;height:44px;border-radius:12px;background:linear-gradient(145deg,#12806a,#0a4a3e);"
            "display:flex;align-items:center;justify-content:center;margin-bottom:18px}"
            "h1{margin:0;font-size:24px;letter-spacing:-.02em}"
            ".sub{color:#64798b;font-size:13px;margin:4px 0 22px;line-height:1.5}"
            "label{display:block;font-size:12px;font-weight:600;color:#1d3345;margin-bottom:6px}"
            "input[type=password]{width:100%;box-sizing:border-box;border:1px solid #d6dfe6;border-radius:9px;"
            "padding:11px 12px;font-size:14px;outline:none}"
            "input[type=password]:focus{border-color:#0d5c4d;box-shadow:0 0 0 3px rgba(13,92,77,.12)}"
            "button{width:100%;margin-top:16px;background:#0d5c4d;color:#fff;border:0;border-radius:9px;"
            "padding:12px;font-size:14px;font-weight:600;cursor:pointer}"
            "button:hover{background:#0a4a3e}"
            ".err{background:#fdecea;color:#b42318;font-size:12.5px;padding:9px 11px;border-radius:8px;margin:0 0 12px}"
            ".foot{margin-top:20px;font-size:11px;color:#8296a6;line-height:1.5}"
            "</style></head><body><div class=\"card\">"
            "<div class=\"mark\"><svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" "
            "stroke=\"#fff\" stroke-width=\"1.8\" stroke-linejoin=\"round\"><path d=\"M4 20V9l8-5 8 5v11M9 20v-6h6v6\"/></svg></div>"
            "<h1>PropertyMate</h1>"
            "<p class=\"sub\">This demonstration workspace is private. Enter the password to continue.</p>"
            + note +
            "<form method=\"post\" action=\"/login\">"
            "<label for=\"pw\">Password</label>"
            "<input id=\"pw\" name=\"password\" type=\"password\" autofocus required autocomplete=\"current-password\">"
            "<button type=\"submit\">Open the workspace</button></form>"
            "<p class=\"foot\">Property management software for Australian real estate agencies \u00b7 "
            "Harbourline Property Co demonstration data.</p>"
            "</div></body></html>"
        )

    def _gate(self, path):
        """Return True when the request may proceed; otherwise responds and returns False."""
        if not self._site_password():
            return True
        if path == "/login":
            return True
        if not self._authorised():
            if path.startswith("/api/"):
                self._send(401, {"error": "Password required"})
            else:
                self._redirect("/login")
            return False
        return True

    def _send(self, status, payload, content_type="application/json; charset=utf-8"):
        if isinstance(payload, (dict, list)):
            body = json.dumps(payload, default=str).encode("utf-8")
        elif isinstance(payload, str):
            body = payload.encode("utf-8")
        else:
            body = payload
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        try:
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def _json_body(self):
        length = int(self.headers.get("Content-Length") or 0)
        if not length:
            return {}
        try:
            return json.loads(self.rfile.read(length).decode("utf-8"))
        except Exception:
            return {}

    def _static(self, path):
        rel = path.lstrip("/") or "index.html"
        if rel.endswith("/"):
            rel += "index.html"
        full = os.path.normpath(os.path.join(STATIC_DIR, rel))
        if not full.startswith(STATIC_DIR) or not os.path.isfile(full):
            return False
        ext = os.path.splitext(full)[1].lower()
        with open(full, "rb") as f:
            self._send(200, f.read(), MIME.get(ext, "application/octet-stream"))
        return True

    def do_GET(self):
        _ensure_ready()
        parsed = urllib.parse.urlparse(self.path)
        path = self._request_path()
        args = urllib.parse.parse_qs(self._request_query())
        if path == "/logout":
            self._redirect("/login", clear_cookie=True)
            return
        if path == "/login":
            if self._authorised():
                self._redirect("/")
            else:
                self._send(200, self._login_page(), "text/html; charset=utf-8")
            return
        if not self._gate(path):
            return
        if path.startswith("/api/"):
            conn = db.connect()
            try:
                result, status = self._api_get(conn, path, args)
                self._send(status, result)
            except Exception as exc:
                traceback.print_exc()
                self._send(500, {"error": str(exc)})
            finally:
                conn.close()
            return
        if path == "/":
            path = "/index.html"
        if not self._static(path):
            # SPA fallback for hash-less deep links
            if self._static("/index.html"):
                return
            self._send(404, {"error": "not found"})

    def _api_get(self, conn, path, args):
        parts = [p for p in path.strip("/").split("/") if p]
        # /api/<name>
        if len(parts) == 1:
            return {"error": "not found"}, 404
        name = parts[1]
        if name == "bootstrap":
            return api_bootstrap(conn), 200
        if name == "dashboard":
            return api_dashboard(conn), 200
        if name == "map":
            return api_map(conn), 200
        if name == "rent-roll":
            return api_rent_roll(conn, args), 200
        if name == "arrears":
            return api_arrears(conn), 200
        if name == "insights":
            return api_insights(conn), 200
        if name == "reports":
            if len(parts) == 2:
                return {"reports": [{"key": k, "title": v[0], "note": v[1]} for k, v in REPORTS.items()]}, 200
            rep = api_report(conn, parts[2])
            return (rep, 200) if rep else ({"error": "unknown report"}, 404)
        if name == "billing":
            return {"summary": billing_summary(conn)}, 200
        if name == "search":
            term = (args.get("q", [""])[0] or "").strip()
            return {"results": api_search(conn, term) if len(term) >= 2 else []}, 200
        if name == "portal":
            kind = parts[2] if len(parts) > 2 else ""
            code = parts[3] if len(parts) > 3 else ""
            data = api_owner_portal(conn, code) if kind == "owner" else api_tenant_portal(conn, code)
            return (data, 200) if data else ({"error": "portal not found"}, 404)

        if len(parts) == 4 and parts[3] == "related" and name in RESOURCES:
            out = {}
            for key, target, fk, label_name in RELATED.get(name, []):
                tspec = RESOURCES[target]
                talias = ALIAS.get(target, "")
                tprefix = f"{talias}." if talias else ""
                sql = tspec["sql"] + f" WHERE {tprefix}{fk} = :id ORDER BY {tspec['order']} LIMIT 100"
                rows = q(conn, sql, {"id": parts[2], "today": iso(TODAY), "soon": iso(TODAY + timedelta(days=30))})
                for r in rows:
                    decorate(target, r)
                out[key] = {"label": label_name, "rows": rows}
            return {"related": out}, 200

        resource = name
        if resource not in RESOURCES:
            return {"error": "unknown resource"}, 404
        spec = RESOURCES[resource]
        sql = spec["sql"]
        alias = ALIAS.get(resource, "")
        prefix = f"{alias}." if alias else ""
        params = {"today": iso(TODAY), "soon": iso(TODAY + timedelta(days=30))}
        where, order = [], spec["order"]
        if len(parts) >= 3:
            where.append(f"{prefix}id = :id")
            params["id"] = parts[2]

        for key, col in FILTER_COLUMNS.get(resource, {}).items():
            if key in args and args[key][0]:
                where.append(f"{col} = :{key}")
                params[key] = args[key][0]

        status_filter = (args.get("status", [""])[0] or "").strip()
        if resource == "compliance" and status_filter:
            if status_filter == "overdue":
                where.append("c.next_due < :today")
            elif status_filter == "due_soon":
                where.append("c.next_due >= :today AND c.next_due <= :soon")
            elif status_filter == "current":
                where.append("c.next_due > :soon")
        if resource == "inspections" and status_filter:
            if status_filter == "overdue":
                where.append("(i.status = 'overdue' OR (i.status = 'scheduled' AND i.scheduled_for < :today))")
            elif status_filter == "scheduled":
                where.append("i.status = 'scheduled' AND i.scheduled_for >= :today")
            elif status_filter in ("completed",):
                where.append("i.status = :status")
                params["status"] = status_filter

        if "tenancy_id" in args:
            where.append(f"{prefix}tenancy_id = :tenancy_id")
            params["tenancy_id"] = args["tenancy_id"][0]
        if "property_id" in args:
            if resource == "ledger":
                where.append("l.tenancy_id IN (SELECT id FROM tenancies WHERE property_id = :property_id)")
            else:
                where.append(f"{prefix}property_id = :property_id")
            params["property_id"] = args["property_id"][0]
        if "owner_id" in args:
            where.append(f"{prefix}owner_id = :owner_id")
            params["owner_id"] = args["owner_id"][0]
        if "contact_id" in args:
            where.append(f"{prefix}contact_id = :contact_id")
            params["contact_id"] = args["contact_id"][0]

        search = (args.get("q", [""])[0] or "").strip()
        if search:
            like = f"%{search}%"
            params["like"] = like
            clauses = [f"{col} LIKE :like" for col in spec["search"]]
            where.append("(" + " OR ".join(clauses) + ")")

        sql_full = sql
        if where:
            sql_full += " WHERE " + " AND ".join(where)
        sql_full += f" ORDER BY {order}"
        rows = q(conn, sql_full, params)
        for r in rows:
            decorate(resource, r)
        return {"rows": rows, "count": len(rows), "resource": resource}, 200

    def do_POST(self):
        _ensure_ready()
        parsed = urllib.parse.urlparse(self.path)
        path = self._request_path()
        if path == "/login":
            site_password = self._site_password()
            if not site_password:
                self._redirect("/")
                return
            length = int(self.headers.get("Content-Length") or 0)
            raw = self.rfile.read(length).decode("utf-8", "replace") if length else ""
            form = urllib.parse.parse_qs(raw)
            supplied = (form.get("password") or [""])[0]
            if hmac.compare_digest(supplied, site_password):
                secure = "; Secure" if (os.environ.get("VERCEL") or self.headers.get("x-forwarded-proto") == "https") else ""
                self.send_response(302)
                self.send_header("Location", "/")
                self.send_header("Set-Cookie", "pm_auth=" + self._auth_token() +
                                 "; Path=/; Max-Age=2592000; HttpOnly; SameSite=Lax" + secure)
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            self._send(401, self._login_page("That password is not right. Try again."), "text/html; charset=utf-8")
            return
        if not self._gate(path):
            return
        parts = [p for p in path.strip("/").split("/") if p]
        body = self._json_body()
        conn = db.connect()
        try:
            if len(parts) >= 2 and parts[0] == "api":
                res, status = self._api_post(conn, parts, body)
                self._send(status, res)
            else:
                self._send(404, {"error": "not found"})
        except ValueError as exc:
            self._send(400, {"error": str(exc)})
        except Exception as exc:
            traceback.print_exc()
            self._send(500, {"error": str(exc)})
        finally:
            conn.close()

    def _api_post(self, conn, parts, body):
        if parts[1:] == ["reset"]:
            return reset_demo(conn), 200
        if len(parts) < 2:
            return {"error": "not found"}, 404
        name = parts[1]
        if name == "ledger" and len(parts) == 2:
            return record_payment(conn, body), 200
        if name == "maintenance" and len(parts) == 2:
            return create_repair(conn, body), 200
        if name == "crm_activities" and len(parts) == 2:
            conn.execute("INSERT INTO crm_activities (contact_id,deal_id,type,note,at,by) VALUES (?,?,?,?,?,?)",
                         (body.get("contact_id"), body.get("deal_id"), body.get("type") or "Note",
                          body.get("note") or "", iso(TODAY), "Sofia Marchetti"))
            conn.commit()
            return {"ok": True}, 200
        if len(parts) >= 4:
            rid = parts[2]
            action = parts[3]
            return self._action(conn, name, rid, action, body), 200
        return {"error": "not found"}, 404

    def _action(self, conn, resource, rid, action, body):
        if resource == "bills" and action == "decision":
            decision = body.get("decision")
            if decision not in ("approve", "reject"):
                raise ValueError("Unknown decision")
            status = "approved" if decision == "approve" else "rejected"
            conn.execute("UPDATE bills SET status=:s, approved_by='Sofia Marchetti', approved_at=:d WHERE id=:id",
                         {"s": status, "d": iso(TODAY), "id": rid})
            b = q1(conn, "SELECT * FROM bills WHERE id=:id", {"id": rid})
            audit(conn, "Bill " + status, "bills", int(rid), f"{b['supplier']} A${b['amount']:.2f} {status}")
            conn.commit()
            return {"ok": True, "status": status}
        if resource == "maintenance" and action == "status":
            status = body.get("status")
            if status not in ("reported", "quoted", "approved", "scheduled", "in_progress", "completed"):
                raise ValueError("Unknown status")
            completed = iso(TODAY) if status == "completed" else None
            conn.execute("UPDATE maintenance SET status=:s, completed_at=COALESCE(:c, completed_at) WHERE id=:id",
                         {"s": status, "c": completed, "id": rid})
            audit(conn, "Updated job", "maintenance", int(rid), f"Status set to {status}")
            conn.commit()
            return {"ok": True, "status": status}
        if resource == "inspections" and action == "complete":
            return complete_inspection(conn, int(rid), body)
        if resource == "compliance" and action == "renew":
            return renew_compliance(conn, int(rid), body)
        if resource == "keys" and action in ("issue", "return"):
            if action == "issue":
                conn.execute("UPDATE keys SET status='issued', holder=:h, issued_to=:h, issued_at=:d, returned_at=NULL WHERE id=:id",
                             {"h": body.get("holder") or "Contractor", "d": iso(TODAY), "id": rid})
            else:
                conn.execute("UPDATE keys SET status='in_office', holder='Office', returned_at=:d WHERE id=:id",
                             {"d": iso(TODAY), "id": rid})
            audit(conn, "Key " + action, "keys", int(rid), f"Key {action}d")
            conn.commit()
            return {"ok": True, "status": "issued" if action == "issue" else "in_office"}
        if resource == "applications" and action == "decision":
            status = body.get("status")
            if status not in ("new", "screening", "approved", "declined"):
                raise ValueError("Unknown status")
            conn.execute("UPDATE applications SET status=:s WHERE id=:id", {"s": status, "id": rid})
            a = q1(conn, "SELECT * FROM applications WHERE id=:id", {"id": rid})
            audit(conn, "Application " + status, "applications", int(rid), f"{a['applicant']} marked {status}")
            conn.commit()
            return {"ok": True, "status": status}
        if resource == "bank_txns" and action == "match":
            return match_txn(conn, int(rid), body)
        if resource == "bank_txns" and action == "unmatch":
            conn.execute("UPDATE bank_txns SET status='unmatched', match_type=NULL, match_id=NULL WHERE id=:id", {"id": rid})
            conn.commit()
            return {"ok": True}
        if resource == "automations" and action == "toggle":
            conn.execute("UPDATE automations SET active = CASE active WHEN 1 THEN 0 ELSE 1 END WHERE id=:id", {"id": rid})
            conn.commit()
            return {"ok": True}
        if resource == "workflows" and action == "toggle":
            conn.execute("UPDATE workflows SET active = CASE active WHEN 1 THEN 0 ELSE 1 END WHERE id=:id", {"id": rid})
            conn.commit()
            return {"ok": True}
        if resource == "tasks" and action == "toggle":
            conn.execute("UPDATE tasks SET status = CASE status WHEN 'open' THEN 'done' ELSE 'open' END WHERE id=:id", {"id": rid})
            conn.commit()
            return {"ok": True}
        if resource == "crm_deals" and action == "stage":
            stage = body.get("stage")
            if stage not in seed.CRM_STAGES:
                raise ValueError("Unknown stage")
            prob = {"New lead": 15, "Qualified": 35, "Appraisal": 30, "Listed": 55, "Under offer": 85, "Settled": 100}[stage]
            conn.execute("UPDATE crm_deals SET stage=:s, probability=:p WHERE id=:id", {"s": stage, "p": prob, "id": rid})
            conn.commit()
            return {"ok": True, "stage": stage}
        if resource == "statements" and action == "issue":
            return issue_statement(conn, int(rid))
        if resource == "owner_payments" and action == "pay":
            return pay_owner(conn, int(rid))
        if resource == "rent_reviews" and action == "complete":
            conn.execute("UPDATE rent_reviews SET status='Complete', completed_date=:d WHERE id=:id", {"d": iso(TODAY), "id": rid})
            conn.commit()
            return {"ok": True}
        raise ValueError("Unknown action")

    def do_PATCH(self):
        _ensure_ready()
        path = self._request_path()
        if not self._gate(path):
            return
        parts = [p for p in path.strip("/").split("/") if p]
        body = self._json_body()
        if len(parts) < 3 or parts[0] != "api":
            self._send(404, {"error": "not found"})
            return
        resource, rid = parts[1], parts[2]
        if resource not in PATCHABLE:
            self._send(404, {"error": "unknown resource"})
            return
        allowed = PATCHABLE[resource]
        sets, params = [], {"id": rid}
        for key, value in body.items():
            if key in allowed:
                sets.append(f"{key} = :{key}")
                params[key] = value
        if not sets:
            self._send(400, {"error": "no permitted fields"})
            return
        conn = db.connect()
        try:
            conn.execute(f"UPDATE {resource} SET " + ", ".join(sets) + " WHERE id = :id", params)
            conn.commit()
            row = q1(conn, f"SELECT * FROM {resource} WHERE id=:id", {"id": rid})
            audit(conn, "Updated " + resource, resource, int(rid), ", ".join(k for k in body if k in allowed))
            conn.commit()
            self._send(200, {"ok": True, "row": row})
        except Exception as exc:
            traceback.print_exc()
            self._send(500, {"error": str(exc)})
        finally:
            conn.close()


def create_repair(conn, body):
    property_id = int(body.get("property_id"))
    tenancy = q1(conn, "SELECT id FROM tenancies WHERE property_id=:p AND status IN ('active','ending') LIMIT 1",
                 {"p": property_id})
    title = (body.get("title") or "").strip() or "Maintenance request"
    conn.execute("""INSERT INTO maintenance (property_id,tenancy_id,title,category,priority,status,reported_at,description)
                    VALUES (?,?,?,?,?,?,?,?)""",
                 (property_id, tenancy["id"] if tenancy else None, title,
                  body.get("category") or "General", body.get("priority") or "Medium", "reported",
                  iso(TODAY), body.get("description") or ""))
    audit(conn, "Repair reported", "maintenance", None, title)
    conn.commit()
    return {"ok": True}


def ensure_map_columns(conn):
    """Add coordinates to an existing demo database and backfill them from suburb centroids."""
    for table, offset in (("properties", 0), ("crm_listings", 100)):
        cols = {r["name"] for r in conn.execute(f"PRAGMA table_info({table})").fetchall()}
        if "lat" not in cols:
            conn.execute(f"ALTER TABLE {table} ADD COLUMN lat REAL")
            conn.execute(f"ALTER TABLE {table} ADD COLUMN lng REAL")
            for r in conn.execute(f"SELECT id, suburb FROM {table}").fetchall():
                lat, lng = seed.coords_for(r["suburb"], r["id"] + offset)
                conn.execute(f"UPDATE {table} SET lat=?, lng=? WHERE id=?", (lat, lng, r["id"]))
    conn.commit()


def api_map(conn):
    props = q(conn, RESOURCES["properties"]["sql"] + " ORDER BY p.suburb, p.address",
              {"today": iso(TODAY)})
    for r in props:
        decorate("properties", r)
    listings = q(conn, RESOURCES["crm_listings"]["sql"] +
                 " WHERE l.type = 'Sale' ORDER BY l.status, l.days_on_market DESC")
    markers = []
    for r in props:
        markers.append({
            "kind": "management", "id": r["id"], "title": r["address"], "suburb": r["suburb"],
            "lat": r["lat"], "lng": r["lng"], "status": r["status"],
            "type": r["type"], "beds": r["beds"], "baths": r["baths"],
            "rent": r.get("current_rent") or r.get("rent_weekly") or 0,
            "tenant": r.get("tenant_name"), "owner": r.get("owner_name"),
            "href": "#/properties/" + str(r["id"]),
        })
    for r in listings:
        markers.append({
            "kind": "sales", "id": r["id"], "title": r["address"], "suburb": r["suburb"],
            "lat": r["lat"], "lng": r["lng"], "status": r["status"],
            "type": r["type"], "price": r["price"], "agent": r.get("agent_name"),
            "days": r["days_on_market"], "href": "#/crm-listings",
        })
    return {"markers": markers, "counts": {"management": len(props), "sales": len(listings)},
            "center": {"lat": -33.8688, "lng": 151.2093}}


def ensure_seed():
    fresh = not db.db_exists()
    conn = db.init_db()
    count = conn.execute("SELECT COUNT(*) FROM properties").fetchone()[0] if not fresh else 0
    if fresh or count == 0:
        seed.seed(conn)
    ensure_map_columns(conn)
    conn.close()


# --------------------------------------------------------------------------
# Vercel / WSGI entry point
# --------------------------------------------------------------------------

class _NonClosingBuffer(io.BytesIO):
    def close(self):
        self.flush()


class _FakeConnection:
    def __init__(self, request_bytes, response_buffer):
        self._request = io.BytesIO(request_bytes)
        self._response = response_buffer

    def makefile(self, mode, *args, **kwargs):
        return self._request if "r" in mode else self._response

    def sendall(self, data):
        self._response.write(data)

    def settimeout(self, value):
        pass

    def setsockopt(self, *args):
        pass

    def shutdown(self, how):
        pass

    def close(self):
        pass


_ready_lock = threading.Lock()
_ready = False


def _ensure_ready():
    global _ready
    if _ready:
        return
    with _ready_lock:
        if not _ready:
            ensure_seed()
            _ready = True


def app(environ, start_response):
    """WSGI application used by Vercel. The local server still uses main()."""
    _ensure_ready()
    method = (environ.get("REQUEST_METHOD") or "GET").upper()
    path = environ.get("PATH_INFO") or "/"
    query = environ.get("QUERY_STRING") or ""
    target = path + ("?" + query if query else "")

    try:
        length = int(environ.get("CONTENT_LENGTH") or 0)
    except (TypeError, ValueError):
        length = 0
    body = b""
    if length > 0:
        stream = environ.get("wsgi.input")
        if stream is not None:
            body = stream.read(length) or b""

    lines = ["%s %s HTTP/1.1" % (method, target), "Host: %s" % (environ.get("HTTP_HOST") or "localhost")]
    for key, value in environ.items():
        if key.startswith("HTTP_") and key != "HTTP_HOST":
            lines.append("%s: %s" % (key[5:].replace("_", "-"), value))
        elif key in ("CONTENT_TYPE", "CONTENT_LENGTH") and value:
            lines.append("%s: %s" % (key.replace("_", "-"), value))
    request_bytes = ("\r\n".join(lines) + "\r\n\r\n").encode("latin-1") + body

    response_buffer = _NonClosingBuffer()
    conn = _FakeConnection(request_bytes, response_buffer)
    try:
        Handler(conn, ("127.0.0.1", 0), None)
    except Exception:
        traceback.print_exc()
        start_response("500 Internal Server Error", [("Content-Type", "application/json")])
        return [json.dumps({"error": "internal error"}).encode("utf-8")]

    raw = response_buffer.getvalue()
    head, _, response_body = raw.partition(b"\r\n\r\n")
    head_lines = head.split(b"\r\n")
    status_line = head_lines[0].decode("latin-1") if head_lines else "HTTP/1.0 200 OK"
    parts = status_line.split(" ", 2)
    status = (parts[1] + " " + parts[2]) if len(parts) >= 3 else "200 OK"
    headers = []
    for line in head_lines[1:]:
        if not line:
            continue
        key_bytes, sep, value_bytes = line.partition(b":")
        if not sep:
            continue
        key = key_bytes.decode("latin-1").strip()
        value = value_bytes.decode("latin-1").strip()
        if key.lower() in ("server", "date", "connection"):
            continue
        headers.append((key, value))
    start_response(status, headers)
    return [response_body]


def main():
    parser = argparse.ArgumentParser(description="PropertyMate local server")
    parser.add_argument("--port", type=int, default=int(os.environ.get("PROPERTYMATE_PORT", "4300")))
    parser.add_argument("--host", default="127.0.0.1")
    args = parser.parse_args()
    ensure_seed()
    server = ThreadingHTTPServer((args.host, args.port), Handler)
    print(f"PropertyMate running at http://{args.host}:{args.port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
