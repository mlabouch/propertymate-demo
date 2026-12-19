"""PropertyMate - deterministic demo rent roll for an Australian agency.

Everything is generated relative to the day the database is first seeded, so the
app always looks live: inspections fall due, certificates expire and arrears age.
"""

import random
from datetime import date, datetime, timedelta

TODAY = date.today()
RNG = random.Random(20261125)


def iso(d):
    return d.strftime("%Y-%m-%d") if d else None


def add_months(d, months):
    y = d.year + (d.month - 1 + months) // 12
    m = (d.month - 1 + months) % 12 + 1
    day = min(d.day, [31, 29 if y % 4 == 0 and (y % 100 != 0 or y % 400 == 0) else 28,
                      31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1])
    return date(y, m, day)


def money(x):
    return round(float(x) + 1e-9, 2)


AGENCY = dict(
    name="Harbourline Property Co",
    legal_name="Harbourline Property Co Pty Ltd",
    abn="42 618 907 331",
    licence="100 24 815",
    address="Level 2, 118 Military Road",
    suburb="Neutral Bay",
    state="NSW",
    postcode="2089",
    phone="(02) 8014 6620",
    email="hello@harbourline.com.au",
    website="harbourline.com.au",
    plan="Core",
    price_per_property=1.40,
    gst=1,
    trust_bsb="062-000",
    trust_account="1092 8841",
    since=iso(add_months(TODAY, -74)),
)

USERS = [
    ("Sofia Marchetti", "sofia@harbourline.com.au", "Principal / Licensee", "0412 887 034", "SM", "100 24 815"),
    ("Daniel Okafor", "daniel@harbourline.com.au", "Senior Property Manager", "0431 552 916", "DO", "200 77 410"),
    ("Hannah Yeo", "hannah@harbourline.com.au", "Property Manager", "0422 310 584", "HY", "200 81 226"),
    ("Liam Petrov", "liam@harbourline.com.au", "Property Manager", "0408 664 201", "LP", "200 84 019"),
    ("Grace Tanaka", "grace@harbourline.com.au", "Trust Accountant", "0410 223 776", "GT", None),
    ("Marcus Bell", "marcus@harbourline.com.au", "Sales Agent", "0455 118 240", "MB", "200 66 318"),
]

OWNERS = [
    dict(name="Margaret & David Whitfield", entity="Whitfield Family Trust", email="m.whitfield@outlook.com",
         phone="0417 220 883", abn="88 442 019 226", address="14 Bower Street", suburb="Manly", postcode="2095",
         bank_name="Commonwealth Bank", bsb="062-124", account="1023 4471", portal_code="OW-1042",
         since=iso(add_months(TODAY, -68)), notes="Prefers email. Approves works up to A$600 without a call."),
    dict(name="Priya Raman", entity="Raman Investments Pty Ltd", email="priya@ramaninvest.com.au",
         phone="0421 667 902", abn="31 609 771 884", address="5/62 Balgowlah Road", suburb="Balgowlah",
         postcode="2093", bank_name="Westpac", bsb="032-002", account="884 220 116", portal_code="OW-1043",
         since=iso(add_months(TODAY, -41)), notes="Two properties, both strata. Wants statements on the 3rd."),
    dict(name="Derek Nguyen", entity="Coastal Living Investments Pty Ltd", email="derek@coastalliving.au",
         phone="0409 118 552", abn="55 128 664 902", address="9 Edgecliffe Esplanade", suburb="Seaforth",
         postcode="2092", bank_name="NAB", bsb="082-057", account="66 120 884", portal_code="OW-1044",
         since=iso(add_months(TODAY, -55)), notes="Portfolio of four. Reviewing rent on the Fairlight unit."),
    dict(name="Elena Kovacs", entity="E. Kovacs", email="elena.kovacs@gmail.com", phone="0433 802 117",
         abn="12 884 003 771", address="18/45 Merlin Street", suburb="Neutral Bay", postcode="2089",
         bank_name="ANZ", bsb="012-288", account="412 889 003", portal_code="OW-1045",
         since=iso(add_months(TODAY, -33)), notes="Overseas until March; call before any works over A$400."),
    dict(name="The Sorensen Super Fund", entity="Sorensen Super Fund Pty Ltd", email="trustee@sorensensf.com.au",
         phone="02 9953 4410", abn="74 220 118 665", address="PO Box 441", suburb="Mosman", postcode="2088",
         bank_name="Macquarie", bsb="182-512", account="220 118 664", portal_code="OW-1046",
         since=iso(add_months(TODAY, -80)), notes="SMSF. Requires written approval and insurance certificates."),
    dict(name="Tomas Alvarez", entity="Harbourside Holdings", email="tomas@harboursideholdings.com",
         phone="0412 908 337", abn="29 771 004 118", address="31/2 Brady Street", suburb="Mosman",
         postcode="2088", bank_name="CBA", bsb="062-000", account="1188 902 44", portal_code="OW-1047",
         since=iso(add_months(TODAY, -26)), notes="New owner. First statement due this month."),
    dict(name="Jennifer & Michael O'Connell", entity="O'Connell Property Trust", email="j.oconnell@bigpond.com",
         phone="0408 774 219", abn="63 118 902 447", address="88 Norton Street", suburb="Leichhardt",
         postcode="2040", bank_name="St George", bsb="112-879", account="447 118 902", portal_code="OW-1048",
         since=iso(add_months(TODAY, -62)), notes="Long-term owners since 2016. One house, one townhouse."),
    dict(name="Ashfield Property Group", entity="Ashfield Property Group Pty Ltd", email="accounts@ashfieldpg.com.au",
         phone="02 9798 3321", abn="91 442 889 003", address="101 Liverpool Road", suburb="Ashfield",
         postcode="2131", bank_name="Bendigo Bank", bsb="633-000", account="889 003 442", portal_code="OW-1049",
         since=iso(add_months(TODAY, -19)), notes="Three units. Pays by EFT, always on time."),
    dict(name="Ruth Abara", entity="R. Abara", email="ruth.abara@icloud.com", phone="0431 220 447",
         abn="38 902 118 774", address="3/44 Clovelly Road", suburb="Clovelly", postcode="2031",
         bank_name="ING", bsb="923-100", account="774 220 118", portal_code="OW-1050",
         since=iso(add_months(TODAY, -47)), notes="Self-managed the unit before us. Wants quarterly reviews."),
]

