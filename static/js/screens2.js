/* PropertyMate - portals, CRM, agency settings, actions and forms */
(function () {
  'use strict';

  const P = window.PM;
  const { api, esc, fmt, icon, pill, label, table, card, stat, empty, modal, field, toast, donut, progress } = P;
  const screens = P.screens;
  const actions = P.actions;
  const forms = P.forms;
  const ui = P.ui;
  const { kv, facts, toolbar, sectionHead } = ui;
  const money = (v) => fmt.money(v);

  function rerender() { return P.render(); }

  // ---------------------------------------------------------------- portals

  screens.portals = async function () {
    const [owners, tenants] = await Promise.all([api('/owners'), api('/tenants')]);
    const owner = owners.rows[0];
    const tenant = tenants.rows.find((t) => t.tenancy_id) || tenants.rows[0];
    const html =
      '<div class="portal-hub">' +
        '<article class="portal-card owner">' +
          '<div class="portal-card-top"><span class="tag">Owner portal</span>' + icon('briefcase') + '</div>' +
          '<h2>Statements, payments and the compliance file</h2>' +
          '<p>Owners log in with a code, not a password. They see their portfolio, every statement, what settled to their account and the certificates held on their properties.</p>' +
          '<div class="portal-code">' + esc(owner.portal_code) + '</div>' +
          '<a class="btn light" href="#/portal/owner/' + owner.portal_code + '">Open preview ' + icon('arrow') + '</a>' +
        '</article>' +
        '<article class="portal-card tenant">' +
          '<div class="portal-card-top"><span class="tag">Tenant portal</span>' + icon('users') + '</div>' +
          '<h2>Rent position, repairs and inspection dates</h2>' +
          '<p>Tenants see what they owe, what they have paid, when the next inspection is and can report a repair without calling the office.</p>' +
          '<div class="portal-code">' + esc(tenant.portal_code) + '</div>' +
          '<a class="btn light" href="#/portal/tenant/' + tenant.portal_code + '">Open preview ' + icon('arrow') + '</a>' +
        '</article>' +
      '</div>' +
      '<div class="grid-main" style="margin-top:18px">' +
        card('Owner portal codes', table([
          { key: 'name', label: 'Owner' },
          { key: 'portal_code', label: 'Code', render: (v) => '<code>' + esc(v) + '</code>' },
          { key: 'property_count', label: 'Properties', align: 'right' },
        ], owners.rows.slice(0, 6), { href: (r) => '#/portal/owner/' + r.portal_code }), { cls: 'span-2' }) +
        card('Tenant portal codes', table([
          { key: 'name', label: 'Tenant' },
          { key: 'portal_code', label: 'Code', render: (v) => '<code>' + esc(v) + '</code>' },
        ], tenants.rows.filter((t) => t.tenancy_id).slice(0, 6), { href: (r) => '#/portal/tenant/' + r.portal_code })) +
      '</div>';
    return { title: 'Portal previews', subtitle: 'The owner and tenant experience, exactly as they see it', html };
  };

  screens.portal = async function (parts) {
    const kind = parts[1] || 'owner';
    const code = parts[2] || '';
    if (kind === 'owner') return ownerPortal(code);
    return tenantPortal(code);
  };

  async function ownerPortal(code) {
    const d = await api('/portal/owner/' + encodeURIComponent(code));
    const o = d.owner;
    const latest = d.statements[0];
    const html =
      '<div class="portal-shell">' +
        '<header class="portal-top"><div class="portal-brand"><div class="brand-mark sm">' + icon('logo') + '</div><div><b>Harbourline Property Co</b><span>Owner portal</span></div></div>' +
        '<div class="portal-top-right"><span class="preview-pill">Preview</span><a href="#/portals">Back to app</a></div></header>' +
        '<section class="portal-hero"><div><span class="eyebrow">Welcome back</span><h1>' + esc(o.name) + '</h1><p>' + esc(o.entity) + ' · portal ' + esc(o.portal_code) + '</p></div>' +
        '<div class="portal-hero-stats"><div><span>Properties</span><b>' + d.totals.properties + '</b></div><div><span>Weekly rent</span><b>' + money(d.totals.weekly) + '</b></div><div><span>Unopened statements</span><b>' + d.totals.unopened + '</b></div></div></section>' +
        '<div class="portal-body">' +
          '<section class="portal-section"><div class="portal-section-head"><h2>Your properties</h2><span>' + d.properties.length + ' managed</span></div>' +
            '<div class="portal-props">' + d.properties.map((p) =>
              '<div class="portal-prop"><div class="prop-thumb" style="--h:' + (p.image_hue || 200) + '">' + icon('home') + '</div>' +
              '<div><b>' + esc(p.address) + '</b><span>' + esc(p.suburb) + ' · ' + p.beds + ' bed · ' + esc(p.type) + '</span>' +
              '<small>' + (p.tenant_name ? 'Leased to ' + esc(p.tenant_name) + ' · ' + money(p.let_rent) + '/week' : 'Vacant') + '</small></div>' +
              (p.tenant_name ? pill('leased') : pill('vacant')) + '</div>'
            ).join('') + '</div></section>' +
          '<section class="portal-section"><div class="portal-section-head"><h2>Statements</h2><span>Last six months</span></div>' +
            table([
              { key: 'period_start', label: 'Period', render: (v, r) => fmt.date(v, 'short') + ' – ' + fmt.date(r.period_end, 'short') },
              { key: 'gross', label: 'Rent collected', align: 'right', type: 'money' },
              { key: 'fees', label: 'Fees', align: 'right', type: 'money' },
              { key: 'net', label: 'Paid to you', align: 'right', render: (v) => '<b>' + money(v) + '</b>' },
              { key: 'status', label: 'Status', type: 'badge' },
            ], d.statements, { emptyTitle: 'No statements yet' }) + '</section>' +
          '<div class="portal-two">' +
            '<section class="portal-section"><div class="portal-section-head"><h2>Payments</h2></div>' +
              table([
                { key: 'period_end', label: 'For period ending', type: 'date' },
                { key: 'net', label: 'Amount', align: 'right', type: 'money' },
                { key: 'status', label: 'Status', type: 'badge' },
              ], d.payments, { emptyTitle: 'No payments' }) + '</section>' +
            '<section class="portal-section"><div class="portal-section-head"><h2>Compliance</h2></div>' +
              (d.compliance.length ? d.compliance.map((c) =>
                '<div class="portal-line"><div><b>' + esc(c.obligation) + '</b><span>' + esc(c.address) + '</span></div>' + pill(c.status) + '</div>'
              ).join('') : '<p class="muted">Every certificate is current.</p>') + '</section>' +
          '</div>' +
          '<section class="portal-section"><div class="portal-section-head"><h2>Work on your properties</h2></div>' +
            (d.jobs.length ? d.jobs.map((j) =>
              '<div class="portal-line"><div><b>' + esc(j.title) + '</b><span>' + esc(j.address) + ' · ' + esc(j.category) + '</span></div>' +
              '<span class="muted">' + money(j.cost) + ' · ' + label(j.status) + '</span></div>'
            ).join('') : '<p class="muted">No open maintenance.</p>') + '</section>' +
        '</div>' +
        '<footer class="portal-foot">Demonstration data prepared for evaluation. Figures are illustrative and not an offer of securities.</footer>' +
      '</div>';
    return { title: o.name + ' · owner portal', subtitle: 'Portal preview', html };
  }

  async function tenantPortal(code) {
    const d = await api('/portal/tenant/' + encodeURIComponent(code));
    const t = d.tenant;
    if (!d.tenancy) {
      return { title: t.first_name + ' ' + t.last_name, subtitle: 'Tenant portal', html: '<div class="portal-shell"><header class="portal-top"><div class="portal-brand"><div class="brand-mark sm">' + icon('logo') + '</div><div><b>Harbourline Property Co</b><span>Tenant portal</span></div></div></header><div class="portal-body">' + empty('No current tenancy', 'This portal is not linked to an active tenancy.') + '</div></div>' };
    }
    const ten = d.tenancy;
    const balance = Number(ten.balance || 0);
    const owed = balance > 0;
    const html =
      '<div class="portal-shell">' +
        '<header class="portal-top"><div class="portal-brand"><div class="brand-mark sm">' + icon('logo') + '</div><div><b>Harbourline Property Co</b><span>Tenant portal</span></div></div>' +
        '<div class="portal-top-right"><span class="preview-pill">Preview</span><a href="#/portals">Back to app</a></div></header>' +
        '<section class="portal-hero tenant"><div><span class="eyebrow">Your home</span><h1>' + esc(ten.address) + '</h1><p>' + esc(ten.suburb) + ' ' + esc(ten.postcode) + ' · ' + ten.beds + ' bed · managed by ' + esc(ten.manager_name || '') + '</p></div>' +
        '<div class="portal-hero-stats"><div><span>Rent</span><b>' + money(ten.rent_weekly) + '<small>/week</small></b></div><div><span>Lease ends</span><b>' + fmt.date(ten.end_date, 'short') + '</b></div><div><span>Your balance</span><b class="' + (owed ? 'owed' : 'clear') + '">' + money(balance) + '</b></div></div></section>' +
        '<div class="portal-body">' +
          '<div class="portal-two">' +
            '<section class="portal-section"><div class="portal-section-head"><h2>Rent position</h2></div>' +
              '<div class="tenant-balance ' + (owed ? 'owed' : 'clear') + '"><b>' + (owed ? 'You have an outstanding balance' : 'You are paid up') + '</b>' +
              '<span>' + (owed ? d.balance_weeks + ' weeks behind · ' + money(balance) : 'Thank you — nothing owing on your ledger') + '</span></div>' +
              '<div class="portal-kv"><div><span>Next rent</span><b>' + money(ten.rent_weekly) + '</b></div><div><span>Paid by</span><b>' + esc(ten.pay_frequency) + '</b></div><div><span>Bond held</span><b>' + money(ten.bond) + '</b></div></div>' +
              '<button class="btn light block" data-action="toast" data-msg="Rent collection is not enabled in the demonstration workspace.">Pay rent</button></section>' +
            '<section class="portal-section"><div class="portal-section-head"><h2>Report a repair</h2></div>' +
              '<form data-form="repair-request" class="portal-form">' +
                '<input type="hidden" name="property_id" value="' + ten.property_id + '">' +
                '<label><span>What needs fixing?</span><input name="title" required placeholder="e.g. Kitchen tap dripping"></label>' +
                '<label><span>Category</span><select name="category"><option>Plumbing</option><option>Electrical</option><option>Appliance</option><option>Carpentry</option><option>Pest control</option><option>General</option></select></label>' +
                '<label><span>Describe it</span><textarea name="description" rows="3" placeholder="When it started, and anything the trade should know."></textarea></label>' +
                '<label><span>Priority</span><select name="priority"><option>Medium</option><option>Low</option><option>High</option><option>Urgent</option></select></label>' +
                '<button class="btn primary" type="submit">Send to your property manager</button>' +
              '</form></section>' +
          '</div>' +
          '<section class="portal-section"><div class="portal-section-head"><h2>Your ledger</h2><span>Last 14 entries</span></div>' +
            table([
              { key: 'entry_date', label: 'Date', type: 'dateShort' },
              { key: 'description', label: 'Entry' },
              { key: 'debit', label: 'Charged', align: 'right', render: (v) => v ? money(v) : '' },
              { key: 'credit', label: 'Paid', align: 'right', render: (v) => v ? '<span class="pos">' + money(v) + '</span>' : '' },
            ], d.ledger, { emptyTitle: 'No ledger entries yet' }) + '</section>' +
          '<div class="portal-two">' +
            '<section class="portal-section"><div class="portal-section-head"><h2>Inspections</h2></div>' +
              (d.inspections.length ? d.inspections.map((i) =>
                '<div class="portal-line"><div><b>' + esc(i.type) + '</b><span>' + fmt.date(i.scheduled_for) + '</span></div>' + pill(i.status) + '</div>'
              ).join('') : '<p class="muted">No inspections booked.</p>') + '</section>' +
            '<section class="portal-section"><div class="portal-section-head"><h2>Your documents</h2></div>' +
              (d.documents.length ? d.documents.map((doc) =>
                '<div class="portal-line"><div><b>' + esc(doc.name) + '</b><span>' + esc(doc.category) + '</span></div>' + icon('download') + '</div>'
              ).join('') : '<p class="muted">No documents yet.</p>') + '</section>' +
          '</div>' +
        '</div>' +
        '<footer class="portal-foot">Demonstration data. For a real repair, this would notify the property manager and open a job.</footer>' +
      '</div>';
    return { title: ten.address + ' · tenant portal', subtitle: 'Portal preview', html };
  }

  // ---------------------------------------------------------------- CRM

  const STAGES = ['New lead', 'Qualified', 'Appraisal', 'Listed', 'Under offer', 'Settled'];

  screens.crm = async function () {
    const [deals, contacts, listings, activity] = await Promise.all([
      api('/crm_deals'), api('/crm_contacts'), api('/crm_listings'), api('/crm_activities'),
    ]);
    const open = deals.rows.filter((d) => d.stage !== 'Settled');
    const pipeline = open.reduce((a, d) => a + d.value, 0);
    const weighted = open.reduce((a, d) => a + d.value * d.probability / 100, 0);
    const settled = deals.rows.filter((d) => d.stage === 'Settled').reduce((a, d) => a + d.value, 0);
    const html =
      '<div class="kpi-grid four">' +
        stat('Open pipeline', money(pipeline), open.length + ' deals in play', { icon: 'briefcase' }) +
        stat('Weighted pipeline', money(weighted), 'Probability adjusted', { icon: 'chart' }) +
        stat('Settled', money(settled), 'Closed deals on file', { icon: 'check' }) +
        stat('Sales listings', String(listings.rows.filter((l) => l.status !== 'Sold').length), 'Active and under offer', { icon: 'home' }) +
      '</div>' +
      '<div class="grid-main">' +
        card('Pipeline by stage', STAGES.map((stage) => {
          const rows = deals.rows.filter((d) => d.stage === stage);
          const val = rows.reduce((a, d) => a + d.value, 0);
          const max = Math.max.apply(null, STAGES.map((s) => deals.rows.filter((d) => d.stage === s).reduce((a, d) => a + d.value, 0))) || 1;
          return '<div class="funnel-row"><span>' + esc(stage) + '</span><div class="funnel-bar"><i style="width:' + Math.round((val / max) * 100) + '%"></i></div><b>' + money(val) + '</b><small>' + rows.length + '</small></div>';
        }).join(''), { cls: 'span-2', actions: '<a class="btn ghost sm" href="#/crm-pipeline">Open pipeline</a>' }) +
        card('Top deals', deals.rows.slice().sort((a, b) => b.value - a.value).slice(0, 5).map((d) =>
          '<div class="deal-mini"><div><b>' + esc(d.address) + '</b><span>' + esc(d.suburb) + ' · ' + esc(d.contact_name) + '</span></div><span>' + money(d.value) + '</span></div>'
        ).join(''), { sub: 'By value' }) +
      '</div>' +
      '<div class="grid-main">' +
        card('Recent CRM activity', activity.rows.slice(0, 7).map((a) =>
          '<div class="activity-row"><div class="avatar sm">' + esc(fmt.initials(a.by)) + '</div><div><b>' + esc(a.type) + ' · ' + esc(a.contact_name) + '</b><small>' + esc(a.note) + '</small></div><span class="muted">' + fmt.date(a.at, 'short') + '</span></div>'
        ).join(''), { cls: 'span-2', actions: '<a class="btn ghost sm" href="#/crm-activity">All activity</a>' }) +
        card('Newest contacts', contacts.rows.slice(0, 5).map((c) =>
          '<a class="contact-mini" href="#/crm-contacts/' + c.id + '"><div class="avatar sm">' + esc(fmt.initials(c.name)) + '</div><div><b>' + esc(c.name) + '</b><span>' + esc(c.suburb) + ' · ' + esc(c.type) + '</span></div>' + money(c.budget) + '</a>'
        ).join(''), { sub: 'Last 30 days' }) +
      '</div>';
    return { title: 'CRM overview', subtitle: 'Sales pipeline in the same login as property management', html };
  };

  screens['crm-contacts'] = async function (parts) {
    const data = await api('/crm_contacts');
    const html =
      '<div class="kpi-grid four">' +
        stat('Contacts', String(data.rows.length), 'Buyers, sellers and investors', { icon: 'users' }) +
        stat('Buyers', String(data.rows.filter((c) => c.type === 'buyer').length), 'Looking to purchase', { icon: 'search' }) +
        stat('Sellers', String(data.rows.filter((c) => c.type === 'seller').length), 'Considering a campaign', { icon: 'home' }) +
        stat('Pipeline value', money(data.rows.reduce((a, c) => a + (c.pipeline_value || 0), 0)), 'Across open deals', { icon: 'cash' }) +
      '</div>' +
      table([
        { key: 'name', label: 'Contact', render: (v, r) => '<div class="person"><div class="avatar sm">' + esc(fmt.initials(v)) + '</div><div><b>' + esc(v) + '</b><small class="block">' + esc(r.email) + '</small></div></div>' },
        { key: 'type', label: 'Type', render: (v) => '<span class="tag">' + esc(v) + '</span>' },
        { key: 'suburb', label: 'Suburb' },
        { key: 'budget', label: 'Budget', align: 'right', type: 'money' },
        { key: 'stage', label: 'Stage', render: (v) => pill(v) },
        { key: 'deal_count', label: 'Deals', align: 'right' },
        { key: 'pipeline_value', label: 'Pipeline', align: 'right', type: 'money' },
        { key: 'agent_name', label: 'Agent' },
        { key: 'last_contact', label: 'Last contact', render: (v) => fmt.date(v, 'short') },
      ], data.rows, { href: (r) => '#/crm-contacts/' + r.id, emptyTitle: 'No contacts' });
    return { title: 'CRM contacts', subtitle: data.rows.length + ' contacts in the database', html };
  };

  screens['crm-contacts:id'] = async function (parts) {
    const [data, rel] = await Promise.all([api('/crm_contacts/' + parts[1]), api('/crm_contacts/' + parts[1] + '/related')]);
    const c = data.rows[0];
    const r = rel.related;
    const html = ui.detailHeader('#/crm-contacts', 'Contacts', c.name, esc(c.type) + ' · ' + esc(c.suburb) + ' · ' + esc(c.source),
      '<button class="btn primary" data-action="log-activity" data-id="' + c.id + '" data-name="' + esc(c.name) + '">Log activity</button>',
      pill(c.stage) + '<span class="tag">' + money(c.budget) + ' budget</span>') +
      '<div class="grid-main"><div class="stack">' +
        card('Contact', facts([
          ['Email', '<a href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a>'], ['Phone', esc(c.phone)],
          ['Type', esc(c.type)], ['Budget', money(c.budget)], ['Source', esc(c.source)],
          ['Agent', esc(c.agent_name || '')], ['Last contact', fmt.date(c.last_contact)],
        ]) + '<div class="divider"></div><p class="lede">' + esc(c.notes || 'No notes recorded.') + '</p>') +
        card('Deals', table([
          { key: 'address', label: 'Property' },
          { key: 'value', label: 'Value', align: 'right', type: 'money' },
          { key: 'stage', label: 'Stage', type: 'badge' },
          { key: 'expected_close', label: 'Expected', type: 'date' },
        ], r.crm_deals.rows, { emptyTitle: 'No deals' })) +
      '</div><div class="stack">' +
        card('Activity', (r.crm_activities.rows || []).map((a) =>
          '<div class="activity-row"><div class="avatar sm">' + esc(fmt.initials(a.by)) + '</div><div><b>' + esc(a.type) + '</b><small>' + esc(a.note) + '</small></div><span class="muted">' + fmt.date(a.at, 'short') + '</span></div>'
        ).join('') || '<p class="muted">No activity yet.</p>') +
      '</div></div>';
    return { title: c.name, subtitle: 'CRM contact', html };
  };

  screens['crm-pipeline'] = async function () {
    const data = await api('/crm_deals');
    const total = data.rows.filter((d) => d.stage !== 'Settled').reduce((a, d) => a + d.value, 0);
    const html = '<div class="pipeline-head"><div><h2>' + money(total) + ' in open pipeline</h2><p>' + data.rows.filter((d) => d.stage !== 'Settled').length + ' deals · click a deal to move it</p></div>' +
      '<a class="btn ghost" href="#/crm-listings">Sales listings</a></div>' +
      '<div class="kanban">' + STAGES.map((stage) => {
        const rows = data.rows.filter((d) => d.stage === stage);
        return '<div class="kanban-col"><header><span>' + esc(stage) + '</span><b>' + rows.length + '</b></header>' +
          (rows.map((d) =>
            '<button class="deal-card" data-action="deal-stage" data-id="' + d.id + '" data-address="' + esc(d.address) + '" data-stage="' + esc(d.stage) + '">' +
              '<span class="deal-type">' + esc(d.type) + '</span>' +
              '<b>' + esc(d.address) + '</b><small>' + esc(d.suburb) + ' · ' + esc(d.contact_name) + '</small>' +
              '<div class="deal-foot"><span>' + money(d.value) + '</span><span class="muted">' + d.probability + '%</span></div>' +
            '</button>'
          ).join('') || '<p class="kanban-empty">Nothing here</p>') + '</div>';
      }).join('') + '</div>';
    return { title: 'Pipeline', subtitle: 'Sales and leasing deals by stage', html };
  };

  screens['crm-listings'] = async function () {
    const data = await api('/crm_listings');
    const html = '<div class="kpi-grid three">' +
      stat('Active listings', String(data.rows.filter((l) => l.status === 'Active').length), 'On market now', { icon: 'home' }) +
      stat('Under offer', String(data.rows.filter((l) => l.status === 'Under offer' || l.status === 'Under application').length), 'Awaiting contract or approval', { icon: 'file' }) +
      stat('Average days on market', Math.round(data.rows.reduce((a, l) => a + l.days_on_market, 0) / data.rows.length) + ' days', 'Across current listings', { icon: 'clock' }) +
      '</div>' +
      '<div class="map-panel listings-map">' +
        '<div id="listings-map" class="map-canvas listings-map-canvas"></div>' +
        '<div class="map-legend">' +
          '<span><i style="background:#b1832f"></i>For sale</span>' +
          '<span><i style="background:#8a5a00"></i>Sale · under offer</span>' +
          '<span><i style="background:#1d5f9e"></i>For lease</span>' +
        '</div>' +
      '</div>' +
      toolbar('', '<a class="btn ghost" href="#/map?layer=sales">Open full map</a>') +
      table([
        { key: 'address', label: 'Listing', render: (v, r) => '<b>' + esc(v) + '</b><small class="block">' + esc(r.suburb) + '</small>' },
        { key: 'type', label: 'Type', render: (v) => '<span class="tag">' + esc(v) + '</span>' },
        { key: 'price', label: 'Price', align: 'right', render: (v, r) => r.type === 'Rent' ? money(v) + '/wk' : money(v) },
        { key: 'status', label: 'Status', type: 'badge' },
        { key: 'days_on_market', label: 'Days on market', align: 'right' },
        { key: 'enquiries', label: 'Enquiries', align: 'right' },
        { key: 'inspections', label: 'Inspections', align: 'right' },
        { key: 'agent_name', label: 'Agent' },
      ], data.rows, { emptyTitle: 'No listings' });
    return {
      title: 'Sales listings',
      subtitle: 'Listings and campaigns alongside the rent roll',
      html,
      after: function () { if (P.mountListingsMap) P.mountListingsMap(data.rows); },
    };
  };

  screens['crm-activity'] = async function () {
    const data = await api('/crm_activities');
    const html = '<div class="activity-feed">' + data.rows.slice(0, 40).map((a) =>
      '<div class="feed-row"><div class="feed-icon">' + icon(a.type === 'Call' ? 'phone' : a.type === 'Email' ? 'mail' : a.type === 'Open home' ? 'home' : 'users') + '</div>' +
      '<div class="feed-main"><b>' + esc(a.type) + ' · ' + esc(a.contact_name) + '</b><p>' + esc(a.note) + '</p><span>' + esc(a.by) + ' · ' + fmt.date(a.at) + '</span></div></div>'
    ).join('') + '</div>';
    return { title: 'CRM activity', subtitle: 'Every call, email and inspection on the sales side', html };
  };

  // ---------------------------------------------------------------- agency

  screens.billing = async function () {
    const data = await api('/billing');
    const b = data.summary;
    const months = [];
    for (let i = 0; i < 3; i++) {
      const d = new Date(P.state.boot.today + 'T00:00:00');
      d.setMonth(d.getMonth() - i);
      months.push({
        period: d.toLocaleDateString('en-AU', { month: 'long', year: 'numeric' }),
        properties: b.properties,
        amount: b.monthly_incl_gst,
        status: i === 0 ? 'Current' : 'Paid',
      });
    }
    const html =
      '<div class="plan-grid">' +
        '<div class="plan-card">' +
          '<span class="eyebrow">Current plan</span><h2>' + esc(b.plan) + '</h2>' +
          '<div class="plan-price">$' + Number(b.price_per_property).toFixed(2) + '<small>per property / month</small></div>' +
          '<p>No minimum spend. Rent roll, tenancies, ledger, bills, owner payments, compliance, inspections, portals and the sales CRM are all included.</p>' +
          '<ul class="check-list">' +
            '<li>' + icon('check') + 'Every module, one price</li>' +
            '<li>' + icon('check') + 'No 100-property blocks or minimums</li>' +
            '<li>' + icon('check') + 'Sales CRM in the same login</li>' +
            '<li>' + icon('check') + 'Compliance register and certificates</li>' +
          '</ul>' +
          '<button class="btn light" data-action="toast" data-msg="Plan changes are disabled in the demo workspace.">Change plan</button>' +
        '</div>' +
        '<div class="usage-card">' +
          '<h3>This month</h3>' +
          '<div class="usage-row"><span>Properties under management</span><b>' + b.properties + '</b></div>' +
          '<div class="usage-row"><span>Price per property</span><b>$' + Number(b.price_per_property).toFixed(2) + '</b></div>' +
          '<div class="usage-row"><span>Subtotal ex GST</span><b>' + fmt.money2(b.monthly_ex_gst) + '</b></div>' +
          '<div class="usage-row"><span>GST</span><b>' + fmt.money2(b.gst) + '</b></div>' +
          '<div class="usage-row total"><span>Total inc GST</span><b>' + fmt.money2(b.monthly_incl_gst) + '</b></div>' +
          '<div class="usage-note">' + icon('shield') + 'A 300-property agency pays ' + money(300 * b.price_per_property) + ' a month here. The same roll on PropertyMe Standard with payments and CRM is about $1,074.</div>' +
        '</div>' +
      '</div>' +
      card('Invoices', table([
        { key: 'period', label: 'Period' },
        { key: 'properties', label: 'Properties', align: 'right' },
        { key: 'amount', label: 'Amount inc GST', align: 'right', type: 'money2' },
        { key: 'status', label: 'Status', type: 'badge' },
        { key: 'period', label: 'Invoice', render: () => '<button class="btn sm ghost" data-action="toast" data-msg="Invoice PDF is not available in the demo.">Download</button>' },
      ], months, {})) +
      card('What is included', '<div class="module-grid">' + [
        'Rent roll & tenancies', 'Rent ledger & reviews', 'Bills with approval', 'Owner payments & statements',
        'Reconciliation', 'Maintenance & trades', 'Six inspection types', 'Compliance register', 'Key register',
        'Leasing & applications', 'Documents', 'Workflows & automations', 'Reports & insights', 'Owner portal',
        'Tenant portal', 'Sales CRM',
      ].map((m) => '<span class="module-chip">' + icon('check') + esc(m) + '</span>').join('') + '</div>');
    return { title: 'Plan & billing', subtitle: 'A$' + Number(b.price_per_property).toFixed(2) + ' per property per month, no minimum', html };
  };

  screens.team = async function () {
    const data = await api('/users');
    const html = '<div class="kpi-grid three">' +
      stat('Team', String(data.rows.length), 'Licensed and support staff', { icon: 'users' }) +
      stat('Property managers', String(data.rows.filter((u) => (u.role || '').indexOf('Property Manager') > -1).length), 'Each with a portfolio', { icon: 'home' }) +
      stat('Seats used', String(data.rows.length) + ' / ' + P.state.boot.billing.seats_included, 'Included in the plan', { icon: 'briefcase' }) +
      '</div>' +
      table([
        { key: 'name', label: 'Name', render: (v, r) => '<div class="person"><div class="avatar sm">' + esc(r.initials) + '</div><div><b>' + esc(v) + '</b><small class="block">' + esc(r.email) + '</small></div></div>' },
        { key: 'role', label: 'Role' },
        { key: 'phone', label: 'Phone' },
        { key: 'licence_no', label: 'Licence', render: (v) => v ? '<code class="small">' + esc(v) + '</code>' : '<span class="muted">—</span>' },
        { key: 'active', label: 'Status', render: (v) => pill(v ? 'active' : 'ended') },
      ], data.rows, { emptyTitle: 'No team members' }) +
      card('Demo workspace', '<p class="lede">This is a seeded demonstration of PropertyMate for Harbourline Property Co. Every figure, tenancy and invoice is generated data. Resetting rebuilds the workspace from the original demo dataset.</p>' +
        '<div class="toolbar" style="margin-top:14px"><span class="muted small">Seeded ' + fmt.date(P.state.boot.seeded_on) + ' · ' + P.state.boot.billing.properties + ' properties</span>' +
        '<button class="btn ghost" data-action="reset-demo">Reset demo data</button></div>');
    return { title: 'Team', subtitle: 'Roles, licences and access', html };
  };

  screens.audit = async function () {
    const data = await api('/audit');
    const html = '<div class="kpi-grid three">' +
      stat('Events', String(data.rows.length), 'Every write is recorded', { icon: 'file' }) +
      stat('Users', String(new Set(data.rows.map((a) => a.user)).size), 'Who did what', { icon: 'users' }) +
      stat('This week', String(data.rows.filter((a) => (new Date(a.at) - new Date(P.state.boot.today)) > -7 * 86400000).length), 'Recent activity', { icon: 'clock' }) +
      '</div>' +
      table([
        { key: 'at', label: 'When', render: (v) => fmt.date(v) },
        { key: 'user', label: 'User' },
        { key: 'action', label: 'Action' },
        { key: 'entity', label: 'Entity', render: (v) => '<code class="small">' + esc(v) + (v ? ' #' : '') + '</code>' },
        { key: 'entity_id', label: 'Ref', render: (v) => v ? '#' + v : '—' },
        { key: 'detail', label: 'Detail' },
      ], data.rows, { emptyTitle: 'No audit events' });
    return { title: 'Audit log', subtitle: 'Trust-relevant actions, in order', html };
  };

  screens.notfound = async function () {
    return {
      title: 'Not found',
      subtitle: '',
      html: empty('This screen does not exist', 'The link may be out of date.', '<a class="btn primary" href="#/dashboard">Back to dashboard</a>'),
    };
  };

  // ---------------------------------------------------------------- actions

  function moneyField(name, value) {
    return field('Amount (A$)', name, { type: 'number', step: '0.01', min: '0.01', value: value, required: true });
  }

  Object.assign(actions, {
    'toggle-sidebar': function () {
      document.body.classList.toggle('nav-open');
    },

    'toggle-notifications': function () {
      const panel = document.getElementById('notif-panel');
      if (!panel) return;
      if (!panel.innerHTML) panel.innerHTML = P.notifications ? P.notifications() : '';
      const hidden = panel.hidden;
      panel.hidden = !hidden;
      if (hidden) {
        panel.innerHTML = '';
        const c = P.state.boot.counts;
        panel.innerHTML = '<div class="notif-head"><strong>Needs attention</strong><span class="muted">' + fmt.day(P.state.boot.today) + '</span></div>' +
          [['Compliance overdue', c.compliance_overdue, '#/compliance', 'alert'],
            ['Unmatched bank transactions', c.unmatched, '#/reconciliation', 'refresh'],
            ['New applications', c.new_applications, '#/applications', 'users'],
            ['Open tasks', c.open_tasks, '#/tasks', 'clock'],
            ['Open maintenance jobs', c.open_jobs, '#/maintenance', 'wrench']]
            .map((r) => '<a class="notif-row" href="' + r[2] + '">' + P.icon(r[3]) + '<span>' + r[0] + '</span><b>' + r[1] + '</b></a>').join('');
      }
    },

    toast: function (el) {
      toast(el.dataset.msg || 'Done');
    },

    'record-payment': function (el) {
      const id = el.dataset.id;
      const balance = Number(el.dataset.balance || 0);
      const rent = Number(el.dataset.rent || 0);
      const amount = (balance > 0 ? balance : rent).toFixed(2);
      modal({
        title: 'Record a payment',
        sub: el.dataset.address || 'Rent receipt against the tenancy ledger',
        submit: 'Record payment',
        body: moneyField('amount', amount) +
          field('Method', 'method', { type: 'select', options: ['Bank transfer', 'Direct debit', 'BPAY', 'Card', 'Cash'], value: 'Bank transfer' }) +
          field('Date received', 'date', { type: 'date', value: P.state.boot.today }) +
          field('Description', 'description', { value: 'Rent received', wide: true }),
        onSubmit: async function (data) {
          await api('/ledger', {
            method: 'POST',
            body: JSON.stringify({
              tenancy_id: id, amount: Number(data.amount), method: data.method,
              date: data.date, description: data.description,
            }),
          });
          toast('Payment recorded and ledger updated');
          rerender();
        },
      });
    },

    'approve-bill': async function (el) {
      await api('/bills/' + el.dataset.id + '/decision', { method: 'POST', body: JSON.stringify({ decision: 'approve' }) });
      toast('Invoice approved');
      rerender();
    },

    'reject-bill': async function (el) {
      await api('/bills/' + el.dataset.id + '/decision', { method: 'POST', body: JSON.stringify({ decision: 'reject' }) });
      toast('Invoice rejected — the supplier is notified');
      rerender();
    },

    'complete-inspection': function (el) {
      modal({
        title: 'Complete inspection',
        sub: el.dataset.type + ' · ' + el.dataset.address,
        submit: 'Complete inspection',
        body: field('Condition score (out of 100)', 'score', { type: 'number', min: '1', value: '88', required: true }) +
          field('Notes', 'notes', { type: 'textarea', value: 'Property presented well. Minor items noted and photographed.', wide: true }),
        onSubmit: async function (data) {
          await api('/inspections/' + el.dataset.id + '/complete', {
            method: 'POST', body: JSON.stringify({ score: Number(data.score), notes: data.notes }),
          });
          toast('Inspection completed — next routine booked in six months');
          rerender();
        },
      });
    },

    'renew-compliance': function (el) {
      modal({
        title: 'Record renewal',
        sub: el.dataset.obligation,
        submit: 'Save certificate',
        body: field('Completed on', 'completed', { type: 'date', value: P.state.boot.today, required: true }) +
          field('Certificate number', 'certificate_no', { placeholder: 'Leave blank to keep the existing reference' }) +
          field('Notes', 'notes', { type: 'textarea', rows: 2 }),
        onSubmit: async function (data) {
          await api('/compliance/' + el.dataset.id + '/renew', { method: 'POST', body: JSON.stringify(data) });
          toast('Certificate renewed');
          rerender();
        },
      });
    },

    'issue-key': function (el) {
      modal({
        title: 'Issue key',
        sub: 'Record who is holding this set',
        submit: 'Issue key',
        body: field('Issued to', 'holder', { value: 'Contractor', required: true }),
        onSubmit: async function (data) {
          await api('/keys/' + el.dataset.id + '/issue', { method: 'POST', body: JSON.stringify(data) });
          toast('Key issued and register updated');
          rerender();
        },
      });
    },

    'return-key': async function (el) {
      await api('/keys/' + el.dataset.id + '/return', { method: 'POST', body: '{}' });
      toast('Key returned to the office');
      rerender();
    },

    'match-txn': async function (el) {
      await api('/bank_txns/' + el.dataset.id + '/match', { method: 'POST', body: JSON.stringify({ match_type: 'ledger' }) });
      toast('Transaction matched');
      rerender();
    },

    'unmatch-txn': async function (el) {
      await api('/bank_txns/' + el.dataset.id + '/unmatch', { method: 'POST', body: '{}' });
      toast('Transaction unmatched');
      rerender();
    },

    'reconcile-all': async function () {
      const data = await api('/bank_txns?status=unmatched');
      for (const row of data.rows) {
        await api('/bank_txns/' + row.id + '/match', { method: 'POST', body: JSON.stringify({ match_type: 'ledger' }) });
      }
      toast(data.rows.length + ' transactions matched');
      rerender();
    },

    'pay-owner': async function (el) {
      await api('/owner_payments/' + el.dataset.id + '/pay', { method: 'POST', body: '{}' });
      toast('Owner payment settled');
      rerender();
    },

    'issue-statement': async function (el) {
      await api('/statements/' + el.dataset.id + '/issue', { method: 'POST', body: '{}' });
      toast('Statement reissued to the owner');
      rerender();
    },

    'complete-review': async function (el) {
      await api('/rent_reviews/' + el.dataset.id + '/complete', { method: 'POST', body: '{}' });
      toast('Rent review marked complete');
      rerender();
    },

    'job-status': function (el) {
      const statuses = ['reported', 'quoted', 'approved', 'scheduled', 'in_progress', 'completed'];
      modal({
        title: 'Update job',
        sub: el.dataset.title,
        submit: 'Save status',
        body: field('Status', 'status', {
          type: 'select',
          options: statuses.map((s) => [s, label(s)]),
          value: el.dataset.status,
        }),
        onSubmit: async function (data) {
          await api('/maintenance/' + el.dataset.id + '/status', { method: 'POST', body: JSON.stringify(data) });
          toast('Job updated');
          rerender();
        },
      });
    },

    'application-decision': function (el) {
      modal({
        title: 'Review application',
        sub: el.dataset.applicant,
        submit: 'Save decision',
        body: field('Decision', 'status', {
          type: 'select',
          options: [['screening', 'Screening'], ['approved', 'Approve'], ['declined', 'Decline']],
          value: 'screening',
        }) + field('Note', 'note', { type: 'textarea', rows: 2, placeholder: 'References, ID, income verification…' }),
        onSubmit: async function (data) {
          await api('/applications/' + el.dataset.id + '/decision', { method: 'POST', body: JSON.stringify(data) });
          toast('Application updated');
          rerender();
        },
      });
    },

    'toggle-automation': async function (el) {
      await api('/automations/' + el.dataset.id + '/toggle', { method: 'POST', body: '{}' });
      rerender();
    },

    'toggle-workflow': async function (el) {
      await api('/workflows/' + el.dataset.id + '/toggle', { method: 'POST', body: '{}' });
      rerender();
    },

    'toggle-task': async function (el) {
      await api('/tasks/' + el.dataset.id + '/toggle', { method: 'POST', body: '{}' });
      rerender();
    },

    'deal-stage': function (el) {
      modal({
        title: 'Move deal',
        sub: el.dataset.address,
        submit: 'Move deal',
        body: field('Stage', 'stage', { type: 'select', options: STAGES, value: el.dataset.stage }),
        onSubmit: async function (data) {
          await api('/crm_deals/' + el.dataset.id + '/stage', { method: 'POST', body: JSON.stringify(data) });
          toast('Deal moved to ' + data.stage);
          rerender();
        },
      });
    },

    'log-activity': function (el) {
      modal({
        title: 'Log activity',
        sub: el.dataset.name,
        submit: 'Log activity',
        body: field('Type', 'type', { type: 'select', options: ['Call', 'Email', 'Meeting', 'Open home', 'SMS'] }) +
          field('Note', 'note', { type: 'textarea', rows: 3, required: true }),
        onSubmit: async function (data) {
          await api('/crm_activities', {
            method: 'POST',
            body: JSON.stringify({ contact_id: Number(el.dataset.id), type: data.type, note: data.note }),
          });
          toast('Activity logged');
          rerender();
        },
      });
    },

    'add-note': function (el) {
      modal({
        title: 'Add a property note',
        submit: 'Save note',
        body: field('Note', 'notes', { type: 'textarea', rows: 4, placeholder: 'Access details, owner preferences, history…' }),
        onSubmit: async function (data) {
          await api('/properties/' + el.dataset.id, { method: 'PATCH', body: JSON.stringify({ notes: data.notes }) });
          toast('Note saved');
          rerender();
        },
      });
    },

    'rent-review': function (el) {
      const rent = Number(el.dataset.rent || 0);
      modal({
        title: 'Start a rent review',
        sub: 'Current rent ' + money(rent) + ' per week',
        submit: 'Record review',
        body: field('Proposed rent (A$ / week)', 'rent', { type: 'number', step: '1', value: Math.round(rent * 1.05), required: true }) +
          field('Basis', 'note', { type: 'textarea', rows: 2, value: 'Comparable leases in the suburb over the last 90 days.' }),
        onSubmit: async function (data) {
          await api('/tenancies/' + el.dataset.id, { method: 'PATCH', body: JSON.stringify({ rent_weekly: Number(data.rent) }) });
          toast('Rent review recorded at ' + money(data.rent) + ' per week');
          rerender();
        },
      });
    },

    'export-csv': function () {
      const tableEl = document.querySelector('#view table');
      if (!tableEl) return;
      const lines = Array.from(tableEl.querySelectorAll('tr')).map(function (tr) {
        return Array.from(tr.children).map(function (td) {
          return '"' + td.innerText.replace(/"/g, '""').trim() + '"';
        }).join(',');
      });
      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'propertymate-report.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast('CSV exported');
    },

    'reset-demo': function () {
      modal({
        title: 'Reset the demo workspace',
        sub: 'Every change you have made will be replaced with fresh demo data.',
        submit: 'Reset data',
        tone: 'danger',
        body: '<p class="lede">This rebuilds the rent roll, ledger, compliance register and CRM from the seeded dataset. It takes a few seconds.</p>',
        onSubmit: async function () {
          await api('/reset', { method: 'POST', body: '{}' });
          toast('Demo data reset');
          setTimeout(function () { location.reload(); }, 600);
        },
      });
    },
  });

  // ---------------------------------------------------------------- forms

  Object.assign(forms, {
    'repair-request': async function (data) {
      await api('/maintenance', {
        method: 'POST',
        body: JSON.stringify({
          property_id: Number(data.property_id),
          title: data.title,
          description: data.description,
          category: data.category,
          priority: data.priority,
        }),
      });
      toast('Repair request sent — a job has been opened for your property manager');
      P.render();
    },
  });
})();