# address, suburb, postcode, owner, type, beds, baths, cars, land, rent, status, hue, headline, features
PROPERTIES = [
    ("12/34 The Corso", "Manly", "2095", 0, "apartment", 2, 1, 1, 0, 780, "leased", 208,
     "Sunlit two-bedroom metres from the beach", "balcony, air conditioning, dishwasher, built-in robes"),
    ("8 Bower Street", "Manly", "2095", 0, "house", 4, 2, 2, 512, 1450, "leased", 196,
     "Freestanding family home with a level lawn", "pool, garden, gas cooking, double garage, study"),
    ("45 Birkley Road", "Manly", "2095", 2, "townhouse", 3, 2, 1, 214, 1120, "leased", 184,
     "Three-level townhouse with harbour glimpses", "balcony, air conditioning, garage, storage"),
    ("3/11 Fairlight Street", "Fairlight", "2094", 2, "apartment", 2, 1, 1, 0, 820, "leased", 172,
     "North-facing apartment with a generous balcony", "balcony, lift access, dishwasher, intercom"),
    ("22 Arthur Street", "Fairlight", "2094", 2, "house", 3, 2, 1, 316, 1180, "leased", 160,
     "Renovated cottage a street from the harbour", "garden, courtyard, gas cooking, air conditioning"),
    ("17 Wanganella Street", "Balgowlah", "2093", 1, "house", 4, 2, 2, 486, 1320, "leased", 148,
     "Family home zoned for Balgowlah Heights", "pool, garden, study, double garage, solar"),
    ("5/62 Balgowlah Road", "Balgowlah", "2093", 1, "apartment", 2, 1, 1, 0, 690, "leased", 136,
     "Quiet rear apartment with a leafy outlook", "balcony, dishdrawer, lift access, storage cage"),
    ("9 Edgecliffe Esplanade", "Seaforth", "2092", 2, "house", 5, 3, 2, 640, 1680, "leased", 220,
     "Architect-designed home with district views", "pool, garden, study, double garage, ducted air"),
    ("7 Vista Street", "Mosman", "2088", 4, "house", 4, 3, 2, 508, 1750, "leased", 232,
     "Classic Mosman home on a quiet street", "pool, garden, fireplace, double garage, study"),
    ("31/2 Brady Street", "Mosman", "2088", 5, "apartment", 3, 2, 2, 0, 1250, "leased", 244,
     "House-sized apartment with two balconies", "balcony, lift access, air conditioning, storage, pool"),
    ("18/45 Merlin Street", "Neutral Bay", "2089", 3, "apartment", 2, 2, 1, 0, 880, "leased", 256,
     "Corner apartment with a north-east aspect", "balcony, lift access, dishwasher, air conditioning"),
    ("6 Undercliff Street", "Neutral Bay", "2089", 4, "house", 3, 2, 1, 348, 1290, "leased", 268,
     "Harbour-view home with a mature garden", "garden, balcony, fireplace, garage, study"),
    ("12/120 Cabramatta Road", "Cremorne", "2090", 5, "apartment", 2, 1, 1, 0, 760, "vacant", 280,
     "Light-filled apartment close to the village", "balcony, lift access, dishwasher, intercom"),
    ("42 Darling Street", "Balmain", "2041", 6, "house", 3, 2, 1, 247, 1150, "leased", 292,
     "Restored terrace with a rear courtyard", "courtyard, gas cooking, fireplace, study"),
    ("9/3 Trouton Street", "Balmain", "2041", 6, "apartment", 2, 1, 1, 0, 720, "leased", 304,
     "Top-floor apartment in a small block", "balcony, air conditioning, storage, intercom"),
    ("77 Beattie Street", "Balmain", "2041", 6, "townhouse", 3, 2, 1, 186, 1060, "leased", 316,
     "Warehouse conversion with double-height ceilings", "courtyard, parking, storage, air conditioning"),
    ("15 Merton Street", "Rozelle", "2039", 7, "house", 3, 1, 1, 264, 980, "leased", 328,
     "Cottage with a deep rear garden", "garden, shed, gas cooking, pet friendly"),
    ("88 Norton Street", "Leichhardt", "2040", 7, "house", 4, 2, 2, 392, 1280, "leased", 340,
     "Grand Italianate home with original details", "garden, fireplace, study, double garage, cellar"),
    ("4/21 Marion Street", "Leichhardt", "2040", 7, "apartment", 1, 1, 1, 0, 560, "leased", 352,
     "Neat one-bedroom above the village", "balcony, air conditioning, intercom"),
    ("23 Johnston Street", "Annandale", "2038", 6, "house", 3, 1, 1, 258, 1020, "leased", 4,
     "Victorian terrace with a north-facing yard", "courtyard, fireplace, gas cooking, pet friendly"),
    ("156 King Street", "Newtown", "2042", 8, "apartment", 2, 1, 1, 0, 700, "leased", 16,
     "Contemporary apartment on the village edge", "balcony, lift access, dishwasher, air conditioning"),
    ("7/44 Enmore Road", "Newtown", "2042", 8, "apartment", 2, 2, 1, 0, 760, "leased", 28,
     "Two-bathroom apartment with a study nook", "balcony, lift access, dishwasher, storage"),
    ("19 Illawarra Road", "Marrickville", "2204", 3, "house", 3, 2, 2, 334, 990, "leased", 40,
     "Renovated workers' cottage with a studio", "garden, studio, parking, solar, pet friendly"),
    ("62/1 Livingstone Road", "Marrickville", "2204", 3, "apartment", 1, 1, 1, 0, 520, "leased", 52,
     "Quiet one-bedroom in a well-run block", "balcony, lift access, dishwasher, intercom"),
    ("31 Wardell Road", "Dulwich Hill", "2203", 3, "townhouse", 2, 2, 1, 148, 860, "leased", 64,
     "Two-storey townhouse near the light rail", "courtyard, air conditioning, garage, storage"),
    ("12 Grosvenor Crescent", "Summer Hill", "2130", 8, "house", 4, 2, 2, 452, 1240, "leased", 76,
     "Federation home with a landscaped garden", "garden, fireplace, study, double garage"),
    ("5/101 Liverpool Road", "Ashfield", "2131", 7, "apartment", 2, 1, 1, 0, 610, "leased", 88,
     "Convenient apartment opposite the station", "balcony, lift access, dishwasher, intercom"),
    ("44 Holden Street", "Ashfield", "2131", 7, "house", 3, 2, 1, 306, 1010, "vacant", 100,
     "Solid brick home with a granny flat potential", "garden, shed, gas cooking, parking"),
    ("18 Ramsay Street", "Haberfield", "2045", 7, "house", 3, 2, 2, 372, 1080, "leased", 112,
     "Haberfield heritage home with a pool", "pool, garden, fireplace, double garage"),
    ("9/22 Belmore Road", "Randwick", "2031", 8, "apartment", 2, 1, 1, 0, 780, "leased", 124,
     "Apartment opposite the hospital precinct", "balcony, lift access, dishwasher, air conditioning"),
    ("63 Avoca Street", "Randwick", "2031", 8, "house", 4, 2, 2, 410, 1390, "leased", 136,
     "Family home with a level yard and parking", "garden, study, parking, gas cooking"),
    ("7/180 Coogee Bay Road", "Coogee", "2034", 3, "apartment", 2, 1, 1, 0, 870, "leased", 148,
     "Beachside apartment with ocean breezes", "balcony, lift access, dishwasher, intercom"),
    ("25 Carr Street", "Coogee", "2034", 3, "apartment", 3, 2, 2, 0, 1180, "vacant", 160,
     "Three-bedroom apartment one street from the sand", "balcony, lift access, air conditioning, storage"),
    ("3/44 Clovelly Road", "Clovelly", "2031", 8, "apartment", 2, 1, 1, 0, 750, "leased", 172,
     "Top-floor apartment with a shared garden", "balcony, garden, storage, intercom"),
    ("11/90 Bondi Road", "Bondi", "2026", 2, "apartment", 2, 1, 1, 0, 830, "leased", 184,
     "Renovated apartment minutes from the beach", "balcony, air conditioning, dishwasher, intercom"),
    ("28 Macpherson Street", "Waverley", "2024", 1, "house", 3, 2, 1, 322, 1150, "leased", 196,
     "Terraced home with a sunny courtyard", "courtyard, gas cooking, fireplace, storage"),
    ("5/150 Anzac Parade", "Kensington", "2033", 4, "apartment", 2, 1, 1, 0, 680, "leased", 208,
     "University-side apartment with a study", "balcony, lift access, study, intercom"),
    ("14/9 Barker Street", "Kingsford", "2032", 5, "apartment", 2, 2, 1, 0, 720, "leased", 220,
     "Light two-bedroom with two bathrooms", "balcony, air conditioning, dishwasher, storage"),
]

TENANT_NAMES = [
    ("Chloe", "Bennett"), ("Ravi", "Menon"), ("Isabelle", "Fournier"), ("Jack", "Harrington"),
    ("Mei", "Chen"), ("Oliver", "Baxter"), ("Aisha", "Rahman"), ("Thomas", "Vukovic"),
    ("Georgia", "Papadopoulos"), ("Samuel", "Oduya"), ("Freya", "Lindqvist"), ("Noah", "Kim"),
    ("Amelia", "Rossi"), ("Hugo", "van der Berg"), ("Zoe", "Mitchell"), ("Arjun", "Sharma"),
    ("Charlotte", "Nguyen"), ("Lachlan", "Fraser"), ("Nadia", "Haddad"), ("Ethan", "Whitmore"),
    ("Sienna", "Costa"), ("Benjamin", "Adeyemi"), ("Matilda", "Clarke"), ("Daniel", "Park"),
    ("Ruby", "Donnelly"), ("Marcus", "Silva"), ("Harriet", "Wells"), ("Yusuf", "Demir"),
    ("Emma", "Kowalski"), ("Nathan", "Bui"), ("Sophie", "Andersen"), ("Will", "Tranter"),
    ("Anika", "Patel"), ("Gus", "Fitzgerald"), ("Leila", "Nasser"), ("Oscar", "Hughes"),
    ("Tessa", "Ngata"), ("Finn", "O'Reilly"),
]

TRADES = [
    ("Northshore Plumbing", "Plumbing", "jobs@northshoreplumbing.com.au", "02 9949 2210", "31 220 118 664", 4.8, 64, 118, 128),
    ("BrightSpark Electrical", "Electrical", "service@brightsparkelectric.com.au", "02 9907 4412", "55 884 003 221", 4.6, 118, 96, 115),
    ("Ace Locksmiths", "Locksmith", "help@acelocksmiths.com.au", "0412 553 908", "44 118 902 776", 4.9, 42, 205, 145),
    ("Coastal Carpentry", "Carpentry", "coastal.carpentry@outlook.com", "0431 220 884", "62 990 118 443", 4.5, 37, 64, 110),
    ("GreenTouch Gardens", "Gardening", "hello@greentouchgardens.au", "0408 771 220", "18 442 660 118", 4.7, 91, 74, 85),
    ("QuickFix Appliances", "Appliance repair", "bookings@quickfixappliances.com.au", "02 9932 8817", "77 118 220 663", 4.2, 53, 140, 120),
    ("Sydney Smoke Alarms", "Compliance", "certificates@sydneysmokealarms.com.au", "1300 884 220", "29 660 118 902", 4.8, 204, 128, 95),
    ("Harbour Roofing", "Roofing", "quotes@harbourroofing.com.au", "0418 220 663", "83 118 902 220", 4.4, 28, 52, 165),
    ("PureAir Pest Control", "Pest control", "service@pureairpest.com.au", "02 9953 1188", "46 220 884 118", 4.6, 66, 210, 130),
    ("AllSet Painting", "Painting", "allsetpainting@bigpond.com", "0409 118 663", "67 884 220 118", 4.3, 31, 88, 95),
]

OBLIGATIONS = [
    ("Smoke alarms", "Life safety", 12),
    ("Electrical safety switch (RCD)", "Life safety", 24),
    ("Gas safety check", "Life safety", 24),
    ("Pool barrier compliance", "Life safety", 48),
    ("Water efficiency certificates", "Utility", 60),
    ("Building insurance", "Insurance", 12),
    ("Strata fire safety statement", "Life safety", 12),
    ("Window safety devices", "Life safety", 24),
    ("Asbestos register", "Hazard", 60),
]

AUTOMATIONS = [
    ("Rent review radar", "Creates a review task 60 days before every review date and drafts the notice.", "Rent review date - 60 days", "Create task + email owner", "Rent", 1, 212, None),
    ("Arrears escalation", "Day 7 SMS, day 14 call task, day 21 formal breach draft.", "Ledger in arrears for 7 days", "SMS tenant + create task", "Money", 1, 486, None),
    ("Compliance expiry radar", "Flags certificates 30 days before expiry and orders the renewal.", "Compliance due date - 30 days", "Create task + email owner", "Compliance", 1, 164, None),
    ("Bill approval request", "Sends each new supplier invoice to the owner for approval before payment.", "Bill received", "Email owner", "Money", 1, 538, None),
    ("Routine inspection scheduler", "Books the next routine inspection six months after the last one.", "Inspection completed", "Create inspection + notify tenant", "Inspections", 1, 128, None),
    ("Lease expiry notice", "Notifies tenant and owner 90 days before a fixed term ends.", "Lease end date - 90 days", "Email tenant + owner", "Tenancy", 1, 74, None),
    ("Owner statement delivery", "Issues and emails monthly statements on the third business day.", "Monthly, day 3", "Issue statements + email owners", "Money", 1, 96, None),
    ("Key return reminder", "Chases unreturned keys when a tenancy ends.", "Tenancy status = ended", "Email tenant + task", "Operations", 0, 31, None),
    ("Application acknowledgement", "Replies to every application within ten minutes with next steps.", "Application received", "Email applicant", "Leasing", 1, 342, None),
    ("Trust reconciliation alert", "Raises an alert when a bank transaction is unmatched for two days.", "Daily at 7am", "Alert trust accountant", "Money", 1, 88, None),
]

WORKFLOWS = [
    ("Tenancy onboarding", "From signed application to first rent collection, with every compliance check in order.", "Application approved", ["Verify identity and income", "Prepare lease and bond lodgement", "Ingoing inspection", "Key issue", "Ledger opened", "Welcome call"], 1, 38),
    ("Vacating and bond", "A clean end-to-end exit that protects the bond and the owner's ledger.", "Tenant notice received", ["Acknowledge notice", "Book outgoing inspection", "Final ledger review", "Bond claim", "Key return", "Re-list property"], 1, 22),
    ("Rent review", "Under-market detection, owner approval, notice, and the ledger change.", "Review due within 60 days", ["Compare to suburb median", "Owner approval", "Draft notice", "Serve notice", "Update ledger"], 1, 84),
    ("Maintenance approval", "From tenant report to approved trade, capped by the owner's authority.", "Repair reported", ["Triage and priority", "Owner approval if over cap", "Issue trade work order", "Schedule access", "Invoice and close"], 1, 156),
    ("Insurance claim", "Tracks a claim from incident to reinstatement without losing the file.", "Incident recorded", ["Record incident", "Notify owner and insurer", "Assessor booked", "Works approved", "Claim settled"], 0, 6),
    ("Owner onboarding", "Migration of a rent roll with a signed authority and a reconciled opening ledger.", "Management authority signed", ["Collect authority and ID", "Migrate properties and ledger", "Compliance audit", "Opening reconciliation", "Owner portal invite"], 1, 11),
]

INSPECTION_TYPES = ["Ingoing", "Routine", "Outgoing", "Entry notice", "Open home", "Insurance / valuation"]

# Approximate suburb centroids used to place properties on the map.
SUBURB_COORDS = {
    "Manly": (-33.7969, 151.2844), "Fairlight": (-33.7994, 151.2735),
    "Balgowlah": (-33.7944, 151.2607), "Seaforth": (-33.7986, 151.2466),
    "Mosman": (-33.8290, 151.2440), "Neutral Bay": (-33.8318, 151.2215),
    "Cremorne": (-33.8266, 151.2250), "Balmain": (-33.8550, 151.1810),
    "Rozelle": (-33.8644, 151.1733), "Leichhardt": (-33.8830, 151.1560),
    "Annandale": (-33.8790, 151.1715), "Newtown": (-33.8967, 151.1785),
    "Marrickville": (-33.9110, 151.1550), "Dulwich Hill": (-33.9146, 151.1420),
    "Summer Hill": (-33.8927, 151.1375), "Ashfield": (-33.8883, 151.1250),
    "Haberfield": (-33.8785, 151.1450), "Randwick": (-33.9145, 151.2420),
    "Coogee": (-33.9210, 151.2560), "Clovelly": (-33.9130, 151.2630),
    "Bondi": (-33.8915, 151.2767), "Waverley": (-33.8990, 151.2530),
    "Kensington": (-33.9070, 151.2220), "Kingsford": (-33.9230, 151.2270),
}


def coords_for(suburb, key):
    """Deterministic lat/lng around a suburb centroid, so pins in a suburb do not stack."""
    lat, lng = SUBURB_COORDS.get(suburb, (-33.8688, 151.2093))
    k = int(key)
    a = ((k * 37 + 11) % 17) - 8
    b = ((k * 53 + 7) % 19) - 9
    return round(lat + a * 0.00035, 6), round(lng + b * 0.00045, 6)

CRM_STAGES = ["New lead", "Qualified", "Appraisal", "Listed", "Under offer", "Settled"]

DOC_CATEGORIES = ["Lease", "Owner statement", "Compliance certificate", "Invoice", "Inspection report", "Application", "Authority", "Insurance", "Correspondence"]


def seed(conn):
    c = conn.cursor()
    rng = RNG

    c.execute(
        "INSERT INTO agency (id,name,legal_name,abn,licence,address,suburb,state,postcode,phone,email,website,plan,price_per_property,gst,trust_bsb,trust_account,since)"
        " VALUES (1,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        tuple(AGENCY[k] for k in ["name", "legal_name", "abn", "licence", "address", "suburb", "state",
                                  "postcode", "phone", "email", "website", "plan", "price_per_property",
                                  "gst", "trust_bsb", "trust_account", "since"]),
    )

    for i, (name, email, role, phone, initials, licence) in enumerate(USERS, 1):
        c.execute("INSERT INTO users (id,name,email,role,phone,initials,licence_no,active) VALUES (?,?,?,?,?,?,?,1)",
                  (i, name, email, role, phone, initials, licence))

    for i, o in enumerate(OWNERS, 1):
        c.execute(
            "INSERT INTO owners (id,name,entity,email,phone,abn,address,suburb,state,postcode,bank_name,bsb,account,portal_code,since,notes)"
            " VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (i, o["name"], o["entity"], o["email"], o["phone"], o["abn"], o["address"], o["suburb"], "NSW",
             o["postcode"], o["bank_name"], o["bsb"], o["account"], o["portal_code"], o["since"], o["notes"]),
        )

    for i, p in enumerate(PROPERTIES, 1):
        (address, suburb, postcode, owner_id, ptype, beds, baths, cars, land, rent, status, hue,
         headline, features) = p
        manager_id = 2 + (i % 3)
        if status == "vacant":
            market_rent = rent
        else:
            roll = rng.random()
            if roll < 0.56:
                market_rent = rent
            elif roll < 0.83:
                market_rent = round(rent * rng.uniform(1.045, 1.12) / 5) * 5
            else:
                market_rent = round(rent * rng.uniform(0.93, 1.0) / 5) * 5
        lat, lng = coords_for(suburb, i)
        c.execute(
            "INSERT INTO properties (id,address,suburb,state,postcode,owner_id,type,beds,baths,cars,land_size,rent_weekly,market_rent,status,manager_id,listed_at,headline,features,image_hue,notes,lat,lng)"
            " VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (i, address, suburb, "NSW", postcode, owner_id + 1, ptype, beds, baths, cars, land, rent, market_rent, status,
             manager_id, iso(add_months(TODAY, -(rng.randint(6, 96)))), headline, features, hue, "", lat, lng),
        )

    # Tenants and tenancies for leased properties
    tenant_id = 0
    tenancy_id = 0
    tenancy_by_property = {}
    arrears_plan = {}
    patterns = ["ontime"] * 26 + ["behind1"] * 3 + ["behind2"] * 2 + ["behind4"] * 1 + ["erratic"] * 2
    pattern_idx = 0

    leased = [p for p in PROPERTIES if p[10] == "leased"]
    for pid, p in enumerate(leased, 1):
        address, suburb, postcode, owner_id, ptype, beds, baths, cars, land, rent, status, hue, headline, features = p
        # property ids in the DB follow the PROPERTIES order; recover the real id
        real_pid = PROPERTIES.index(p) + 1
        first, last = TENANT_NAMES[tenant_id % len(TENANT_NAMES)]
        tenant_id += 1
        email = f"{first.lower()}.{last.lower().replace(chr(39), '').replace(' ', '')}@email.com"
        phone = f"04{rng.randint(10, 99)} {rng.randint(100, 999)} {rng.randint(100, 999)}"
        tcode = f"TN-{2000 + tenant_id}"
        c.execute(
            "INSERT INTO tenants (id,first_name,last_name,email,phone,id_type,id_number,emergency_name,emergency_phone,portal_code,since)"
            " VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            (tenant_id, first, last, email, phone, rng.choice(["Driver licence", "Passport"]),
             f"NSW{rng.randint(1000000, 9999999)}", f"{rng.choice(['Mother', 'Father', 'Sister', 'Partner'])}",
             f"04{rng.randint(10, 99)} {rng.randint(100, 999)} {rng.randint(100, 999)}", tcode,
             iso(add_months(TODAY, -(rng.randint(4, 70))))),
        )

        tenancy_id += 1
        start = add_months(TODAY - timedelta(days=rng.randint(0, 27)), -rng.randint(3, 66))
        if rng.random() < 0.22:
            status_t = "ending"
            end = TODAY + timedelta(days=rng.randint(14, 75))
        else:
            status_t = "active"
            end = add_months(start, 12)
            while end < TODAY:
                end = add_months(end, 12)
        lease_type = rng.choice(["Fixed term", "Fixed term", "Fixed term", "Periodic"])
        end_value = iso(end)
        if lease_type == "Periodic" and status_t == "active":
            end_value = None
        review_due = add_months(start, 12)
        while review_due < TODAY - timedelta(days=30):
            review_due = add_months(review_due, 12)
        bond = money(rent * 4)
        pattern = patterns[pattern_idx % len(patterns)]
        pattern_idx += 1
        c.execute(
            "INSERT INTO tenancies (id,property_id,tenant_id,start_date,end_date,rent_weekly,pay_frequency,bond,bond_lodged,status,review_due,manager_id,lease_type,notes)"
            " VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (tenancy_id, real_pid, tenant_id, iso(start), end_value, rent, "Weekly", bond, iso(start),
             status_t, iso(review_due), 2 + (real_pid % 3), lease_type,
             rng.choice(["", "Pays by direct debit on Fridays.", "Has a small dog, approved by owner.",
                         "Prefers SMS contact.", ""])),
        )
        tenancy_by_property[real_pid] = (tenancy_id, pattern, start, rent)

        # Rent review record for tenancies whose review falls soon
        if 0 <= (review_due - TODAY).days <= 120:
            completion = add_months(start, 12)
            proposed = money(rent * rng.uniform(1.03, 1.09))
            c.execute(
                "INSERT INTO rent_reviews (tenancy_id,current_rent,proposed_rent,market_median,due_date,status,notice_date,completed_date,note)"
                " VALUES (?,?,?,?,?,?,?,?,?)",
                (tenancy_id, rent, proposed, money(rent * rng.uniform(1.0, 1.12)), iso(review_due),
                 rng.choice(["Upcoming", "Notice sent", "Upcoming"]), iso(review_due - timedelta(days=60)),
                 None, "Market median from comparable leases in the suburb over the last 90 days."),
            )

    # Ledger: 26 weeks of rent charges with a payment pattern per tenancy
    ledger_rows = []
    friday = TODAY - timedelta(days=(TODAY.weekday() - 4) % 7)
    for real_pid, (tid, pattern, start, rent) in tenancy_by_property.items():
        weeks = 26
        charges = []
        for w in range(weeks, 0, -1):
            d = friday - timedelta(days=7 * (w - 1))
            if d < start:
                continue
            charges.append(d)
        unpaid_tail = {"ontime": 0, "erratic": 0, "behind1": 1, "behind2": 2, "behind4": 4}[pattern]
        for idx, d in enumerate(charges):
            ledger_rows.append((tid, iso(d), "rent", f"Rent - week commencing {d.strftime('%d %b %Y')}",
                                rent, 0, None, f"RC-{tid:04d}-{idx:02d}", "posted", iso(d)))
            remaining = len(charges) - idx
            if remaining <= unpaid_tail:
                continue
            if pattern == "erratic" and rng.random() < 0.06:
                continue
            pay_date = d + timedelta(days=rng.choice([0, 0, 0, 1, 1, 2]))
            if pay_date > TODAY:
                pay_date = TODAY
            if pay_date < d:
                pay_date = d
            method = rng.choice(["Direct debit", "Bank transfer", "BPAY", "Direct debit", "Card"])
            ledger_rows.append((tid, iso(pay_date), "rent", f"Rent received - {d.strftime('%d %b')}",
                                0, rent, method, f"PMT-{rng.randint(100000, 999999)}", "posted", iso(pay_date)))
        # Occasional water usage charge, mostly paid
        if rng.random() < 0.45:
            wd = TODAY - timedelta(days=rng.randint(20, 120))
            amt = money(rng.uniform(48, 132))
            ledger_rows.append((tid, iso(wd), "water", "Water usage - Sydney Water", amt, 0, None,
                                f"SW-{rng.randint(1000000, 9999999)}", "posted", iso(wd)))
            if rng.random() < 0.8:
                pd = wd + timedelta(days=rng.randint(1, 12))
                if pd <= TODAY:
                    ledger_rows.append((tid, iso(pd), "water", "Water usage paid", 0, amt, "Bank transfer",
                                        f"PMT-{rng.randint(100000, 999999)}", "posted", iso(pd)))
    c.executemany(
        "INSERT INTO ledger (tenancy_id,entry_date,type,description,debit,credit,method,reference,status,created_at)"
        " VALUES (?,?,?,?,?,?,?,?,?,?)", ledger_rows)

    # Bills
    bill_specs = [
        (2, "Northshore Plumbing", "Repairs", 385.00, "pending", "Blocked kitchen drain"),
        (4, "BrightSpark Electrical", "Repairs", 242.00, "approved", "Replace failed RCD"),
        (6, "GreenTouch Gardens", "Gardening", 180.00, "approved", "Quarterly garden maintenance"),
        (8, "Harbour Roofing", "Repairs", 1480.00, "pending", "Re-bed ridge capping"),
        (10, "QuickFix Appliances", "Repairs", 165.00, "paid", "Dishwasher pump replacement"),
        (12, "Sydney Smoke Alarms", "Compliance", 198.00, "approved", "Annual smoke alarm inspection"),
        (14, "Coastal Carpentry", "Repairs", 520.00, "approved", "Repair rear deck boards"),
        (16, "Northshore Plumbing", "Repairs", 290.00, "paid", "Replace mixer tap"),
        (18, "AllSet Painting", "Repairs", 2200.00, "pending", "Repaint living areas between tenancies"),
        (20, "PureAir Pest Control", "Pest control", 210.00, "approved", "Annual pest treatment"),
        (22, "BrightSpark Electrical", "Compliance", 315.00, "approved", "Safety switch and smoke alarm certificate"),
        (24, "GreenTouch Gardens", "Gardening", 140.00, "paid", "Hedge trim and mow"),
        (26, "Ace Locksmiths", "Repairs", 185.00, "approved", "Rekey after tenant departure"),
        (28, "Harbour Roofing", "Repairs", 640.00, "pending", "Leak to garage ceiling"),
        (30, "QuickFix Appliances", "Repairs", 120.00, "paid", "Oven thermostat"),
        (32, "Northshore Plumbing", "Repairs", 460.00, "approved", "Hot water service repair"),
        (34, "Coastal Carpentry", "Repairs", 375.00, "pending", "Window frame repair"),
        (36, "Sydney Smoke Alarms", "Compliance", 198.00, "paid", "Smoke alarm replacement"),
        (1, "PureAir Pest Control", "Pest control", 195.00, "approved", "Cockroach treatment"),
        (3, "AllSet Painting", "Repairs", 890.00, "rejected", "Owner declined repaint before lease end"),
        (5, "GreenTouch Gardens", "Gardening", 160.00, "approved", "Spring clean-up"),
        (7, "BrightSpark Electrical", "Repairs", 275.00, "approved", "Install additional power point"),
        (9, "Harbour Roofing", "Repairs", 1250.00, "pending", "Gutter replacement quote"),
        (11, "Northshore Plumbing", "Repairs", 330.00, "paid", "Tap washer and shower head"),
    ]
    for i, (pid, supplier, cat, amount, status, desc) in enumerate(bill_specs, 1):
        inv = TODAY - timedelta(days=rng.randint(1, 24))
        due = inv + timedelta(days=14)
        c.execute(
            "INSERT INTO bills (property_id,owner_id,supplier,category,amount,gst,invoice_date,due_date,status,submitted_by,approved_by,approved_at,reference,description,job_id)"
            " VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (pid, PROPERTIES[pid - 1][3] + 1, supplier, cat, amount, money(amount / 11), iso(inv), iso(due), status,
             "Hannah Yeo", "Sofia Marchetti" if status in ("approved", "paid") else None,
             iso(inv + timedelta(days=1)) if status in ("approved", "paid") else None,
             f"INV-{rng.randint(10000, 99999)}", desc, None),
        )

    # Owner payments and statements: last three complete months
    this_month = TODAY.replace(day=1)
    for m in range(1, 4):
        period_end = this_month - timedelta(days=1) if m == 1 else add_months(this_month, -(m - 1)) - timedelta(days=1)
        period_start = period_end.replace(day=1)
        for o in OWNERS:
            owner_id = OWNERS.index(o) + 1
            props = [p for p in PROPERTIES if p[3] == owner_id - 1]
            weekly = sum(p[9] for p in props)
            gross = money(weekly * 4.333)
            fees = money(gross * 0.08)
            net = money(gross - fees)
            status = "paid" if m > 1 else "scheduled"
            c.execute(
                "INSERT INTO owner_payments (owner_id,period_start,period_end,gross,fees,net,status,paid_at,reference)"
                " VALUES (?,?,?,?,?,?,?,?,?)",
                (owner_id, iso(period_start), iso(period_end), gross, fees, net, status,
                 iso(period_end + timedelta(days=4)) if status == "paid" else None,
                 f"OP-{period_start.strftime('%Y%m')}-{owner_id:02d}"),
            )
            issued = period_end + timedelta(days=3)
            c.execute(
                "INSERT INTO statements (owner_id,period_start,period_end,gross,fees,net,status,issued_at,opened_at)"
                " VALUES (?,?,?,?,?,?,?,?,?)",
                (owner_id, iso(period_start), iso(period_end), gross, fees, net,
                 "opened" if m > 1 else "issued", iso(issued),
                 iso(issued + timedelta(days=1)) if m > 1 else None),
            )

    # Bank transactions: most match a rent credit, a few do not
    txns = []
    credit_rows = [r for r in ledger_rows if r[5] > 0][:40]
    for r in credit_rows:
        if rng.random() < 0.15:
            continue
        txns.append((iso(date.fromisoformat(r[1])), f"{r[6] or 'Bank transfer'} {r[3]}"[:90], r[5], "credit",
                     "ledger", None, "matched", "Trust account"))
    unmatched = [
        ("DEPOSIT 88213 NORTHSHORE PLUMBING", 385.00, "debit"),
        ("TRANSFER FROM OPERATING 0091", 12000.00, "credit"),
        ("BPAY CITY OF SYDNEY RATES", 612.40, "debit"),
        ("STRIPE PAYOUT 4481", 1240.00, "credit"),
        ("WITHDRAWAL ATM 2210", 200.00, "debit"),
        ("DEPOSIT RENTAL BOND 77120", 3280.00, "credit"),
    ]
    for i, (desc, amt, direction) in enumerate(unmatched):
        txns.append((iso(TODAY - timedelta(days=rng.randint(0, 5))), desc, amt, direction, None, None,
                     "unmatched", "Trust account"))
    c.executemany(
        "INSERT INTO bank_txns (txn_date,description,amount,direction,match_type,match_id,status,account)"
        " VALUES (?,?,?,?,?,?,?,?)", txns)

    # Trades
    for i, t in enumerate(TRADES, 1):
        c.execute(
            "INSERT INTO trades (id,name,trade,email,phone,abn,rating,jobs_count,insurance_expiry,hourly_rate,notes)"
            " VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            (i, t[0], t[1], t[2], t[3], t[4], t[5], t[6],
             iso(TODAY + timedelta(days=rng.randint(-10, 240))), t[7], ""),
        )

    # Maintenance jobs
    job_rows = [
        (2, "Blocked kitchen drain", "Plumbing", "High", "scheduled", 3, 385, "Tenant reports slow draining sink."),
        (4, "Hot water intermittent", "Plumbing", "Urgent", "in_progress", 1, 460, "Older gas unit, 12 years."),
        (8, "Ridge capping re-bed", "Roofing", "Medium", "approved", 8, 1480, "Minor leak after heavy rain."),
        (10, "Dishwasher not draining", "Appliance", "Low", "completed", 6, 165, "Pump replaced."),
        (14, "Rear deck board loose", "Carpentry", "Medium", "approved", 4, 520, "Trip hazard near stairs."),
        (18, "Repaint living areas", "Painting", "Low", "quoted", 10, 2200, "Between tenancies."),
        (20, "Annual pest treatment", "Pest control", "Low", "completed", 9, 210, "Routine."),
        (24, "Hedge trim", "Gardening", "Low", "completed", 5, 140, "Routine."),
        (26, "Rekey after departure", "Locksmith", "Medium", "completed", 3, 185, "Tenant returned keys."),
        (28, "Garage ceiling leak", "Roofing", "High", "scheduled", 8, 640, "Active leak, bucket in place."),
        (30, "Oven thermostat", "Appliance", "Medium", "completed", 6, 120, "Replaced thermostat."),
        (32, "Hot water service repair", "Plumbing", "Urgent", "approved", 1, 460, "No hot water."),
        (34, "Window frame rot", "Carpentry", "Medium", "reported", None, 0, "Tenant photo attached."),
        (36, "Smoke alarm replacement", "Compliance", "High", "completed", 7, 198, "Two units replaced."),
        (1, "Cockroach treatment", "Pest control", "Medium", "completed", 9, 195, "Kitchen and bathroom."),
        (5, "Spring garden clean-up", "Gardening", "Low", "completed", 5, 160, "Routine."),
        (7, "Additional power point", "Electrical", "Low", "approved", 2, 275, "Study."),
        (9, "Gutter replacement", "Roofing", "Medium", "quoted", 8, 1250, "Quote with owner."),
        (3, "Balcony balustrade check", "Carpentry", "High", "reported", None, 0, "Annual safety check."),
        (11, "Shower head replacement", "Plumbing", "Low", "completed", 1, 330, "Tenant request."),
    ]
    for pid, title, cat, prio, status, trade_id, cost, desc in job_rows:
        reported = TODAY - timedelta(days=rng.randint(1, 40))
        tenancy = tenancy_by_property.get(pid)
        c.execute(
            "INSERT INTO maintenance (property_id,tenancy_id,title,category,priority,status,reported_at,scheduled_for,trade_id,cost,description,approved_by,completed_at)"
            " VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (pid, tenancy[0] if tenancy else None, title, cat, prio, status, iso(reported),
             iso(reported + timedelta(days=rng.randint(1, 10))) if status in ("scheduled", "approved") else None,
             trade_id, cost, desc, "Sofia Marchetti" if status in ("approved", "completed", "in_progress") else None,
             iso(reported + timedelta(days=rng.randint(1, 12))) if status == "completed" else None),
        )

    # Inspections across all six types
    routine_done = 0
    for real_pid, (tid, pattern, start, rent) in tenancy_by_property.items():
        last = TODAY - timedelta(days=rng.randint(45, 200))
        c.execute(
            "INSERT INTO inspections (property_id,tenancy_id,type,scheduled_for,completed_at,inspector,status,score,notes,report_ref,items_found)"
            " VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            (real_pid, tid, "Routine", iso(last), iso(last), rng.choice(["Daniel Okafor", "Hannah Yeo", "Liam Petrov"]),
             "completed", rng.randint(72, 96), "Property presented well. Minor items noted.", f"INS-{2000 + real_pid}", rng.randint(0, 4)),
        )
        nxt = add_months(last, 6)
        status = "scheduled"
        if nxt < TODAY:
            status = "overdue"
        c.execute(
            "INSERT INTO inspections (property_id,tenancy_id,type,scheduled_for,completed_at,inspector,status,score,notes,report_ref,items_found)"
            " VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            (real_pid, tid, "Routine", iso(nxt), None, rng.choice(["Daniel Okafor", "Hannah Yeo", "Liam Petrov"]),
             status, None, "Six-monthly routine inspection.", f"INS-{3000 + real_pid}", 0),
        )
        routine_done += 1
        if (TODAY - start).days < 120:
            ing = start + timedelta(days=3)
            c.execute(
                "INSERT INTO inspections (property_id,tenancy_id,type,scheduled_for,completed_at,inspector,status,score,notes,report_ref,items_found)"
                " VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                (real_pid, tid, "Ingoing", iso(ing), iso(ing), "Hannah Yeo", "completed", 88,
                 "Condition report with 142 photos.", f"INS-{4000 + real_pid}", 2),
            )
        tenancy_status = c.execute("SELECT status FROM tenancies WHERE id=?", (tid,)).fetchone()[0]
        if tenancy_status == "ending":
            out = TODAY + timedelta(days=rng.randint(7, 30))
            c.execute(
                "INSERT INTO inspections (property_id,tenancy_id,type,scheduled_for,completed_at,inspector,status,score,notes,report_ref,items_found)"
                " VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                (real_pid, tid, "Outgoing", iso(out), None, "Daniel Okafor", "scheduled", None,
                 "Final inspection before bond release.", f"INS-{5000 + real_pid}", 0),
            )
        if rng.random() < 0.18:
            c.execute(
                "INSERT INTO inspections (property_id,tenancy_id,type,scheduled_for,completed_at,inspector,status,score,notes,report_ref,items_found)"
                " VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                (real_pid, tid, "Entry notice", iso(TODAY + timedelta(days=rng.randint(2, 20))), None, "Hannah Yeo",
                 "scheduled", None, "Notice to enter for a routine repair.", f"INS-{6000 + real_pid}", 0),
            )
    # Open homes for vacant properties
    vacant_ids = [i + 1 for i, p in enumerate(PROPERTIES) if p[10] == "vacant"]
    for pid in vacant_ids:
        c.execute(
            "INSERT INTO inspections (property_id,tenancy_id,type,scheduled_for,completed_at,inspector,status,score,notes,report_ref,items_found)"
            " VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            (pid, None, "Open home", iso(TODAY + timedelta(days=rng.randint(1, 14))), None, "Liam Petrov",
             "scheduled", None, "Advertised open home, 30 minutes.", f"INS-{7000 + pid}", 0),
        )
        c.execute(
            "INSERT INTO inspections (property_id,tenancy_id,type,scheduled_for,completed_at,inspector,status,score,notes,report_ref,items_found)"
            " VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            (pid, None, "Insurance / valuation", iso(TODAY - timedelta(days=rng.randint(5, 60))), None, "Sofia Marchetti",
             "completed", 90, "Routine insurance valuation.", f"INS-{8000 + pid}", 0),
        )

    # Compliance register
    for i, p in enumerate(PROPERTIES, 1):
        address, suburb, postcode, owner_id, ptype, beds, baths, cars, land, rent, status, hue, headline, features = p
        applicable = [OBLIGATIONS[0], OBLIGATIONS[1], OBLIGATIONS[4], OBLIGATIONS[5]]
        if "gas" in features:
            applicable.append(OBLIGATIONS[2])
        if "pool" in features:
            applicable.append(OBLIGATIONS[3])
        if ptype in ("apartment", "townhouse", "villa"):
            applicable.append(OBLIGATIONS[6])
        if beds >= 2:
            applicable.append(OBLIGATIONS[7])
        if ptype in ("house", "townhouse"):
            applicable.append(OBLIGATIONS[8])
        for name, category, cycle in applicable:
            roll = rng.random()
            if roll < 0.08:
                last = TODAY - timedelta(days=cycle * 30 + rng.randint(5, 45))
            elif roll < 0.26:
                last = TODAY - timedelta(days=cycle * 30 - rng.randint(5, 28))
            else:
                last = TODAY - timedelta(days=rng.randint(30, max(31, cycle * 30 - 35)))
            next_due = last + timedelta(days=cycle * 30)
            cert = f"{name.split()[0][:3].upper()}-{rng.randint(100000, 999999)}" if roll < 0.85 else None
            c.execute(
                "INSERT INTO compliance (property_id,obligation,category,cycle_months,last_completed,next_due,certificate_no,status,reminder_sent,notes)"
                " VALUES (?,?,?,?,?,?,?,?,?,?)",
                (i, name, category, cycle, iso(last), iso(next_due), cert, "current", 0,
                 "" if cert else "Certificate not yet on file."),
            )

    # Keys
    key_no = 0
    for i, p in enumerate(PROPERTIES, 1):
        key_no += 1
        c.execute(
            "INSERT INTO keys (property_id,label,type,location,holder,issued_to,issued_at,returned_at,status)"
            " VALUES (?,?,?,?,?,?,?,?,?)",
            (i, f"Front door - {p[0]}", "Front door", "Key cabinet - slot A" if i % 2 else "Key cabinet - slot B",
             "Office", None, None, None, "in_office"),
        )
        if p[10] == "leased" and rng.random() < 0.6:
            key_no += 1
            c.execute(
                "INSERT INTO keys (property_id,label,type,location,holder,issued_to,issued_at,returned_at,status)"
                " VALUES (?,?,?,?,?,?,?,?,?)",
                (i, f"Spare set - {p[0]}", "Spare set", "Issued to tenant", "Tenant",
                 f"Tenant of {p[0]}", iso(TODAY - timedelta(days=rng.randint(30, 400))), None, "issued"),
            )
        if rng.random() < 0.3:
            c.execute(
                "INSERT INTO keys (property_id,label,type,location,holder,issued_to,issued_at,returned_at,status)"
                " VALUES (?,?,?,?,?,?,?,?,?)",
                (i, f"Mailbox - {p[0]}", "Mailbox", "Key cabinet - slot C", "Office", None, None, None, "in_office"),
            )

    # Leasing listings for vacant properties
    for n, pid in enumerate(vacant_ids, 1):
        p = PROPERTIES[pid - 1]
        c.execute(
            "INSERT INTO listings (property_id,type,advertised_rent,available_from,status,views,enquiries,portal_id,description)"
            " VALUES (?,?,?,?,?,?,?,?,?)",
            (pid, "Lease", p[9], iso(TODAY + timedelta(days=rng.randint(-10, 20))), "advertised",
             rng.randint(180, 1400), rng.randint(3, 28), f"REA-{800000 + pid}", p[12]),
        )
    # Recently leased listing
    c.execute(
        "INSERT INTO listings (property_id,type,advertised_rent,available_from,status,views,enquiries,portal_id,description)"
        " VALUES (?,?,?,?,?,?,?,?,?)",
        (leased[0] and PROPERTIES.index(leased[0]) + 1, "Lease", 780, iso(TODAY - timedelta(days=40)), "leased",
         2200, 41, "REA-800101", "Leased in nine days at asking rent."),
    )

    applicant_names = [("Claire", "Donovan"), ("Ibrahim", "Khalil"), ("Megan", "Foster"), ("Andre", "Lima"),
                       ("Kiri", "Walker"), ("Sandeep", "Grewal"), ("Talia", "Brooks"), ("Jonah", "Reid"),
                       ("Evie", "Sutton"), ("Rafael", "Mendes"), ("Nina", "Petrova"), ("Callum", "Boyd"),
                       ("Amara", "Osei"), ("Toby", "Lang"), ("Sofia", "Ricci"), ("Henry", "Dawson")]
    listing_ids = [r[0] for r in c.execute("SELECT id FROM listings").fetchall()]
    for i, (first, last) in enumerate(applicant_names):
        lid = listing_ids[i % len(listing_ids)]
        pid = c.execute("SELECT property_id FROM listings WHERE id=?", (lid,)).fetchone()[0]
        applied = TODAY - timedelta(days=rng.randint(0, 18))
        score = rng.randint(55, 97)
        status = "approved" if score > 85 and rng.random() < 0.4 else rng.choice(
            ["new", "screening", "screening", "declined"])
        c.execute(
            "INSERT INTO applications (listing_id,property_id,applicant,email,phone,score,status,applied_at,pets,income,note,references_ok)"
            " VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
            (lid, pid, f"{first} {last}", f"{first.lower()}.{last.lower()}@email.com",
             f"04{rng.randint(10, 99)} {rng.randint(100, 999)} {rng.randint(100, 999)}", score, status,
             iso(applied), rng.choice(["None", "None", "One cat", "One small dog"]),
             money(rng.randint(95, 240) * 1000), "", 1 if score > 70 else 0),
        )

    # Documents
    doc_rows = []
    for i, p in enumerate(PROPERTIES[:24], 1):
        doc_rows.append((f"Lease - {p[0]}.pdf", "Lease", i, tenancy_by_property.get(i, (None,))[0], p[3] + 1,
                         rng.randint(240, 1800), iso(TODAY - timedelta(days=rng.randint(20, 500))), "Hannah Yeo", "pdf"))
    for i, o in enumerate(OWNERS, 1):
        doc_rows.append((f"Management authority - {o['name']}.pdf", "Authority", None, None, i,
                         rng.randint(180, 900), iso(TODAY - timedelta(days=rng.randint(60, 900))), "Sofia Marchetti", "pdf"))
    for i, p in enumerate(PROPERTIES[:16], 1):
        doc_rows.append((f"Inspection report - {p[0]}.pdf", "Inspection report", i, tenancy_by_property.get(i, (None,))[0],
                         p[3] + 1, rng.randint(900, 4200), iso(TODAY - timedelta(days=rng.randint(10, 200))),
                         "Daniel Okafor", "pdf"))
    for i in range(6):
        doc_rows.append((f"Insurance certificate - {OWNERS[i]['name']}.pdf", "Insurance", None, None, i + 1,
                         rng.randint(120, 400), iso(TODAY - timedelta(days=rng.randint(20, 300))), "Grace Tanaka", "pdf"))
    for i in range(4):
        doc_rows.append((f"Smoke alarm certificate - {PROPERTIES[i][0]}.pdf", "Compliance certificate", i + 1,
                         tenancy_by_property.get(i + 1, (None,))[0], PROPERTIES[i][3] + 1, rng.randint(90, 300),
                         iso(TODAY - timedelta(days=rng.randint(30, 340))), "Sydney Smoke Alarms", "pdf"))
    c.executemany(
        "INSERT INTO documents (name,category,property_id,tenancy_id,owner_id,size_kb,uploaded_at,uploaded_by,doc_type)"
        " VALUES (?,?,?,?,?,?,?,?,?)", doc_rows)

    # Workflows
    for name, desc, trigger, steps, active, runs in WORKFLOWS:
        c.execute(
            "INSERT INTO workflows (name,description,trigger,steps,active,runs,last_run) VALUES (?,?,?,?,?,?,?)",
            (name, desc, trigger, "|".join(steps), active, runs,
             iso(TODAY - timedelta(days=rng.randint(0, 20))) if active else None),
        )

    # Automations
    for name, desc, trigger, action, category, active, runs, last_run in AUTOMATIONS:
        c.execute(
            "INSERT INTO automations (name,description,trigger,action,category,active,runs,last_run) VALUES (?,?,?,?,?,?,?,?)",
            (name, desc, trigger, action, category, active, runs,
             iso(TODAY - timedelta(days=rng.randint(0, 3)) if active else None)),
        )

    # Tasks
    task_rows = [
        ("Chase arrears - 2 weeks", "Call tenant and confirm payment plan.", 0, 2, "High", "open", "Arrears"),
        ("Rent review notice - Fairlight", "Serve 60-day notice after owner approval.", 2, 4, "High", "open", "Rent review"),
        ("Book smoke alarm renewal", "Certificate expires in 21 days.", 1, 12, "Medium", "open", "Compliance"),
        ("Owner statement query", "Whitfield queried a plumbing invoice.", 0, 1, "Medium", "open", "Owner"),
        ("Ingoing inspection prep", "Condition report and keys for Saturday.", 3, 21, "Medium", "open", "Inspection"),
        ("Trade invoice approval", "Harbour Roofing invoice over owner cap.", 0, 8, "High", "open", "Bills"),
        ("Lease renewal - Coogee", "Tenant asked to extend 12 months.", 2, 31, "Low", "open", "Tenancy"),
        ("Return key set", "Spare set returned, update register.", 3, 26, "Low", "done", "Keys"),
        ("Reconcile trust account", "Six unmatched transactions to review.", 4, None, "High", "open", "Money"),
        ("Advertise Ashfield house", "Photos booked for Thursday.", 3, 28, "Medium", "open", "Leasing"),
        ("Check window safety devices", "Two properties flagged at last audit.", 1, 14, "Medium", "open", "Compliance"),
        ("Follow up application", "Strong applicant, references pending.", 3, 25, "High", "open", "Leasing"),
        ("Quarterly owner call - Kovacs", "Review under-market rent.", 0, 11, "Low", "done", "Owner"),
        ("Update insurance values", "Annual CPI adjustment.", 4, None, "Low", "open", "Insurance"),
    ]
    for title, detail, owner_idx, pid, prio, status, kind in task_rows:
        c.execute(
            "INSERT INTO tasks (title,detail,due_date,owner_id,property_id,priority,status,kind) VALUES (?,?,?,?,?,?,?,?)",
            (title, detail, iso(TODAY + timedelta(days=rng.randint(-3, 14))), owner_idx + 1, pid, prio, status, kind),
        )

    # CRM
    crm_names = [
        ("Alexandra Wu", "buyer", "Mosman", 2400000), ("Peter Halloran", "seller", "Manly", 1850000),
        ("Nadia Farouk", "buyer", "Newtown", 980000), ("Graham & Sue Pettit", "seller", "Balmain", 2100000),
        ("Isabel Moreno", "investor", "Randwick", 1250000), ("Cameron Blake", "buyer", "Coogee", 1450000),
        ("Yuki Tanaka", "buyer", "Neutral Bay", 1100000), ("Fiona & Rob Kearney", "seller", "Leichhardt", 1650000),
        ("Marcus Webb", "investor", "Marrickville", 900000), ("Priyanka Sethi", "buyer", "Ashfield", 1050000),
        ("Doug Ferguson", "seller", "Cremorne", 2750000), ("Lena Hoffmann", "buyer", "Fairlight", 1320000),
        ("Sam & Ellie Porter", "buyer", "Dulwich Hill", 1150000), ("Victor Huang", "investor", "Kensington", 880000),
        ("Rebecca Lyons", "seller", "Waverley", 1980000), ("Owen Fitzgerald", "buyer", "Bondi", 1600000),
        ("Maya Krishnan", "buyer", "Balgowlah", 1380000), ("Tony Russo", "investor", "Kingsford", 950000),
        ("Harriet Osborne", "seller", "Summer Hill", 1720000), ("Jamal Idris", "buyer", "Clovelly", 1520000),
        ("Sophie Lindgren", "buyer", "Seaforth", 2050000), ("Neil & Wendy Park", "seller", "Haberfield", 1880000),
        ("Talia Brooks", "buyer", "Annandale", 1220000), ("Adrian Costa", "investor", "Rozelle", 1080000),
        ("Michelle Yeoh", "buyer", "Mosman", 2600000), ("Ben Atherton", "seller", "Randwick", 1750000),
    ]
    for i, (name, typ, suburb, budget) in enumerate(crm_names, 1):
        stage = rng.choice(CRM_STAGES)
        c.execute(
            "INSERT INTO crm_contacts (name,email,phone,type,suburb,budget,source,stage,agent_id,last_contact,notes)"
            " VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            (name, f"{name.split()[0].lower()}.{i}@email.com", f"04{rng.randint(10, 99)} {rng.randint(100, 999)} {rng.randint(100, 999)}",
             typ, suburb, budget, rng.choice(["Referral", "Portal enquiry", "Open home", "Database", "Signboard"]),
             stage, 1 if i % 3 else 6, iso(TODAY - timedelta(days=rng.randint(0, 40))), ""),
        )
    deal_rows = [
        (1, "12/8 Belmont Road", "Mosman", "Sale", 2450000, "Under offer", 85, 30, 6),
        (2, "31 Bower Street", "Manly", "Sale", 1820000, "Listed", 60, 45, 6),
        (3, "44 Australia Street", "Newtown", "Sale", 965000, "Qualified", 40, 70, 6),
        (4, "9 Darling Street", "Balmain", "Sale", 2150000, "Appraisal", 25, 90, 6),
        (5, "5/22 Belmore Road", "Randwick", "Sale", 1240000, "Under offer", 80, 25, 6),
        (6, "17 Carr Street", "Coogee", "Sale", 1480000, "Listed", 55, 60, 6),
        (7, "2/45 Merlin Street", "Neutral Bay", "Sale", 1120000, "Settled", 100, -6, 6),
        (8, "88 Norton Street", "Leichhardt", "Sale", 1680000, "Qualified", 35, 85, 6),
        (9, "31 Illawarra Road", "Marrickville", "Sale", 895000, "New lead", 15, 110, 6),
        (10, "5/101 Liverpool Road", "Ashfield", "Sale", 1020000, "Appraisal", 30, 75, 6),
        (11, "12/120 Cabramatta Road", "Cremorne", "Rent", 760, "Settled", 100, -3, 2),
        (12, "44 Holden Street", "Ashfield", "Rent", 1010, "Listed", 50, 21, 3),
        (13, "25 Carr Street", "Coogee", "Rent", 1180, "Under offer", 75, 7, 3),
        (14, "9/22 Belmore Road", "Randwick", "Sale", 780000, "Settled", 100, -20, 6),
    ]
    for contact_id, address, suburb, typ, value, stage, prob, close_days, agent in deal_rows:
        c.execute(
            "INSERT INTO crm_deals (contact_id,address,suburb,type,value,stage,probability,expected_close,agent_id,created_at,note)"
            " VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            (contact_id, address, suburb, typ, value, stage, prob,
             iso(TODAY + timedelta(days=close_days)), agent,
             iso(TODAY - timedelta(days=rng.randint(10, 90))), ""),
        )
    crm_listing_rows = [
        ("12/8 Belmont Road", "Mosman", 2495000, "Sale", "Under offer", 38, 42, 11, 6),
        ("31 Bower Street", "Manly", 1849000, "Sale", "Active", 21, 66, 18, 6),
        ("5/22 Belmore Road", "Randwick", 1250000, "Sale", "Under offer", 44, 38, 9, 6),
        ("17 Carr Street", "Coogee", 1495000, "Sale", "Active", 12, 51, 22, 6),
        ("44 Holden Street", "Ashfield", 1010, "Rent", "Active", 9, 74, 16, 3),
        ("25 Carr Street", "Coogee", 1180, "Rent", "Under application", 16, 96, 27, 3),
        ("12/120 Cabramatta Road", "Cremorne", 760, "Rent", "Leased", 31, 210, 34, 2),
    ]
    for n, (address, suburb, price, typ, status, dom, enq, insp, agent) in enumerate(crm_listing_rows, 1):
        lat, lng = coords_for(suburb, n + 100)
        c.execute(
            "INSERT INTO crm_listings (address,suburb,price,type,status,days_on_market,enquiries,inspections,agent_id,listed_at,lat,lng)"
            " VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
            (address, suburb, price, typ, status, dom, enq, insp, agent,
             iso(TODAY - timedelta(days=dom)), lat, lng),
        )
    activity_types = ["Call", "Email", "Open home", "Meeting", "SMS"]
    for i in range(46):
        contact_id = rng.randint(1, len(crm_names))
        deal_id = rng.randint(1, len(deal_rows))
        c.execute(
            "INSERT INTO crm_activities (contact_id,deal_id,type,note,at,by) VALUES (?,?,?,?,?,?)",
            (contact_id, deal_id, rng.choice(activity_types),
             rng.choice(["Left voicemail, following up Friday.", "Sent comparable sales report.",
                         "Discussed guide price and campaign timing.", "Confirmed Saturday inspection.",
                         "Emailed contract and section 32.", "Buyer pre-approved, budget confirmed."]),
             iso(TODAY - timedelta(days=rng.randint(0, 30))), rng.choice(["Marcus Bell", "Sofia Marchetti"])),
        )

    # Audit trail
    audit_rows = [
        ("Sofia Marchetti", "Approved bill", "bills", 2, "Approved BrightSpark Electrical invoice A$242.00"),
        ("Hannah Yeo", "Recorded payment", "ledger", 1, "Rent payment received, A$780.00"),
        ("Grace Tanaka", "Reconciled statement", "statements", 1, "Issued owner statement for Whitfield Family Trust"),
        ("Daniel Okafor", "Completed inspection", "inspections", 1, "Routine inspection completed, score 91"),
        ("Sofia Marchetti", "Updated compliance", "compliance", 1, "Smoke alarm certificate renewed"),
        ("Liam Petrov", "Issued key", "keys", 3, "Spare set issued to incoming tenant"),
        ("Grace Tanaka", "Matched transaction", "bank_txns", 2, "Matched BPAY to ledger entry"),
        ("Hannah Yeo", "Updated tenancy", "tenancies", 4, "Lease extended 12 months"),
    ]
    for i, (user, action, entity, eid, detail) in enumerate(audit_rows):
        c.execute("INSERT INTO audit (at,user,action,entity,entity_id,detail) VALUES (?,?,?,?,?,?)",
                  (iso(TODAY - timedelta(days=i, hours=2)), user, action, entity, eid, detail))

    c.execute("INSERT OR REPLACE INTO settings (key,value) VALUES ('seeded_on',?)", (iso(TODAY),))
    c.execute("INSERT OR REPLACE INTO settings (key,value) VALUES ('demo','1')")
    conn.commit()
    return c.execute("SELECT COUNT(*) FROM properties").fetchone()[0]
