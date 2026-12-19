/* PropertyMate - operational screens */
(function () {
  'use strict';

  const P = window.PM;
  const { api, esc, fmt, icon, pill, label, table, card, stat, empty, modal, field, toast, donut, progress, tabs } = P;
  const screens = P.screens;
  const actions = P.actions;
  const forms = P.forms;

  // ---------------------------------------------------------------- helpers

  const money = (v) => fmt.money(v);
  const kv = (k, v) => '<div class="kv"><span>' + esc(k) + '</span><b>' + v + '</b></div>';
  const facts = (items) => '<div class="facts">' + items.map((it) => kv(it[0], it[1])).join('') + '</div>';

  function toolbar(left, right) {
    return '<div class="toolbar"><div class="toolbar-left">' + (left || '') + '</div><div class="toolbar-right">' + (right || '') + '</div></div>';
  }

  function chips(items, active, base) {
    const all = [{ value: '', label: 'All' }].concat(items);
    return '<div class="chips">' + all.map((it) => {
      const isActive = String(active || '') === String(it.value);
      const href = base + (it.value ? (base.indexOf('?') > -1 ? '&' : '?') + 'status=' + encodeURIComponent(it.value) : '');
      return '<a class="chip ' + (isActive ? 'active' : '') + '" href="' + href + '">' + esc(it.label) +
        (it.count !== undefined ? ' <b>' + it.count + '</b>' : '') + '</a>';
    }).join('') + '</div>';
  }

  function selectChips(items, active, base, param) {
    const key = param || 'filter';
    return '<div class="chips">' + items.map((it) => {
      const isActive = String(active || '') === String(it.value);
      const href = base + (it.value ? (base.indexOf('?') > -1 ? '&' : '?') + key + '=' + encodeURIComponent(it.value) : '');
      return '<a class="chip ' + (isActive ? 'active' : '') + '" href="' + href + '">' + esc(it.label) +
        (it.count !== undefined ? ' <b>' + it.count + '</b>' : '') + '</a>';
    }).join('') + '</div>';
  }

  function sectionHead(title, sub, right) {
    return '<div class="section-head"><div><h2>' + esc(title) + '</h2>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div>' + (right || '') + '</div>';
  }

  const riskPill = (band) => '<span class="pill ' + ({ Critical: 'red', High: 'amber', Watch: 'amber', Clear: 'green' }[band] || 'slate') + '">' + esc(band) + '</span>';

  function relatedTable(rel, key, cols, opts) {
    const group = rel[key];
    if (!group) return '';
    return table(cols, group.rows || [], opts);
  }

  function detailHeader(backHref, backLabel, title, sub, right, tags) {
    return '<div class="detail-head">' +
      '<a class="back" href="' + backHref + '">' + icon('chevron') + esc(backLabel) + '</a>' +
      '<div class="detail-title-row"><div><h2>' + esc(title) + '</h2><p>' + sub + '</p>' +
      (tags ? '<div class="tag-row">' + tags + '</div>' : '') + '</div>' +
      '<div class="page-actions">' + (right || '') + '</div></div></div>';
  }

  // ---------------------------------------------------------------- dashboard

  screens.dashboard = async function () {
    const d = await api('/dashboard');
    const k = d.kpis;
    const comp = d.compliance || {};
    const html =
      '<div class="kpi-grid four">' +
        stat('Weekly rent roll', money(k.weekly_rent), '<span class="up">' + money(k.annual_rent) + ' annualised</span>', { icon: 'cash' }) +
        stat('Arrears', money(k.arrears), '<b>' + k.arrears_tenancies + '</b> tenancies · ' + fmt.pct(k.arrears_pct) + ' of monthly rent', { icon: 'alert', tone: k.arrears > 0 ? 'warn' : '' }) +
        stat('Occupancy', fmt.pct(k.occupancy), k.occupied + ' of ' + k.properties + ' properties let · ' + k.vacant + ' vacant', { icon: 'home' }) +
        stat('Compliance overdue', String(k.compliance_overdue), k.compliance_due_soon + ' due in the next 30 days', { icon: 'shield', tone: k.compliance_overdue ? 'bad' : '' }) +
      '</div>' +

      '<div class="grid-main">' +
        card('Rent charged vs collected', P.barPair(d.trend), { sub: 'Last six months, rent ledger only', cls: 'span-2' }) +
        card('Compliance position', donut([
          { label: 'Current', value: comp.current || 0, color: '#0e7c5a' },
          { label: 'Due soon', value: comp.due_soon || 0, color: '#c98a1b' },
          { label: 'Overdue', value: comp.overdue || 0, color: '#b42318' },
        ], 'obligations tracked', comp.total || 0), { sub: 'Nine obligations per property' }) +
      '</div>' +

      '<div class="grid-main">' +
        card('Needs attention', d.upcoming.map((u) =>
          '<a class="attention-row" href="' + ({
            Inspection: '#/inspections', Compliance: '#/compliance', Task: '#/tasks',
          }[u.kind] || '#/tasks') + '">' +
          '<span class="kind">' + esc(u.kind) + '</span>' +
          '<span class="att-main"><b>' + esc(u.title) + '</b><small>' + esc(u.address || 'Portfolio') + (u.suburb ? ', ' + esc(u.suburb) : '') + '</small></span>' +
          '<span class="att-date ' + (u.due < P.state.boot.today ? 'late' : '') + '">' + fmt.date(u.due, 'short') + '</span></a>'
        ).join('') || empty('Nothing pressing', 'No inspections, certificates or tasks due in the next 30 days.'), { cls: 'span-2', actions: '<a class="btn ghost sm" href="#/tasks">All tasks</a>' }) +
        card('Arrears by risk', donut([
          { label: 'Critical', value: k.band_critical || 0, color: '#b42318' },
          { label: 'High', value: k.band_high || 0, color: '#d97706' },
          { label: 'Watch', value: k.band_watch || 0, color: '#ca8a04' },
        ], 'tenancies in arrears', (k.band_critical || 0) + (k.band_high || 0) + (k.band_watch || 0)), { sub: 'Scored out of 100', actions: '<a class="btn ghost sm" href="#/arrears">Workbench</a>' }) +
      '</div>' +

      '<div class="grid-main">' +
        card('Highest arrears', table([
          { key: 'address', label: 'Property', render: (v, r) => '<b>' + esc(v) + '</b><small class="block">' + esc(r.suburb) + '</small>' },
          { key: 'tenant_name', label: 'Tenant' },
          { key: 'balance', label: 'Outstanding', align: 'right', type: 'money' },
          { key: 'risk_band', label: 'Risk', render: (v) => riskPill(v) },
        ], d.top_arrears, { href: (r) => '#/tenancies/' + r.id, emptyTitle: 'No arrears', emptyText: 'Every tenancy is paid up.' }), { cls: 'span-2' }) +
        card('Portfolio by suburb', d.by_suburb.map((s) => {
          const max = Math.max.apply(null, d.by_suburb.map((x) => x.weekly)) || 1;
          return '<div class="suburb-row"><div><b>' + esc(s.suburb) + '</b><small>' + s.properties + ' properties</small></div>' +
            '<div class="suburb-bar"><i style="width:' + Math.round((s.weekly / max) * 100) + '%"></i></div>' +
            '<span class="num">' + money(s.weekly) + '</span></div>';
        }).join(''), { sub: 'Weekly rent under management' }) +
      '</div>' +

      '<div class="grid-main">' +
        card('Recent activity', d.recent.map((a) =>
          '<div class="activity-row"><div class="avatar sm">' + esc(fmt.initials(a.user)) + '</div>' +
          '<div><b>' + esc(a.action) + '</b><small>' + esc(a.detail) + '</small></div>' +
          '<span class="muted">' + fmt.date(a.at, 'short') + '</span></div>'
        ).join(''), { cls: 'span-2', actions: '<a class="btn ghost sm" href="#/audit">Audit log</a>' }) +
        card('Quick actions', '<div class="quick-grid">' +
          '<a class="quick" href="#/bills?status=pending">' + icon('file') + '<span>Approve bills</span><b>' + (P.state.boot.counts.open_tasks || 0) + '</b></a>' +
          '<a class="quick" href="#/applications?status=new">' + icon('users') + '<span>Screen applications</span><b>' + P.state.boot.counts.new_applications + '</b></a>' +
          '<a class="quick" href="#/reconciliation">' + icon('refresh') + '<span>Reconcile trust</span><b>' + P.state.boot.counts.unmatched + '</b></a>' +
          '<a class="quick" href="#/compliance">' + icon('shield') + '<span>Renew certificates</span><b>' + P.state.boot.counts.compliance_overdue + '</b></a>' +
        '</div>', { sub: 'What the office opens first' }) +
      '</div>';
    return { title: 'Dashboard', subtitle: 'Harbourline Property Co · ' + fmt.day(P.state.boot.today), html, after: null };
  };

  // ---------------------------------------------------------------- rent roll

  screens['rent-roll'] = async function (parts, query) {
    const suburb = query.get('suburb') || '';
    const data = await api('/rent-roll' + (suburb ? '?suburb=' + encodeURIComponent(suburb) : ''));
    const t = data.totals;
    const html =
      '<div class="kpi-grid four">' +
        stat('Properties let', String(t.properties), 'Under management', { icon: 'home' }) +
        stat('Weekly rent', money(t.weekly), money(t.annual) + ' per year', { icon: 'cash' }) +
        stat('Monthly rent', money(t.monthly), 'Gross, before fees', { icon: 'chart' }) +
        stat('Arrears in roll', money(t.arrears), 'Across the managed portfolio', { icon: 'alert', tone: 'warn' }) +
      '</div>' +
      toolbar(
        '<label class="select-wrap">' + icon('pin') +
          '<select class="select" data-select data-base="#/rent-roll" data-param="suburb" aria-label="Filter by suburb">' +
          '<option value="">All suburbs</option>' +
          t.suburbs.map((s) => '<option value="' + esc(s) + '"' + (s === suburb ? ' selected' : '') + '>' + esc(s) + '</option>').join('') +
          '</select></label>',
        '<a class="btn ghost" href="#/properties">All properties</a><a class="btn primary" href="#/tenancies">Open tenancies</a>'
      ) +
      '<div class="table-foot"><span>' + t.properties + ' tenancies · ' + money(t.weekly) + ' weekly · ' + money(t.annual) + ' annual</span><span class="muted">Rent roll valued at ' + money(t.weekly * 52 * 0.08 * 3) + ' (3.0× management fee)</span></div>' +
      table([
        { key: 'address', label: 'Property', render: (v, r) => '<b>' + esc(v) + '</b><small class="block">' + esc(r.suburb) + ' ' + esc(r.postcode || '') + '</small>' },
        { key: 'tenant_name', label: 'Tenant', render: (v) => esc(v || '—') },
        { key: 'rent_weekly', label: 'Rent / week', align: 'right', type: 'money' },
        { key: 'balance', label: 'Balance', align: 'right', render: (v) => Number(v) > 0 ? '<b class="neg">' + money(v) + '</b>' : '<span class="pos">Paid</span>' },
        { key: 'risk_band', label: 'Risk', render: (v) => v === 'Clear' ? pill('Clear', 'green') : riskPill(v) },
        { key: 'review_due', label: 'Rent review', render: (v, r) => fmt.date(v, 'short') + (r.review_in !== null && r.review_in !== undefined && r.review_in <= 60 ? '<small class="block warn-text">' + fmt.days(r.review_in) + '</small>' : '') },
        { key: 'compliance_overdue', label: 'Compliance', align: 'center', render: (v) => v ? '<span class="pill red">' + v + ' overdue</span>' : '<span class="pill green">Current</span>' },
        { key: 'manager_name', label: 'Manager' },
      ], data.rows, { href: (r) => '#/tenancies/' + r.id, emptyTitle: 'No tenancies', emptyText: 'Add a property to start the rent roll.' });
    return { title: 'Rent roll', subtitle: t.properties + ' tenancies · ' + money(t.weekly) + ' per week', html };
  };

  // ---------------------------------------------------------------- arrears

  screens.arrears = async function () {
    const d = await api('/arrears');
    const html =
      '<div class="kpi-grid four">' +
        stat('Outstanding rent', money(d.totals.value), d.totals.count + ' tenancies in arrears', { icon: 'alert', tone: 'bad' }) +
        stat('Critical', String(d.totals.critical), 'Scored 70 or above', { icon: 'alert', tone: 'bad' }) +
        stat('High', String(d.totals.high), 'Scored 40 to 69', { icon: 'clock', tone: 'warn' }) +
        stat('Watch', String(d.totals.watch), 'Scored under 40', { icon: 'clock' }) +
      '</div>' +
      card('Arrears scored by risk, not by days', table([
        { key: 'address', label: 'Property', render: (v, r) => '<b>' + esc(v) + '</b><small class="block">' + esc(r.suburb) + '</small>' },
        { key: 'tenant_name', label: 'Tenant', render: (v, r) => esc(v) + '<small class="block">' + esc(r.phone || '') + '</small>' },
        { key: 'weeks', label: 'Weeks behind', align: 'right', render: (v) => '<b>' + v + '</b>' },
        { key: 'balance', label: 'Outstanding', align: 'right', type: 'money' },
        { key: 'risk_score', label: 'Risk score', render: (v, r) => '<div class="risk-bar"><i class="' + (r.risk_band || '').toLowerCase() + '" style="width:' + (v || 0) + '%"></i></div><small class="muted">' + (v || 0) + '/100</small>' },
        { key: 'risk_band', label: 'Band', render: (v) => riskPill(v) },
        { key: 'last_payment', label: 'Last payment', render: (v, r) => v ? fmt.date(v, 'short') + '<small class="block muted">' + fmt.days(-(r.last_payment_days || 0)) + '</small>' : '<span class="neg">None on file</span>' },
        { key: 'manager_name', label: 'Manager' },
        { key: 'id', label: '', align: 'right', render: (v, r) => '<button class="btn sm" data-action="record-payment" data-id="' + r.id + '" data-balance="' + r.balance + '" data-rent="' + r.rent_weekly + '" data-address="' + esc(r.address) + '">Record payment</button>' },
      ], d.rows, { emptyTitle: 'No arrears', emptyText: 'Every tenancy is paid up. That is unusual — check the ledger.' }), {
        sub: 'A tenancy is scored out of 100 from weeks behind, the size of the balance and recent payment history. Work the list top to bottom.',
        actions: '<a class="btn ghost sm" href="#/reports/arrears-ageing">Arrears ageing</a>',
      });
    return { title: 'Arrears workbench', subtitle: money(d.totals.value) + ' across ' + d.totals.count + ' tenancies', html };
  };

  // ---------------------------------------------------------------- properties

  screens.properties = async function (parts, query) {
    const status = query.get('status') || '';
    const data = await api('/properties' + (status ? '?status=' + status : ''));
    const all = await api('/properties');
    const counts = {
      leased: all.rows.filter((r) => r.status === 'leased').length,
      vacant: all.rows.filter((r) => r.status === 'vacant').length,
    };
    const html =
      '<div class="kpi-grid four">' +
        stat('Properties', String(all.rows.length), 'Under management', { icon: 'building' }) +
        stat('Leased', String(counts.leased), 'Producing rent', { icon: 'home' }) +
        stat('Vacant', String(counts.vacant), 'Actively advertised', { icon: 'alert', tone: counts.vacant ? 'warn' : '' }) +
        stat('Compliance flags', String(all.rows.reduce((a, r) => a + (r.compliance_overdue || 0), 0)), 'Overdue obligations', { icon: 'shield', tone: 'bad' }) +
      '</div>' +
      toolbar(chips([{ value: 'leased', label: 'Leased', count: counts.leased }, { value: 'vacant', label: 'Vacant', count: counts.vacant }], status, '#/properties'),
        '<a class="btn ghost" href="#/rent-roll">Rent roll</a><a class="btn ghost" href="#/map">Map view</a>') +
      table([
        { key: 'address', label: 'Property', render: (v, r) => '<div class="prop-cell"><div class="prop-thumb" style="--h:' + (r.image_hue || 200) + '">' + icon('home') + '</div><div><b>' + esc(v) + '</b><small class="block">' + esc(r.suburb) + ' · ' + esc(r.type) + ' · ' + r.beds + ' bed</small></div></div>' },
        { key: 'owner_name', label: 'Owner' },
        { key: 'tenant_name', label: 'Tenant', render: (v) => v || '<span class="muted">—</span>' },
        { key: 'current_rent', label: 'Rent / week', align: 'right', render: (v) => v ? money(v) : '<span class="muted">' + money(P.state.boot.billing.price_per_property) + '</span>' },
        { key: 'display_status', label: 'Status', render: (v) => pill(v === 'Leased' ? 'leased' : 'vacant') },
        { key: 'compliance_overdue', label: 'Compliance', align: 'center', render: (v) => v ? '<span class="pill red">' + v + '</span>' : '<span class="pill green">Current</span>' },
        { key: 'open_jobs', label: 'Open jobs', align: 'center', render: (v) => v ? '<span class="pill amber">' + v + '</span>' : '<span class="muted">0</span>' },
      ], data.rows, { href: (r) => '#/properties/' + r.id, emptyTitle: 'No properties', emptyText: 'Nothing matches this filter.' });
    return { title: 'Properties', subtitle: all.rows.length + ' properties under management', html };
  };

  screens.properties_detail = async function (parts, query) {
    const id = parts[1];
    const tab = query.get('tab') || 'overview';
    const [data, rel] = await Promise.all([api('/properties/' + id), api('/properties/' + id + '/related')]);
    const p = data.rows[0];
    if (!p) throw new Error('Property not found');
    const r = rel.related;
    const t = (r.tenancies && r.tenancies.rows[0]) || null;
    const tabsList = [
      ['overview', 'Overview'], ['tenancy', 'Tenancy'], ['bills', 'Bills'], ['maintenance', 'Maintenance'],
      ['inspections', 'Inspections'], ['compliance', 'Compliance'], ['keys', 'Keys'], ['documents', 'Documents'],
    ];
    let body = '';
    if (tab === 'overview') {
      body = '<div class="grid-main"><div class="stack">' +
        card('About this property', '<p class="lede">' + esc(p.headline || '') + '</p>' +
          '<div class="feature-row">' + String(p.features || '').split(',').filter(Boolean).map((f) => '<span class="tag">' + esc(f.trim()) + '</span>').join('') + '</div>' +
          facts([['Type', esc(p.type)], ['Bedrooms', p.beds], ['Bathrooms', p.baths], ['Parking', p.cars], ['Land', p.land_size ? p.land_size + ' m²' : '—'], ['Manager', esc(p.manager_name || '')]]) +
          '<div class="divider"></div><h3 class="sub-head">Compliance snapshot</h3>' +
          table([
            { key: 'obligation', label: 'Obligation' },
            { key: 'next_due', label: 'Next due', type: 'date' },
            { key: 'status', label: 'Status', type: 'badge' },
            { key: 'certificate_no', label: 'Certificate', render: (v) => v ? esc(v) : '<span class="muted">On order</span>' },
          ], (r.compliance.rows || []).slice(0, 5), {})) +
        '</div><div class="stack">' +
          card('Ownership', facts([['Owner', '<a href="#/owners/' + p.owner_id + '">' + esc(p.owner_name) + '</a>'], ['Entity', esc(p.owner_entity || '—')], ['Manager', esc(p.manager_name || '—')], ['Managed since', fmt.date(p.listed_at)]]) +
            '<div class="divider"></div>' + kv('Portal code', '<code>' + esc(p.owner_portal_code || '—') + '</code>')) +
          card('Money', facts([['Weekly rent', money(t ? t.rent_weekly : p.rent_weekly)], ['Market rent', p.market_rent ? money(p.market_rent) : '—'], ['Annual', money((t ? t.rent_weekly : p.rent_weekly) * 52)], ['Bond held', money(t ? t.bond : 0)], ['Open jobs', String(p.open_jobs || 0)]]) +
            (t ? '<div class="divider"></div><a class="btn ghost block" href="#/tenancies/' + t.id + '">Open tenancy</a>' : '')) +
        '</div></div>';
    } else if (tab === 'tenancy') {
      body = t ? card('Current tenancy', facts([
        ['Tenant', '<a href="#/tenants/' + t.tenant_id + '">' + esc(t.tenant_name) + '</a>'],
        ['Rent', money(t.rent_weekly) + ' per week'], ['Bond', money(t.bond)],
        ['Start', fmt.date(t.start_date)], ['End', fmt.date(t.end_date)], ['Status', pill(t.status)],
        ['Manager', esc(t.manager_name || '')],
      ]), { actions: '<a class="btn sm" href="#/tenancies/' + t.id + '">Open tenancy</a>' })
        : card('Tenancy', empty('Property is vacant', 'Advertise the property from Leasing to start an application.')) +
        card('Leasing', (r.listings.rows || []).length ? table([
          { key: 'advertised_rent', label: 'Advertised', type: 'money' },
          { key: 'available_from', label: 'Available', type: 'date' },
          { key: 'status', label: 'Status', type: 'badge' },
          { key: 'views', label: 'Views', align: 'right' },
          { key: 'enquiries', label: 'Enquiries', align: 'right' },
          { key: 'application_count', label: 'Applications', align: 'right' },
        ], r.listings.rows, {}) : '');
    } else if (tab === 'bills') {
      body = card('Bills for this property', table([
        { key: 'invoice_date', label: 'Invoice', type: 'date' },
        { key: 'supplier', label: 'Supplier' },
        { key: 'category', label: 'Category' },
        { key: 'amount', label: 'Amount', align: 'right', type: 'money' },
        { key: 'status', label: 'Status', type: 'badge' },
      ], (r.bills.rows || []), { href: (x) => '#/bills/' + x.id, emptyTitle: 'No bills', emptyText: 'No supplier invoices for this property.' }));
    } else if (tab === 'maintenance') {
      body = card('Maintenance jobs', table([
        { key: 'title', label: 'Job' },
        { key: 'priority', label: 'Priority', render: (v) => pill(v) },
        { key: 'trade_name', label: 'Trade' },
        { key: 'reported_at', label: 'Reported', type: 'date' },
        { key: 'status', label: 'Status', type: 'badge' },
        { key: 'cost', label: 'Cost', align: 'right', type: 'money' },
      ], (r.maintenance.rows || []), { href: (x) => '#/maintenance/' + x.id, emptyTitle: 'No jobs', emptyText: 'Nothing open at this property.' }));
    } else if (tab === 'inspections') {
      body = card('Inspections', table([
        { key: 'type', label: 'Type' },
        { key: 'scheduled_for', label: 'Date', type: 'date' },
        { key: 'inspector', label: 'Inspector' },
        { key: 'status', label: 'Status', type: 'badge' },
        { key: 'score', label: 'Score', align: 'right', render: (v) => v ? v + '/100' : '—' },
      ], (r.inspections.rows || []), { emptyTitle: 'No inspections', emptyText: 'Book a routine inspection from the inspections screen.' }));
    } else if (tab === 'compliance') {
      body = card('Compliance register', table([
        { key: 'obligation', label: 'Obligation' },
        { key: 'last_completed', label: 'Last completed', type: 'date' },
        { key: 'next_due', label: 'Next due', type: 'date' },
        { key: 'certificate_no', label: 'Certificate' },
        { key: 'status', label: 'Status', type: 'badge' },
      ], (r.compliance.rows || []), { href: (x) => '#/compliance/' + x.id, emptyTitle: 'No obligations', emptyText: 'No compliance obligations recorded.' }));
    } else if (tab === 'keys') {
      body = card('Keys', table([
        { key: 'label', label: 'Key' },
        { key: 'type', label: 'Type' },
        { key: 'location', label: 'Location' },
        { key: 'holder', label: 'Holder' },
        { key: 'status', label: 'Status', type: 'badge' },
      ], (r.keys.rows || []), { emptyTitle: 'No keys', emptyText: 'No keys registered for this property.' }));
    } else if (tab === 'documents') {
      body = card('Documents', table([
        { key: 'name', label: 'Document' },
        { key: 'category', label: 'Category' },
        { key: 'uploaded_at', label: 'Uploaded', type: 'date' },
        { key: 'size_kb', label: 'Size', align: 'right', render: (v) => (v / 1024).toFixed(1) + ' MB' },
      ], (r.documents.rows || []), { emptyTitle: 'No documents', emptyText: 'Leases, certificates and reports appear here.' }));
    }
    const html = detailHeader('#/properties', 'Properties', p.address, esc(p.suburb) + ' ' + esc(p.postcode || '') + ' · ' + esc(p.type),
      '<a class="btn ghost" href="#/tenancies?property_id=' + p.id + '">Tenancies</a>' +
      '<button class="btn primary" data-action="add-note" data-id="' + p.id + '">Add note</button>',
      pill(p.display_status === 'Leased' ? 'leased' : 'vacant') + '<span class="tag">' + esc(p.owner_name || '') + '</span>' + '<span class="tag">' + esc(p.manager_name || '') + '</span>') +
      tabs(tabsList.map((x) => [x[0], '#/properties/' + p.id + '?tab=' + x[0], x[1]]), tab) + body;
    return { title: p.address, subtitle: p.suburb + ' · ' + p.type, html };
  };

  // ---------------------------------------------------------------- owners

  screens.owners = async function () {
    const data = await api('/owners');
    const html =
      '<div class="kpi-grid three">' +
        stat('Owners', String(data.rows.length), 'On the rent roll', { icon: 'briefcase' }) +
        stat('Weekly rent', money(data.rows.reduce((a, r) => a + (r.weekly_rent || 0), 0)), 'Under management', { icon: 'cash' }) +
        stat('Unopened statements', String(data.rows.reduce((a, r) => a + (r.unopened_statements || 0), 0)), 'Awaiting owner attention', { icon: 'download' }) +
      '</div>' +
      table([
        { key: 'name', label: 'Owner', render: (v, r) => '<b>' + esc(v) + '</b><small class="block">' + esc(r.entity) + '</small>' },
        { key: 'suburb', label: 'Suburb' },
        { key: 'property_count', label: 'Properties', align: 'right' },
        { key: 'weekly_rent', label: 'Weekly rent', align: 'right', type: 'money' },
        { key: 'phone', label: 'Phone' },
        { key: 'email', label: 'Email' },
        { key: 'unopened_statements', label: 'Statements', align: 'center', render: (v) => v ? '<span class="pill amber">' + v + ' to open</span>' : '<span class="pill green">Up to date</span>' },
        { key: 'portal_code', label: 'Portal', render: (v) => '<code class="small">' + esc(v) + '</code>' },
      ], data.rows, { href: (r) => '#/owners/' + r.id, emptyTitle: 'No owners' });
    return { title: 'Owners', subtitle: data.rows.length + ' owners on the rent roll', html };
  };

  screens.owners_detail = async function (parts) {
    const id = parts[1];
    const [data, rel] = await Promise.all([api('/owners/' + id), api('/owners/' + id + '/related')]);
    const o = data.rows[0];
    const r = rel.related;
    const html = detailHeader('#/owners', 'Owners', o.name, esc(o.entity) + ' · owner since ' + fmt.date(o.since),
      '<a class="btn ghost" href="#/statements?owner_id=' + o.id + '">Statements</a>' +
      '<a class="btn primary" href="#/portal/owner/' + o.portal_code + '">Owner portal</a>',
      '<span class="tag">' + o.property_count + ' properties</span><span class="tag">' + money(o.weekly_rent) + ' / week</span>') +
      '<div class="grid-main"><div class="stack">' +
        card('Contact and banking', facts([
          ['Email', '<a href="mailto:' + esc(o.email) + '">' + esc(o.email) + '</a>'],
          ['Phone', esc(o.phone)], ['ABN', esc(o.abn)], ['Address', esc(o.address + ', ' + o.suburb + ' ' + o.postcode)],
          ['Bank', esc(o.bank_name)], ['BSB / account', esc(o.bsb + ' · ' + o.account)],
          ['Portal code', '<code>' + esc(o.portal_code) + '</code>'],
        ]) + '<div class="divider"></div><p class="note">' + icon('file') + esc(o.notes || 'No notes.') + '</p>') +
        card('Properties', table([
          { key: 'address', label: 'Property', render: (v, x) => '<b>' + esc(v) + '</b><small class="block">' + esc(x.suburb) + '</small>' },
          { key: 'current_rent', label: 'Rent / week', align: 'right', type: 'money' },
          { key: 'status', label: 'Status', type: 'badge' },
          { key: 'tenant_name', label: 'Tenant' },
        ], r.properties.rows, { href: (x) => '#/properties/' + x.id, emptyTitle: 'No properties' })) +
      '</div><div class="stack">' +
        card('Statements', table([
          { key: 'period_start', label: 'Period', render: (v, x) => fmt.date(v, 'short') + ' – ' + fmt.date(x.period_end, 'short') },
          { key: 'net', label: 'Net', align: 'right', type: 'money' },
          { key: 'status', label: 'Status', type: 'badge' },
        ], r.statements.rows, { emptyTitle: 'No statements' })) +
        card('Owner payments', table([
          { key: 'period_end', label: 'Paid for', type: 'date' },
          { key: 'net', label: 'Net', align: 'right', type: 'money' },
          { key: 'status', label: 'Status', type: 'badge' },
        ], r.owner_payments.rows, { emptyTitle: 'No payments' })) +
      '</div></div>';
    return { title: o.name, subtitle: 'Owner detail', html };
  };

  // ---------------------------------------------------------------- tenancies

  screens.tenancies = async function (parts, query) {
    const status = query.get('status') || '';
    const data = await api('/tenancies' + (status ? '?status=' + status : ''));
    const all = await api('/tenancies');
    const active = all.rows.filter((r) => r.status === 'active').length;
    const ending = all.rows.filter((r) => r.status === 'ending').length;
    const html =
      '<div class="kpi-grid four">' +
        stat('Active tenancies', String(active), 'Fixed and periodic', { icon: 'file' }) +
        stat('Ending soon', String(ending), 'Inside 90 days', { icon: 'clock', tone: ending ? 'warn' : '' }) +
        stat('Weekly rent', money(all.rows.reduce((a, r) => a + (r.rent_weekly || 0), 0)), 'Across all tenancies', { icon: 'cash' }) +
        stat('Bond held', money(all.rows.reduce((a, r) => a + (r.bond || 0), 0)), 'Lodged with NSW Fair Trading', { icon: 'shield' }) +
      '</div>' +
      toolbar(chips([{ value: 'active', label: 'Active', count: active }, { value: 'ending', label: 'Ending', count: ending }], status, '#/tenancies'),
        '<a class="btn ghost" href="#/rent-reviews">Rent reviews</a><a class="btn primary" href="#/applications">Applications</a>') +
      table([
        { key: 'address', label: 'Property', render: (v, r) => '<b>' + esc(v) + '</b><small class="block">' + esc(r.suburb) + '</small>' },
        { key: 'tenant_name', label: 'Tenant', render: (v, r) => esc(v) + '<small class="block">' + esc(r.tenant_email || '') + '</small>' },
        { key: 'rent_weekly', label: 'Rent / week', align: 'right', type: 'money' },
        { key: 'balance', label: 'Balance', align: 'right', render: (v) => Number(v) > 0 ? '<b class="neg">' + money(v) + '</b>' : '<span class="pos">Paid</span>' },
        { key: 'start_date', label: 'Start', type: 'dateShort' },
        { key: 'end_date', label: 'End', render: (v, r) => fmt.date(v, 'short') + (r.days_to_end !== null && r.days_to_end <= 90 ? '<small class="block warn-text">' + fmt.days(r.days_to_end) + '</small>' : '') },
        { key: 'status', label: 'Status', type: 'badge' },
        { key: 'manager_name', label: 'Manager' },
      ], data.rows, { href: (r) => '#/tenancies/' + r.id, emptyTitle: 'No tenancies' });
    return { title: 'Tenancies', subtitle: all.rows.length + ' tenancies · ' + active + ' active', html };
  };

  screens.tenancies_detail = async function (parts) {
    const id = parts[1];
    const [data, rel] = await Promise.all([api('/tenancies/' + id), api('/tenancies/' + id + '/related')]);
    const t = data.rows[0];
    const r = rel.related;
    const ledger = (r.ledger.rows || []).slice().reverse();
    let bal = 0;
    ledger.forEach((row) => { bal += (row.debit || 0) - (row.credit || 0); row.running = bal; });
    const recent = ledger.slice(-14).reverse();
    const html = detailHeader('#/tenancies', 'Tenancies', t.address, esc(t.suburb) + ' · ' + esc(t.tenant_name),
      '<button class="btn primary" data-action="record-payment" data-id="' + t.id + '" data-balance="' + t.balance + '" data-rent="' + t.rent_weekly + '" data-address="' + esc(t.address) + '">Record payment</button>' +
      '<button class="btn ghost" data-action="rent-review" data-id="' + t.id + '" data-rent="' + t.rent_weekly + '">Rent review</button>',
      (t.status === 'ending' ? pill('ending') : pill('active')) +
      '<span class="tag">' + money(t.rent_weekly) + ' / week</span><span class="tag">Bond ' + money(t.bond) + '</span>') +
      '<div class="grid-main"><div class="stack">' +
        card('Ledger', table([
          { key: 'entry_date', label: 'Date', type: 'dateShort' },
          { key: 'description', label: 'Entry', render: (v, x) => esc(v) + (x.reference ? '<small class="block muted">' + esc(x.reference) + '</small>' : '') },
          { key: 'debit', label: 'Charge', align: 'right', render: (v) => v ? money(v) : '' },
          { key: 'credit', label: 'Payment', align: 'right', render: (v) => v ? '<span class="pos">' + money(v) + '</span>' : '' },
          { key: 'running', label: 'Balance', align: 'right', render: (v) => '<b class="' + (v > 0 ? 'neg' : 'pos') + '">' + money(v) + '</b>' },
        ], recent, { emptyTitle: 'No ledger entries' }), {
          actions: '<a class="btn ghost sm" href="#/ledger?tenancy_id=' + t.id + '">Full ledger</a>',
          sub: 'Newest first. Balance is the running position after each entry.',
        }) +
        card('Rent reviews', table([
          { key: 'current_rent', label: 'Current', align: 'right', type: 'money' },
          { key: 'proposed_rent', label: 'Proposed', align: 'right', type: 'money' },
          { key: 'market_median', label: 'Suburb median', align: 'right', type: 'money' },
          { key: 'due_date', label: 'Due', type: 'date' },
          { key: 'status', label: 'Status', type: 'badge' },
        ], r.rent_reviews.rows, { emptyTitle: 'No review scheduled', emptyText: 'No rent review is recorded for this tenancy.' })) +
      '</div><div class="stack">' +
        card('Money position', '<div class="big-balance ' + (t.balance > 0 ? 'owed' : 'clear') + '"><span>' + (t.balance > 0 ? 'Outstanding' : 'Balance') + '</span><b>' + money(t.balance) + '</b>' +
          '<small>' + (t.arrears_weeks ? t.arrears_weeks + ' weeks behind · ' : '') + 'scored ' + (t.risk_score || 0) + '/100 ' + esc(t.risk_band || 'Clear') + '</small></div>' +
          P.progress(Math.min(100, t.risk_score || 0), (t.risk_band || '').toLowerCase()) +
          facts([['Weekly rent', money(t.rent_weekly)], ['Bond', money(t.bond)], ['Bond lodged', fmt.date(t.bond_lodged)], ['Pay frequency', esc(t.pay_frequency)]]) +
          '<div class="divider"></div><a class="btn ghost block" href="#/ledger?tenancy_id=' + t.id + '">Open full ledger</a>') +
        card('Lease', facts([
          ['Start', fmt.date(t.start_date)], ['End', fmt.date(t.end_date)], ['Type', esc(t.lease_type)],
          ['Status', pill(t.status)], ['Manager', esc(t.manager_name || '')],
          ['Tenant', '<a href="#/tenants/' + t.tenant_id + '">' + esc(t.tenant_name) + '</a>'],
        ]) + '<div class="divider"></div>' + kv('Property', '<a href="#/properties/' + t.property_id + '">' + esc(t.address) + '</a>')) +
        card('Inspections', table([
          { key: 'type', label: 'Type' },
          { key: 'scheduled_for', label: 'Date', type: 'dateShort' },
          { key: 'status', label: 'Status', type: 'badge' },
        ], r.inspections.rows.slice(0, 5), { emptyTitle: 'None booked' })) +
      '</div></div>';
    return { title: t.address, subtitle: 'Tenancy · ' + t.tenant_name, html };
  };

  // ---------------------------------------------------------------- tenants

  screens.tenants = async function (parts, query) {
    const data = await api('/tenants');
    const html = '<div class="kpi-grid three">' +
      stat('Tenants', String(data.rows.length), 'Current and past', { icon: 'users' }) +
      stat('With a tenancy', String(data.rows.filter((r) => r.tenancy_id).length), 'Currently in a property', { icon: 'home' }) +
      stat('Portal enabled', String(data.rows.filter((r) => r.portal_code).length), 'Can log in and report repairs', { icon: 'external' }) +
      '</div>' +
      table([
        { key: 'name', label: 'Tenant', render: (v, r) => '<div class="person"><div class="avatar sm">' + esc(fmt.initials(v)) + '</div><div><b>' + esc(v) + '</b><small class="block">' + esc(r.email) + '</small></div></div>' },
        { key: 'phone', label: 'Phone' },
        { key: 'address', label: 'Current property', render: (v, r) => v ? '<a href="#/properties/' + r.property_id + '">' + esc(v) + '</a><small class="block">' + esc(r.suburb) + '</small>' : '<span class="muted">No current tenancy</span>' },
        { key: 'rent_weekly', label: 'Rent / week', align: 'right', type: 'money' },
        { key: 'end_date', label: 'Lease ends', type: 'dateShort' },
        { key: 'portal_code', label: 'Portal', render: (v) => '<code class="small">' + esc(v) + '</code>' },
      ], data.rows, { href: (r) => '#/tenants/' + r.id, emptyTitle: 'No tenants' });
    return { title: 'Tenants', subtitle: data.rows.length + ' tenant records', html };
  };

  screens.tenants_detail = async function (parts) {
    const id = parts[1];
    const data = await api('/tenants/' + id);
    const t = data.rows[0];
    const tenancies = await api('/tenancies?');
    const tenancy = tenancies.rows.find((x) => x.tenant_id === t.id);
    const ledger = tenancy ? await api('/ledger?tenancy_id=' + tenancy.id) : { rows: [] };
    const html = detailHeader('#/tenants', 'Tenants', t.name, esc(t.email) + ' · ' + esc(t.phone),
      (tenancy ? '<a class="btn ghost" href="#/tenancies/' + tenancy.id + '">Open tenancy</a>' : '') +
      (t.portal_code ? '<a class="btn primary" href="#/portal/tenant/' + t.portal_code + '">Tenant portal</a>' : ''),
      (tenancy ? pill(tenancy.status) : '<span class="tag">No current tenancy</span>')) +
      '<div class="grid-main"><div class="stack">' +
        card('Contact', facts([['Email', '<a href="mailto:' + esc(t.email) + '">' + esc(t.email) + '</a>'], ['Phone', esc(t.phone)],
          ['ID', esc(t.id_type) + ' · ' + esc(t.id_number)], ['Emergency', esc(t.emergency_name) + ' · ' + esc(t.emergency_phone)],
          ['Tenant since', fmt.date(t.since)], ['Portal code', '<code>' + esc(t.portal_code) + '</code>']])) +
        (tenancy ? card('Current tenancy', facts([['Property', '<a href="#/properties/' + tenancy.property_id + '">' + esc(tenancy.address) + '</a>'],
          ['Rent', money(tenancy.rent_weekly) + ' / week'], ['Balance', '<b class="' + (tenancy.balance > 0 ? 'neg' : 'pos') + '">' + money(tenancy.balance) + '</b>'],
          ['Lease', fmt.date(tenancy.start_date) + ' – ' + fmt.date(tenancy.end_date)], ['Manager', esc(tenancy.manager_name || '')]]),
          { actions: '<button class="btn sm" data-action="record-payment" data-id="' + tenancy.id + '" data-balance="' + tenancy.balance + '" data-rent="' + tenancy.rent_weekly + '" data-address="' + esc(tenancy.address) + '">Record payment</button>' }) : '') +
      '</div><div class="stack">' +
        card('Ledger history', table([
          { key: 'entry_date', label: 'Date', type: 'dateShort' },
          { key: 'description', label: 'Entry' },
          { key: 'debit', label: 'Charge', align: 'right', render: (v) => v ? money(v) : '' },
          { key: 'credit', label: 'Paid', align: 'right', render: (v) => v ? '<span class="pos">' + money(v) + '</span>' : '' },
        ], ledger.rows.slice(0, 10), { emptyTitle: 'No ledger' })) +
      '</div></div>';
    return { title: t.name, subtitle: 'Tenant detail', html };
  };

  // ---------------------------------------------------------------- ledger

  screens.ledger = async function (parts, query) {
    const tenancyId = query.get('tenancy_id') || '';
    const type = query.get('type') || '';
    let path = '/ledger' + P.queryString({ tenancy_id: tenancyId, type: type });
    const data = await api(path);
    const totals = data.rows.reduce((acc, r) => { acc.debit += r.debit || 0; acc.credit += r.credit || 0; return acc; }, { debit: 0, credit: 0 });
    const html =
      '<div class="kpi-grid three">' +
        stat('Charges', money(totals.debit), data.rows.length + ' ledger entries', { icon: 'file' }) +
        stat('Receipts', money(totals.credit), 'Rent, water and other receipts', { icon: 'cash' }) +
        stat('Balance', money(totals.debit - totals.credit), 'Outstanding across this view', { icon: 'chart', tone: totals.debit - totals.credit > 0 ? 'warn' : '' }) +
      '</div>' +
      toolbar(selectChips([
        { value: 'rent', label: 'Rent' }, { value: 'water', label: 'Water' }, { value: 'fee', label: 'Fees' },
      ], type, '#/ledger' + (tenancyId ? '?tenancy_id=' + tenancyId : ''), 'type'),
        '<a class="btn ghost" href="#/reconciliation">Reconciliation</a>') +
      table([
        { key: 'entry_date', label: 'Date', type: 'dateShort' },
        { key: 'address', label: 'Property', render: (v, r) => '<b>' + esc(v) + '</b><small class="block">' + esc(r.suburb) + '</small>' },
        { key: 'tenant_name', label: 'Tenant' },
        { key: 'description', label: 'Entry', render: (v, r) => esc(v) + (r.reference ? '<small class="block muted">' + esc(r.reference) + '</small>' : '') },
        { key: 'type', label: 'Type', render: (v) => '<span class="tag">' + esc(v) + '</span>' },
        { key: 'debit', label: 'Charge', align: 'right', render: (v) => v ? money(v) : '' },
        { key: 'credit', label: 'Receipt', align: 'right', render: (v) => v ? '<span class="pos">' + money(v) + '</span>' : '' },
        { key: 'method', label: 'Method' },
      ], data.rows.slice(0, 200), { emptyTitle: 'No entries', emptyText: 'The trust ledger is empty for this filter.' });
    return { title: 'Rent ledger', subtitle: 'Trust account ledger · ' + data.rows.length + ' entries', html };
  };

  // ---------------------------------------------------------------- rent reviews

  screens['rent-reviews'] = async function () {
    const data = await api('/rent_reviews');
    const rows = data.rows.map((r) => Object.assign({}, r, { gain: Math.round((r.proposed_rent - r.current_rent) * 52) }));
    const html = '<div class="kpi-grid three">' +
      stat('Reviews in the next 90 days', String(data.rows.filter((r) => r.status !== 'Complete').length), 'Scheduled or due', { icon: 'chart' }) +
      stat('Uplift on the table', money(rows.reduce((a, r) => a + (r.status !== 'Complete' ? r.gain : 0), 0)), 'Annualised if all proceed', { icon: 'cash' }) +
      stat('Under market', String(rows.filter((r) => r.current_rent < r.market_median * 0.97).length), 'Below the suburb median', { icon: 'alert', tone: 'warn' }) +
      '</div>' +
      table([
        { key: 'address', label: 'Property', render: (v, r) => '<b>' + esc(v) + '</b><small class="block">' + esc(r.suburb) + '</small>' },
        { key: 'tenant_name', label: 'Tenant' },
        { key: 'current_rent', label: 'Current', align: 'right', type: 'money' },
        { key: 'proposed_rent', label: 'Proposed', align: 'right', type: 'money' },
        { key: 'market_median', label: 'Median', align: 'right', type: 'money', render: (v) => v ? money(v) : '—' },
        { key: 'due_date', label: 'Due', type: 'date' },
        { key: 'status', label: 'Status', type: 'badge' },
        { key: 'id', label: '', align: 'right', render: (v, r) => r.status === 'Complete' ? '<span class="muted">Done</span>' : '<button class="btn sm" data-action="complete-review" data-id="' + r.id + '">Mark complete</button>' },
      ], rows, { emptyTitle: 'No rent reviews', emptyText: 'Reviews appear here 120 days before they fall due.' });
    return { title: 'Rent reviews', subtitle: 'Under-market detection and the review pipeline', html };
  };

  // ---------------------------------------------------------------- bills

  screens.bills = async function (parts, query) {
    const status = query.get('status') || '';
    const data = await api('/bills' + (status ? '?status=' + status : ''));
    const all = await api('/bills');
    const counts = {};
    all.rows.forEach((r) => { counts[r.status] = (counts[r.status] || 0) + 1; });
    const pending = all.rows.filter((r) => r.status === 'pending');
    const html = '<div class="kpi-grid four">' +
      stat('Awaiting approval', String(pending.length), money(pending.reduce((a, r) => a + r.amount, 0)) + ' held', { icon: 'clock', tone: pending.length ? 'warn' : '' }) +
      stat('Approved, ready to pay', money(all.rows.filter((r) => r.status === 'approved').reduce((a, r) => a + r.amount, 0)), 'Owner has signed off', { icon: 'check' }) +
      stat('Paid', money(all.rows.filter((r) => r.status === 'paid').reduce((a, r) => a + r.amount, 0)), 'Settled to suppliers', { icon: 'cash' }) +
      stat('Rejected', String(counts.rejected || 0), 'Declined by owners', { icon: 'x' }) +
      '</div>' +
      toolbar(chips([{ value: 'pending', label: 'Pending', count: counts.pending || 0 }, { value: 'approved', label: 'Approved', count: counts.approved || 0 }, { value: 'paid', label: 'Paid', count: counts.paid || 0 }, { value: 'rejected', label: 'Rejected', count: counts.rejected || 0 }], status, '#/bills'),
        '<span class="approval-note">' + icon('shield') + ' Nothing is paid until an owner approves.</span>') +
      table([
        { key: 'supplier', label: 'Supplier', render: (v, r) => '<b>' + esc(v) + '</b><small class="block">' + esc(r.reference) + '</small>' },
        { key: 'address', label: 'Property', render: (v, r) => esc(v) + '<small class="block">' + esc(r.suburb) + '</small>' },
        { key: 'category', label: 'Category' },
        { key: 'amount', label: 'Amount', align: 'right', type: 'money2' },
        { key: 'invoice_date', label: 'Invoice', type: 'dateShort' },
        { key: 'due_date', label: 'Due', render: (v, r) => fmt.date(v, 'short') + (r.days_overdue > 0 ? '<small class="block neg">' + r.days_overdue + ' days late</small>' : '') },
        { key: 'status', label: 'Status', type: 'badge' },
        { key: 'id', label: '', align: 'right', render: (v, r) => r.status === 'pending'
          ? '<button class="btn sm" data-action="approve-bill" data-id="' + r.id + '">Approve</button> <button class="btn sm ghost" data-action="reject-bill" data-id="' + r.id + '">Reject</button>'
          : '<a class="btn sm ghost" href="#/bills/' + r.id + '">View</a>' },
      ], data.rows, { href: (r) => (r.status === 'pending' ? '' : '#/bills/' + r.id), emptyTitle: 'No bills', emptyText: 'No invoices match this filter.' });
    return { title: 'Bills & approvals', subtitle: 'Every supplier invoice needs an owner decision before payment', html };
  };

  screens.bills_detail = async function (parts) {
    const data = await api('/bills/' + parts[1]);
    const b = data.rows[0];
    const html = detailHeader('#/bills', 'Bills', b.supplier, esc(b.description),
      (b.status === 'pending' ? '<button class="btn primary" data-action="approve-bill" data-id="' + b.id + '">Approve</button>' +
        '<button class="btn ghost" data-action="reject-bill" data-id="' + b.id + '">Reject</button>' : ''),
      pill(b.status) + '<span class="tag">' + money(b.amount) + '</span>') +
      '<div class="grid-main"><div class="stack">' +
        card('Invoice', facts([
          ['Supplier', esc(b.supplier)], ['Reference', esc(b.reference)], ['Category', esc(b.category)],
          ['Invoice date', fmt.date(b.invoice_date)], ['Due', fmt.date(b.due_date)],
          ['Amount', money(b.amount)], ['GST', money(b.gst)],
          ['Property', '<a href="#/properties/' + b.property_id + '">' + esc(b.address) + '</a>'],
          ['Owner', '<a href="#/owners/' + b.owner_id + '">' + esc(b.owner_name) + '</a>'],
        ])) +
        card('Approval trail', '<ol class="timeline"><li class="done"><b>Submitted by ' + esc(b.submitted_by) + '</b><small>' + fmt.date(b.invoice_date) + '</small></li>' +
          '<li class="' + (b.status === 'pending' ? 'current' : 'done') + '"><b>Owner approval requested</b><small>' + esc(b.owner_name) + ' · ' + (b.status === 'pending' ? 'waiting' : 'approved') + '</small></li>' +
          '<li class="' + (b.status === 'approved' || b.status === 'paid' ? 'done' : '') + '"><b>Approved</b><small>' + (b.approved_by ? esc(b.approved_by) + ' · ' + fmt.date(b.approved_at) : 'Not yet') + '</small></li>' +
          '<li class="' + (b.status === 'paid' ? 'done' : '') + '"><b>Paid</b><small>' + (b.status === 'paid' ? 'Settled from trust' : 'On approval') + '</small></li></ol>') +
      '</div><div class="stack">' +
        card('Decision', '<div class="decision ' + b.status + '"><b>' + label(b.status) + '</b><p>' +
          (b.status === 'pending' ? 'This invoice is held until the owner approves it. No money moves.' :
            b.status === 'approved' ? 'Approved and queued for the next payment run.' :
              b.status === 'paid' ? 'Paid from the trust account and reconciled.' : 'Rejected. The supplier has been notified.') + '</p></div>') +
      '</div></div>';
    return { title: b.supplier, subtitle: 'Bill · ' + money(b.amount), html };
  };

  // ---------------------------------------------------------------- owner payments & statements

  screens['owner-payments'] = async function () {
    const data = await api('/owner_payments');
    const scheduled = data.rows.filter((r) => r.status === 'scheduled');
    const html = '<div class="kpi-grid three">' +
      stat('Scheduled', money(scheduled.reduce((a, r) => a + r.net, 0)), scheduled.length + ' payments queued', { icon: 'clock', tone: 'warn' }) +
      stat('Paid this cycle', money(data.rows.filter((r) => r.status === 'paid').reduce((a, r) => a + r.net, 0)), 'Settled to owners', { icon: 'check' }) +
      stat('Management fees', money(data.rows.reduce((a, r) => a + r.fees, 0)), 'Included in the figures above', { icon: 'cash' }) +
      '</div>' +
      table([
        { key: 'owner_name', label: 'Owner', render: (v, r) => '<b>' + esc(v) + '</b><small class="block">' + esc(r.owner_entity) + '</small>' },
        { key: 'period_start', label: 'Period', render: (v, r) => fmt.date(v, 'short') + ' – ' + fmt.date(r.period_end, 'short') },
        { key: 'gross', label: 'Gross', align: 'right', type: 'money' },
        { key: 'fees', label: 'Fees', align: 'right', type: 'money' },
        { key: 'net', label: 'Net to owner', align: 'right', render: (v) => '<b>' + money(v) + '</b>' },
        { key: 'status', label: 'Status', type: 'badge' },
        { key: 'id', label: '', align: 'right', render: (v, r) => r.status === 'scheduled' ? '<button class="btn sm" data-action="pay-owner" data-id="' + r.id + '">Pay now</button>' : '<span class="muted">' + fmt.date(r.paid_at, 'short') + '</span>' },
      ], data.rows, { emptyTitle: 'No owner payments' });
    return { title: 'Owner payments', subtitle: 'Monthly settlement of rent collected, less fees', html };
  };

  screens.statements = async function (parts, query) {
    const ownerId = query.get('owner_id') || '';
    const data = await api('/statements' + P.queryString({ owner_id: ownerId }));
    const html = '<div class="kpi-grid three">' +
      stat('Issued', String(data.rows.filter((r) => r.status === 'issued').length), 'Waiting to be opened', { icon: 'download' }) +
      stat('Opened', String(data.rows.filter((r) => r.status === 'opened').length), 'Owner has reviewed', { icon: 'check' }) +
      stat('Net distributed', money(data.rows.reduce((a, r) => a + r.net, 0)), 'Across the periods shown', { icon: 'cash' }) +
      '</div>' +
      table([
        { key: 'owner_name', label: 'Owner', render: (v, r) => '<b>' + esc(v) + '</b><small class="block">' + esc(r.owner_entity) + '</small>' },
        { key: 'period_start', label: 'Period', render: (v, r) => fmt.date(v, 'short') + ' – ' + fmt.date(r.period_end, 'short') },
        { key: 'gross', label: 'Gross', align: 'right', type: 'money' },
        { key: 'fees', label: 'Fees', align: 'right', type: 'money' },
        { key: 'net', label: 'Net', align: 'right', type: 'money' },
        { key: 'issued_at', label: 'Issued', type: 'dateShort' },
        { key: 'status', label: 'Status', type: 'badge' },
        { key: 'id', label: '', align: 'right', render: (v, r) => r.status === 'issued' ? '<button class="btn sm ghost" data-action="issue-statement" data-id="' + r.id + '">Resend</button>' : '<span class="muted">Opened</span>' },
      ], data.rows, { emptyTitle: 'No statements', emptyText: 'Statements are generated on the third business day.' });
    return { title: 'Statements', subtitle: 'Owner statements issued from the trust ledger', html };
  };

  // ---------------------------------------------------------------- reconciliation

  screens.reconciliation = async function (parts, query) {
    const status = query.get('status') || 'unmatched';
    const data = await api('/bank_txns' + (status ? '?status=' + status : ''));
    const all = await api('/bank_txns');
    const unmatched = all.rows.filter((r) => r.status === 'unmatched');
    const html = '<div class="kpi-grid four">' +
      stat('Unmatched', String(unmatched.length), money(unmatched.reduce((a, r) => a + r.amount, 0)) + ' to reconcile', { icon: 'alert', tone: unmatched.length ? 'bad' : '' }) +
      stat('Matched', String(all.rows.filter((r) => r.status === 'matched').length), 'Trust entries reconciled', { icon: 'check' }) +
      stat('Trust account', '062-000 · 1092 8841', 'Harbourline trust account', { icon: 'briefcase' }) +
      stat('Last reconciled', fmt.day(P.state.boot.today), 'Daily at 7am automation', { icon: 'clock' }) +
      '</div>' +
      toolbar(chips([{ value: 'unmatched', label: 'Unmatched', count: unmatched.length }, { value: 'matched', label: 'Matched', count: all.rows.filter((r) => r.status === 'matched').length }], status, '#/reconciliation'),
        '<button class="btn ghost" data-action="reconcile-all">Mark all matched</button>') +
      table([
        { key: 'txn_date', label: 'Date', type: 'dateShort' },
        { key: 'description', label: 'Bank description' },
        { key: 'direction', label: 'Direction', render: (v) => '<span class="tag">' + esc(v) + '</span>' },
        { key: 'amount', label: 'Amount', align: 'right', render: (v, r) => '<b class="' + (r.direction === 'credit' ? 'pos' : '') + '">' + money(v) + '</b>' },
        { key: 'match_type', label: 'Matched to', render: (v) => v ? '<span class="tag">' + esc(v) + '</span>' : '<span class="muted">—</span>' },
        { key: 'status', label: 'Status', type: 'badge' },
        { key: 'id', label: '', align: 'right', render: (v, r) => r.status === 'unmatched'
          ? '<button class="btn sm" data-action="match-txn" data-id="' + r.id + '">Match</button>'
          : '<button class="btn sm ghost" data-action="unmatch-txn" data-id="' + r.id + '">Unmatch</button>' },
      ], data.rows, { emptyTitle: 'Nothing to reconcile', emptyText: 'Every bank transaction is matched.' });
    return { title: 'Reconciliation', subtitle: 'Trust account bank transactions against the rent ledger', html };
  };

  // ---------------------------------------------------------------- maintenance

  screens.maintenance = async function (parts, query) {
    const status = query.get('status') || '';
    const data = await api('/maintenance' + (status ? '?status=' + status : ''));
    const all = await api('/maintenance');
    const open = all.rows.filter((r) => !['completed', 'rejected'].includes(r.status));
    const counts = {};
    all.rows.forEach((r) => { counts[r.status] = (counts[r.status] || 0) + 1; });
    const html = '<div class="kpi-grid four">' +
      stat('Open jobs', String(open.length), money(open.reduce((a, r) => a + (r.cost || 0), 0)) + ' committed', { icon: 'wrench' }) +
      stat('Urgent', String(open.filter((r) => r.priority === 'Urgent' || r.priority === 'High').length), 'Needs a trade today', { icon: 'alert', tone: 'bad' }) +
      stat('In progress', String(counts.in_progress || 0), 'Trade on site', { icon: 'clock' }) +
      stat('Completed', String(counts.completed || 0), 'Closed and invoiced', { icon: 'check' }) +
      '</div>' +
      toolbar(chips([{ value: 'reported', label: 'Reported', count: counts.reported || 0 }, { value: 'quoted', label: 'Quoted', count: counts.quoted || 0 },
        { value: 'approved', label: 'Approved', count: counts.approved || 0 }, { value: 'scheduled', label: 'Scheduled', count: counts.scheduled || 0 },
        { value: 'in_progress', label: 'In progress', count: counts.in_progress || 0 }, { value: 'completed', label: 'Completed', count: counts.completed || 0 }], status, '#/maintenance'),
        '<a class="btn ghost" href="#/trades">Trades</a>') +
      table([
        { key: 'title', label: 'Job', render: (v, r) => '<b>' + esc(v) + '</b><small class="block">' + esc(r.category) + '</small>' },
        { key: 'address', label: 'Property', render: (v, r) => esc(v) + '<small class="block">' + esc(r.suburb) + '</small>' },
        { key: 'priority', label: 'Priority', render: (v) => pill(v) },
        { key: 'trade_name', label: 'Trade', render: (v) => v ? esc(v) : '<span class="muted">Not assigned</span>' },
        { key: 'reported_at', label: 'Reported', render: (v) => fmt.date(v, 'short') },
        { key: 'cost', label: 'Cost', align: 'right', render: (v) => v ? money(v) : '—' },
        { key: 'status', label: 'Status', type: 'badge' },
        { key: 'id', label: '', align: 'right', render: (v, r) => '<button class="btn sm ghost" data-action="job-status" data-id="' + r.id + '" data-status="' + r.status + '" data-title="' + esc(r.title) + '">Update</button>' },
      ], data.rows, { href: (r) => '#/maintenance/' + r.id, emptyTitle: 'No jobs', emptyText: 'No maintenance matches this filter.' });
    return { title: 'Maintenance', subtitle: open.length + ' open jobs · ' + money(open.reduce((a, r) => a + (r.cost || 0), 0)) + ' committed', html };
  };

  screens.maintenance_detail = async function (parts) {
    const data = await api('/maintenance/' + parts[1]);
    const m = data.rows[0];
    const html = detailHeader('#/maintenance', 'Maintenance', m.title, esc(m.description),
      '<button class="btn primary" data-action="job-status" data-id="' + m.id + '" data-status="' + m.status + '" data-title="' + esc(m.title) + '">Update status</button>',
      pill(m.status) + '<span class="tag">' + esc(m.priority) + '</span><span class="tag">' + money(m.cost) + '</span>') +
      '<div class="grid-main"><div class="stack">' +
        card('Job', facts([
          ['Property', '<a href="#/properties/' + m.property_id + '">' + esc(m.address) + '</a>'],
          ['Tenant', esc(m.tenant_name || '—')], ['Category', esc(m.category)], ['Priority', esc(m.priority)],
          ['Reported', fmt.date(m.reported_at)], ['Scheduled', fmt.date(m.scheduled_for)],
          ['Trade', esc(m.trade_name || 'Not assigned')], ['Cost', money(m.cost)],
          ['Approved by', esc(m.approved_by || 'Pending owner approval')],
        ])) +
        card('Timeline', '<ol class="timeline">' +
          ['Reported', 'Triage and priority', 'Owner approval', 'Trade scheduled', 'Work complete'].map((step, i) => {
            const order = ['reported', 'quoted', 'approved', 'scheduled', 'in_progress', 'completed'];
            const idx = order.indexOf(m.status);
            return '<li class="' + (i < idx ? 'done' : i === idx ? 'current' : '') + '"><b>' + step + '</b><small>' + (i <= idx ? 'done' : 'waiting') + '</small></li>';
          }).join('') + '</ol>') +
      '</div><div class="stack">' +
        card('Property contact', facts([['Owner', esc(m.owner_name || '')], ['Tenant', esc(m.tenant_name || '')]])) +
        card('Next step', '<p class="lede">' + esc(m.status === 'completed' ? 'Job closed. Invoice reconciled.' : 'Assign a trade, confirm access and keep the owner inside their approval limit.') + '</p>') +
      '</div></div>';
    return { title: m.title, subtitle: m.address, html };
  };

  screens.trades = async function () {
    const data = await api('/trades');
    const html = '<div class="kpi-grid three">' +
      stat('Trades on panel', String(data.rows.length), 'Insured and rated', { icon: 'briefcase' }) +
      stat('Open jobs', String(data.rows.reduce((a, r) => a + (r.open_jobs || 0), 0)), 'Allocated across the panel', { icon: 'wrench' }) +
      stat('Average rating', (data.rows.reduce((a, r) => a + r.rating, 0) / data.rows.length).toFixed(1) + ' / 5', 'From completed jobs', { icon: 'sparkle' }) +
      '</div>' +
      table([
        { key: 'name', label: 'Trade', render: (v, r) => '<b>' + esc(v) + '</b><small class="block">' + esc(r.trade) + '</small>' },
        { key: 'rating', label: 'Rating', render: (v) => '<span class="stars">' + '★'.repeat(Math.round(v)) + '<i>' + '★'.repeat(5 - Math.round(v)) + '</i></span> ' + v.toFixed(1) },
        { key: 'jobs_count', label: 'Lifetime jobs', align: 'right' },
        { key: 'open_jobs', label: 'Open now', align: 'right', render: (v) => v ? '<span class="pill amber">' + v + '</span>' : '0' },
        { key: 'avg_cost', label: 'Avg cost', align: 'right', type: 'money' },
        { key: 'insurance_expiry', label: 'Insurance', render: (v) => { const d = Math.round((new Date(v) - new Date(P.state.boot.today)) / 86400000); return fmt.date(v) + (d < 30 ? '<small class="block neg">' + (d < 0 ? 'expired' : 'expires in ' + d + ' days') + '</small>' : ''); } },
        { key: 'phone', label: 'Phone' },
      ], data.rows, { emptyTitle: 'No trades' });
    return { title: 'Trades', subtitle: 'Panel of plumbers, electricians and compliance providers', html };
  };

  // ---------------------------------------------------------------- inspections

  screens.inspections = async function (parts, query) {
    const status = query.get('status') || '';
    const type = query.get('type') || '';
    const data = await api('/inspections' + P.queryString({ status: status, type: type }));
    const all = await api('/inspections');
    const counts = {};
    all.rows.forEach((r) => { counts[r.type] = (counts[r.type] || 0) + 1; });
    const html = '<div class="kpi-grid four">' +
      stat('Scheduled', String(all.rows.filter((r) => r.status === 'scheduled').length), 'Next 14 days and beyond', { icon: 'calendar' }) +
      stat('Overdue', String(all.rows.filter((r) => r.status === 'overdue').length), 'Past the scheduled date', { icon: 'alert', tone: 'bad' }) +
      stat('Completed', String(all.rows.filter((r) => r.status === 'completed').length), 'With a score and report', { icon: 'check' }) +
      stat('Six types', String(Object.keys(counts).length), 'Ingoing through insurance', { icon: 'file' }) +
      '</div>' +
      toolbar(selectChips([{ value: '', label: 'All types' }].concat(Object.keys(counts).map((k) => ({ value: k, label: k, count: counts[k] }))), type, '#/inspections', 'type'),
        '<a class="btn ghost" href="#/properties">Properties</a>') +
      table([
        { key: 'scheduled_for', label: 'Date', render: (v, r) => '<b>' + fmt.date(v, 'short') + '</b><small class="block ' + (r.status === 'overdue' ? 'neg' : 'muted') + '">' + fmt.days(r.days_away) + '</small>' },
        { key: 'type', label: 'Type', render: (v) => '<span class="tag">' + esc(v) + '</span>' },
        { key: 'address', label: 'Property', render: (v, r) => '<b>' + esc(v) + '</b><small class="block">' + esc(r.suburb) + '</small>' },
        { key: 'tenant_name', label: 'Tenant' },
        { key: 'inspector', label: 'Inspector' },
        { key: 'status', label: 'Status', type: 'badge' },
        { key: 'score', label: 'Score', align: 'right', render: (v) => v ? v + '/100' : '—' },
        { key: 'id', label: '', align: 'right', render: (v, r) => (r.status === 'scheduled' || r.status === 'overdue') ? '<button class="btn sm" data-action="complete-inspection" data-id="' + r.id + '" data-type="' + esc(r.type) + '" data-address="' + esc(r.address) + '">Complete</button>' : '<a class="btn sm ghost" href="#/inspections/' + r.id + '">Report</a>' },
      ], data.rows, { href: (r) => '#/inspections/' + r.id, emptyTitle: 'No inspections' });
    return { title: 'Inspections', subtitle: 'Ingoing, routine, outgoing, entry, open home and insurance', html };
  };

  screens.inspections_detail = async function (parts) {
    const data = await api('/inspections/' + parts[1]);
    const i = data.rows[0];
    const html = detailHeader('#/inspections', 'Inspections', i.type + ' inspection', esc(i.address) + ', ' + esc(i.suburb),
      (i.status !== 'completed' ? '<button class="btn primary" data-action="complete-inspection" data-id="' + i.id + '" data-type="' + esc(i.type) + '" data-address="' + esc(i.address) + '">Complete inspection</button>' : ''),
      pill(i.status) + (i.score ? '<span class="tag">Score ' + i.score + '/100</span>' : '')) +
      '<div class="grid-main"><div class="stack">' +
        card('Inspection', facts([
          ['Property', '<a href="#/properties/' + i.property_id + '">' + esc(i.address) + '</a>'],
          ['Tenant', esc(i.tenant_name || '—')], ['Type', esc(i.type)], ['Inspector', esc(i.inspector)],
          ['Scheduled', fmt.date(i.scheduled_for)], ['Completed', fmt.date(i.completed_at)],
          ['Items found', i.items_found || 0], ['Report', esc(i.report_ref || '—')],
        ]) + '<div class="divider"></div><p class="lede">' + esc(i.notes || '') + '</p>') +
      '</div><div class="stack">' +
        card('Condition score', i.score ? '<div class="score-big">' + i.score + '<span>/100</span></div>' + P.progress(i.score, i.score > 85 ? 'green' : 'amber') + '<p class="muted">Scored from the condition report, with photos attached to the property file.</p>' : '<div class="muted">Not yet scored.</div>') +
      '</div></div>';
    return { title: i.type + ' inspection', subtitle: i.address, html };
  };

  // ---------------------------------------------------------------- compliance

  screens.compliance = async function (parts, query) {
    const status = query.get('status') || '';
    const obligation = query.get('obligation') || '';
    const data = await api('/compliance' + P.queryString({ status: status, obligation: obligation }));
    const all = await api('/compliance');
    const overdue = all.rows.filter((r) => r.status === 'overdue');
    const dueSoon = all.rows.filter((r) => r.status === 'due_soon');
    const obligations = {};
    all.rows.forEach((r) => { obligations[r.obligation] = (obligations[r.obligation] || 0) + 1; });
    const html = '<div class="kpi-grid four">' +
      stat('Obligations tracked', String(all.rows.length), new Set(all.rows.map((r) => r.property_id)).size + ' properties · nine obligation types', { icon: 'shield' }) +
      stat('Overdue', String(overdue.length), 'Action before a claim or audit', { icon: 'alert', tone: 'bad' }) +
      stat('Due in 30 days', String(dueSoon.length), 'Reminder queued to owners', { icon: 'clock', tone: 'warn' }) +
      stat('Compliance rate', fmt.pct(100 * (all.rows.length - overdue.length) / all.rows.length), 'Certificates current', { icon: 'check' }) +
      '</div>' +
      toolbar(
        '<label class="select-wrap">' + icon('shield') +
          '<select class="select" data-select data-base="#/compliance" data-param="obligation" aria-label="Filter by obligation">' +
          '<option value="">All nine obligations</option>' +
          Object.keys(obligations).map((k) => '<option value="' + esc(k) + '"' + (k === obligation ? ' selected' : '') + '>' + esc(k) + '</option>').join('') +
          '</select></label>',
        chips([
          { value: 'overdue', label: 'Overdue', count: overdue.length },
          { value: 'due_soon', label: 'Due soon', count: dueSoon.length },
          { value: 'current', label: 'Current', count: all.rows.length - overdue.length - dueSoon.length },
        ], status, '#/compliance')
      ) +
      table([
        { key: 'address', label: 'Property', render: (v, r) => '<b>' + esc(v) + '</b><small class="block">' + esc(r.suburb) + '</small>' },
        { key: 'obligation', label: 'Obligation' },
        { key: 'last_completed', label: 'Last completed', type: 'dateShort' },
        { key: 'next_due', label: 'Next due', render: (v, r) => fmt.date(v, 'short') + '<small class="block ' + (r.status === 'overdue' ? 'neg' : 'muted') + '">' + fmt.days(r.days_left) + '</small>' },
        { key: 'certificate_no', label: 'Certificate', render: (v) => v ? '<code class="small">' + esc(v) + '</code>' : '<span class="pill amber">Missing</span>' },
        { key: 'status', label: 'Status', type: 'badge' },
        { key: 'id', label: '', align: 'right', render: (v, r) => '<button class="btn sm' + (r.status === 'overdue' ? '' : ' ghost') + '" data-action="renew-compliance" data-id="' + r.id + '" data-obligation="' + esc(r.obligation) + '">Renew</button>' },
      ], data.rows.slice(0, 200), { href: (r) => '#/compliance/' + r.id, emptyTitle: 'No obligations', emptyText: 'No compliance records match this filter.' });
    return { title: 'Compliance', subtitle: overdue.length + ' overdue · ' + dueSoon.length + ' due within 30 days', html };
  };

  screens.compliance_detail = async function (parts) {
    const data = await api('/compliance/' + parts[1]);
    const c = data.rows[0];
    const html = detailHeader('#/compliance', 'Compliance', c.obligation, esc(c.address) + ', ' + esc(c.suburb),
      '<button class="btn primary" data-action="renew-compliance" data-id="' + c.id + '" data-obligation="' + esc(c.obligation) + '">Record renewal</button>',
      pill(c.status) + '<span class="tag">' + esc(c.category) + '</span>') +
      '<div class="grid-main"><div class="stack">' +
        card('Obligation', facts([
          ['Property', '<a href="#/properties/' + c.property_id + '">' + esc(c.address) + '</a>'],
          ['Category', esc(c.category)], ['Cycle', c.cycle_months + ' months'],
          ['Last completed', fmt.date(c.last_completed)], ['Next due', fmt.date(c.next_due) + ' (' + fmt.days(c.days_left) + ')'],
          ['Certificate', esc(c.certificate_no || 'Not on file')], ['Owner', '<a href="#/owners/' + c.owner_id + '">' + esc(c.owner_name) + '</a>'],
        ]) + '<div class="divider"></div><p class="lede">' + esc(c.notes || '') + '</p>') +
      '</div><div class="stack">' +
        card('Why it matters', '<p class="lede">The certificate is the file a regulator, insurer or tenant’s solicitor asks for. Keeping it current is what makes the compliance register a retention asset rather than a checklist.</p>') +
      '</div></div>';
    return { title: c.obligation, subtitle: c.address, html };
  };

  // ---------------------------------------------------------------- keys

  screens.keys = async function (parts, query) {
    const status = query.get('status') || '';
    const data = await api('/keys' + (status ? '?status=' + status : ''));
    const all = await api('/keys');
    const counts = {};
    all.rows.forEach((r) => { counts[r.status] = (counts[r.status] || 0) + 1; });
    const html = '<div class="kpi-grid three">' +
      stat('Keys registered', String(all.rows.length), 'Every set accounted for', { icon: 'key' }) +
      stat('In the office', String(counts.in_office || 0), 'Available for inspections', { icon: 'briefcase' }) +
      stat('Issued', String(counts.issued || 0), 'With tenants or trades', { icon: 'users' }) +
      '</div>' +
      toolbar(chips([{ value: 'in_office', label: 'In office', count: counts.in_office || 0 }, { value: 'issued', label: 'Issued', count: counts.issued || 0 }], status, '#/keys')) +
      table([
        { key: 'label', label: 'Key', render: (v, r) => '<b>' + esc(v) + '</b><small class="block">' + esc(r.address) + '</small>' },
        { key: 'type', label: 'Type' },
        { key: 'location', label: 'Location' },
        { key: 'holder', label: 'Holder' },
        { key: 'issued_at', label: 'Issued', type: 'dateShort' },
        { key: 'status', label: 'Status', type: 'badge' },
        { key: 'id', label: '', align: 'right', render: (v, r) => r.status === 'issued' ? '<button class="btn sm ghost" data-action="return-key" data-id="' + r.id + '">Return</button>' : '<button class="btn sm" data-action="issue-key" data-id="' + r.id + '">Issue</button>' },
      ], data.rows, { emptyTitle: 'No keys' });
    return { title: 'Key register', subtitle: 'Every set, who holds it and when it moved', html };
  };

  // ---------------------------------------------------------------- leasing & applications

  screens.leasing = async function () {
    const [data, apps] = await Promise.all([api('/listings'), api('/applications')]);
    const html = '<div class="kpi-grid three">' +
      stat('Live listings', String(data.rows.filter((r) => r.status === 'advertised').length), 'Advertised across portals', { icon: 'home' }) +
      stat('Total enquiries', String(data.rows.reduce((a, r) => a + (r.enquiries || 0), 0)), 'Across the current campaigns', { icon: 'mail' }) +
      stat('Applications', String(apps.rows.length), apps.rows.filter((r) => r.status === 'new').length + ' awaiting review', { icon: 'users' }) +
      '</div>' +
      '<div class="listing-grid">' + data.rows.map((l) =>
        '<article class="listing-card" style="--h:' + (180 + (l.id * 23) % 120) + '">' +
          '<div class="listing-hero"><span class="pill white">' + label(l.status) + '</span><div class="listing-price">' + money(l.advertised_rent) + '<small>/week</small></div></div>' +
          '<div class="listing-body"><h3>' + esc(l.address) + '</h3><p>' + esc(l.suburb) + ' · ' + l.beds + ' bed · ' + l.baths + ' bath</p>' +
          '<div class="listing-stats"><span>' + icon('search') + l.views + ' views</span><span>' + icon('mail') + l.enquiries + ' enquiries</span><span>' + icon('file') + l.application_count + ' apps</span></div>' +
          '<div class="listing-foot"><span class="muted">Available ' + fmt.date(l.available_from, 'short') + '</span><a class="btn sm ghost" href="#/applications?listing_id=' + l.id + '">Applications</a></div>' +
          '</div></article>'
      ).join('') + '</div>';
    return { title: 'Leasing', subtitle: 'Vacant properties advertised and the pipeline behind them', html };
  };

  screens.applications = async function (parts, query) {
    const status = query.get('status') || '';
    const listingId = query.get('listing_id') || '';
    const data = await api('/applications' + P.queryString({ status: status, listing_id: listingId }));
    const all = await api('/applications' + P.queryString({ listing_id: listingId }));
    const counts = {};
    all.rows.forEach((r) => { counts[r.status] = (counts[r.status] || 0) + 1; });
    const html = '<div class="kpi-grid four">' +
      stat('New', String(counts.new || 0), 'Not yet screened', { icon: 'users', tone: 'warn' }) +
      stat('Screening', String(counts.screening || 0), 'References and ID in progress', { icon: 'clock' }) +
      stat('Approved', String(counts.approved || 0), 'Ready for a lease', { icon: 'check' }) +
      stat('Declined', String(counts.declined || 0), 'Not proceeding', { icon: 'x' }) +
      '</div>' +
      toolbar(chips([{ value: 'new', label: 'New', count: counts.new || 0 }, { value: 'screening', label: 'Screening', count: counts.screening || 0 },
        { value: 'approved', label: 'Approved', count: counts.approved || 0 }, { value: 'declined', label: 'Declined', count: counts.declined || 0 }], status, '#/applications'),
        '<a class="btn ghost" href="#/leasing">Listings</a>') +
      table([
        { key: 'applicant', label: 'Applicant', render: (v, r) => '<div class="person"><div class="avatar sm">' + esc(fmt.initials(v)) + '</div><div><b>' + esc(v) + '</b><small class="block">' + esc(r.email) + '</small></div></div>' },
        { key: 'address', label: 'Property', render: (v, r) => esc(v) + '<small class="block">' + esc(r.suburb) + '</small>' },
        { key: 'income', label: 'Income', align: 'right', type: 'money' },
        { key: 'pets', label: 'Pets' },
        { key: 'applied_at', label: 'Applied', render: (v, r) => fmt.date(v, 'short') + '<small class="block muted">' + r.days_ago + ' days ago</small>' },
        { key: 'score', label: 'Score', render: (v) => '<div class="score-pill ' + (v >= 85 ? 'good' : v >= 70 ? 'mid' : 'low') + '">' + v + '</div>' },
        { key: 'status', label: 'Status', type: 'badge' },
        { key: 'id', label: '', align: 'right', render: (v, r) => r.status === 'approved' || r.status === 'declined' ? '<a class="btn sm ghost" href="#/applications/' + r.id + '">View</a>' : '<button class="btn sm" data-action="application-decision" data-id="' + r.id + '" data-applicant="' + esc(r.applicant) + '">Review</button>' },
      ], data.rows, { href: (r) => '#/applications/' + r.id, emptyTitle: 'No applications' });
    return { title: 'Applications', subtitle: all.rows.length + ' applications' + (listingId ? ' for this listing' : ' across live listings'), html };
  };

  screens.applications_detail = async function (parts) {
    const data = await api('/applications/' + parts[1]);
    const a = data.rows[0];
    const html = detailHeader('#/applications', 'Applications', a.applicant, esc(a.address) + ', ' + esc(a.suburb),
      '<button class="btn primary" data-action="application-decision" data-id="' + a.id + '" data-applicant="' + esc(a.applicant) + '">Update application</button>',
      pill(a.status) + '<span class="tag">Score ' + a.score + '</span>') +
      '<div class="grid-main"><div class="stack">' +
        card('Applicant', facts([
          ['Name', esc(a.applicant)], ['Email', '<a href="mailto:' + esc(a.email) + '">' + esc(a.email) + '</a>'],
          ['Phone', esc(a.phone)], ['Income', money(a.income) + ' per year'], ['Pets', esc(a.pets)],
          ['Applied', fmt.date(a.applied_at)], ['References', a.references_ok ? 'Verified' : 'Pending'],
        ])) +
        card('Notes', '<p class="lede">' + esc(a.note || 'No notes yet.') + '</p>') +
      '</div><div class="stack">' +
        card('Property', facts([['Address', esc(a.address)], ['Suburb', esc(a.suburb)], ['Advertised rent', money(a.advertised_rent) + ' / week']]) +
          P.progress(a.score, a.score >= 85 ? 'green' : 'amber') + '<p class="muted small">Application score: identity, income ratio, references and rental history.</p>') +
      '</div></div>';
    return { title: a.applicant, subtitle: 'Application · ' + a.address, html };
  };

  // ---------------------------------------------------------------- documents

  screens.documents = async function (parts, query) {
    const category = query.get('category') || '';
    const data = await api('/documents' + (category ? '?category=' + encodeURIComponent(category) : ''));
    const all = await api('/documents');
    const cats = {};
    all.rows.forEach((r) => { cats[r.category] = (cats[r.category] || 0) + 1; });
    const html = '<div class="kpi-grid three">' +
      stat('Documents', String(all.rows.length), 'Leases, certificates and reports', { icon: 'file' }) +
      stat('Property files', String(new Set(all.rows.filter((r) => r.property_id).map((r) => r.property_id)).size), 'Each with a document trail', { icon: 'building' }) +
      stat('Categories', String(Object.keys(cats).length), 'Indexed and searchable', { icon: 'filter' }) +
      '</div>' +
      toolbar(selectChips([{ value: '', label: 'All categories' }].concat(Object.keys(cats).map((k) => ({ value: k, label: k, count: cats[k] }))), category, '#/documents', 'category'),
        '<button class="btn ghost" data-action="toast" data-msg="Upload is disabled in the demo workspace.">Upload</button>') +
      table([
        { key: 'name', label: 'Document', render: (v, r) => '<div class="doc-cell">' + icon('file') + '<div><b>' + esc(v) + '</b><small class="block">' + esc(r.category) + '</small></div></div>' },
        { key: 'address', label: 'Property', render: (v) => v || '<span class="muted">Agency</span>' },
        { key: 'owner_name', label: 'Owner', render: (v) => v || '—' },
        { key: 'size_kb', label: 'Size', align: 'right', render: (v) => (v / 1024).toFixed(1) + ' MB' },
        { key: 'uploaded_by', label: 'Uploaded by' },
        { key: 'uploaded_at', label: 'Date', type: 'date' },
      ], data.rows, { emptyTitle: 'No documents' });
    return { title: 'Documents', subtitle: all.rows.length + ' files across the portfolio', html };
  };

  // ---------------------------------------------------------------- workflows & automations

  screens.workflows = async function () {
    const data = await api('/workflows');
    const html = '<div class="kpi-grid three">' +
      stat('Workflows', String(data.rows.length), 'Repeatable office processes', { icon: 'refresh' }) +
      stat('Active', String(data.rows.filter((r) => r.active).length), 'Running automatically', { icon: 'check' }) +
      stat('Total runs', String(data.rows.reduce((a, r) => a + r.runs, 0)), 'Since the agency went live', { icon: 'chart' }) +
      '</div>' +
      '<div class="workflow-grid">' + data.rows.map((w) =>
        '<article class="workflow-card ' + (w.active ? '' : 'off') + '">' +
          '<header><div><h3>' + esc(w.name) + '</h3><p>' + esc(w.description) + '</p></div>' +
          '<button class="switch ' + (w.active ? 'on' : '') + '" data-action="toggle-workflow" data-id="' + w.id + '" aria-label="Toggle workflow"></button></header>' +
          '<div class="workflow-steps">' + String(w.steps || '').split('|').map((s, i) =>
            '<span><i>' + (i + 1) + '</i>' + esc(s) + '</span>').join('') + '</div>' +
          '<footer><span>Trigger: <b>' + esc(w.trigger) + '</b></span><span>' + w.runs + ' runs</span></footer>' +
        '</article>'
      ).join('') + '</div>';
    return { title: 'Workflows', subtitle: 'The office processes that run the same way every time', html };
  };

  screens.automations = async function () {
    const data = await api('/automations');
    const html = '<div class="kpi-grid three">' +
      stat('Automations', String(data.rows.length), 'Ten live rules', { icon: 'sparkle' }) +
      stat('Active', String(data.rows.filter((r) => r.active).length), 'Running in the background', { icon: 'check' }) +
      stat('Actions taken', String(data.rows.reduce((a, r) => a + r.runs, 0)), 'Emails, tasks and notices', { icon: 'chart' }) +
      '</div>' +
      '<div class="automation-grid">' + data.rows.map((a) =>
        '<article class="automation-card ' + (a.active ? '' : 'off') + '">' +
          '<div class="auto-top"><span class="tag">' + esc(a.category) + '</span>' +
          '<button class="switch ' + (a.active ? 'on' : '') + '" data-action="toggle-automation" data-id="' + a.id + '" aria-label="Toggle automation"></button></div>' +
          '<h3>' + esc(a.name) + '</h3><p>' + esc(a.description) + '</p>' +
          '<div class="auto-meta"><div><span>When</span><b>' + esc(a.trigger) + '</b></div><div><span>Then</span><b>' + esc(a.action) + '</b></div></div>' +
          '<footer><span>' + a.runs + ' runs</span><span>' + (a.last_run ? 'Last ' + fmt.date(a.last_run, 'short') : 'Paused') + '</span></footer>' +
        '</article>'
      ).join('') + '</div>';
    return { title: 'Automations', subtitle: 'Ten rules that do the follow-up without being asked', html };
  };

  // ---------------------------------------------------------------- reports

  screens.reports = async function () {
    const data = await api('/reports');
    const html = '<div class="report-grid">' + data.reports.map((r) =>
      '<a class="report-card" href="#/reports/' + r.key + '">' +
        '<div class="report-icon">' + icon('chart') + '</div><h3>' + esc(r.title) + '</h3><p>' + esc(r.note) + '</p>' +
        '<span class="report-link">Open report ' + icon('arrow') + '</span></a>'
    ).join('') + '</div>';
    return { title: 'Reports', subtitle: 'The eight reports a principal, owner or auditor asks for', html };
  };

  screens.reports_detail = async function (parts) {
    const key = parts[1] || 'rent-roll-valuation';
    const r = await api('/reports/' + key);
    const cols = r.columns.map((c) => ({ key: c[0], label: c[1], type: c[2] || 'text', align: c[2] === 'money' || c[2] === 'num' ? 'right' : '' }));
    const html = '<div class="report-head"><div><a class="back" href="#/reports">' + icon('chevron') + 'Reports</a><h2>' + esc(r.title) + '</h2><p>' + esc(r.note) + '</p></div>' +
      '<button class="btn ghost" data-action="export-csv">' + icon('download') + 'Export CSV</button></div>' +
      (r.totals ? '<div class="report-totals">' + Object.entries(r.totals).map(([k, v]) =>
        '<div><span>' + esc(k.replace(/_/g, ' ')) + '</span><b>' + (typeof v === 'number' ? money(v) : esc(v)) + '</b></div>').join('') + '</div>' : '') +
      table(cols, r.rows, { emptyTitle: 'No data', emptyText: 'This report has nothing to show yet.' }) +
      '<p class="report-foot">Figures read from the live ledger and property records at ' + fmt.day(P.state.boot.today) + '. Not a formal valuation.</p>';
    return { title: r.title, subtitle: 'Report', html };
  };

  // ---------------------------------------------------------------- insights

  screens.insights = async function () {
    const d = await api('/insights');
    const html = '<div class="kpi-grid three">' +
      stat('Under-market rent', money(d.summary.under_market_value), d.summary.under_market_count + ' tenancies below comparable market rent', { icon: 'chart', tone: 'warn' }) +
      stat('Vacant rent at risk', money(d.summary.vacant_weekly) + ' / week', d.summary.vacant_count + ' properties advertising', { icon: 'home', tone: 'bad' }) +
      stat('Supplier spend', money(d.summary.supplier_spend), 'Across the trade panel', { icon: 'wrench' }) +
      '</div>' +
      card('Under-market leases', table([
        { key: 'address', label: 'Property', render: (v, r) => '<b>' + esc(v) + '</b><small class="block">' + esc(r.suburb) + '</small>' },
        { key: 'tenant_name', label: 'Tenant' },
        { key: 'rent_weekly', label: 'Current', align: 'right', type: 'money' },
        { key: 'median', label: 'Comparable median', align: 'right', type: 'money' },
        { key: 'gap_week', label: 'Gap / week', align: 'right', render: (v) => '<b class="neg">' + money(v) + '</b>' },
        { key: 'gap_year', label: 'Gap / year', align: 'right', render: (v) => '<b class="neg">' + money(v) + '</b>' },
        { key: 'review_due', label: 'Review', type: 'date' },
        { key: 'id', label: '', align: 'right', render: (v, r) => '<a class="btn sm ghost" href="#/tenancies/' + r.id + '">Open</a>' },
      ], d.under_market, { emptyTitle: 'Nothing under market', emptyText: 'Every lease is within 4% of its suburb median.' }), {
        sub: 'Every lease more than 4% below the comparable median for its suburb and size — the annual rent that is not being collected.',
        actions: '<a class="btn ghost sm" href="#/rent-reviews">Rent reviews</a>',
      }) +
      '<div class="grid-main">' +
        card('Supplier performance', table([
          { key: 'name', label: 'Trade' },
          { key: 'rating', label: 'Rating', render: (v) => v.toFixed(1) },
          { key: 'jobs', label: 'Jobs', align: 'right' },
          { key: 'avg_cost', label: 'Avg cost', align: 'right', type: 'money' },
          { key: 'total_spend', label: 'Spend', align: 'right', type: 'money' },
        ], d.suppliers.slice(0, 6), {}), { cls: 'span-2' }) +
        card('Compliance hotspots', d.compliance_hotspots.map((c) =>
          '<div class="hot-row"><b>' + esc(c.obligation) + '</b><span class="pill red">' + c.overdue + ' overdue</span></div>'
        ).join('') || '<p class="muted">No overdue obligations.</p>', { sub: 'Obligations with the most expired certificates' }) +
      '</div>' +
      card('Vacant properties', table([
        { key: 'address', label: 'Property', render: (v, r) => '<b>' + esc(v) + '</b><small class="block">' + esc(r.suburb) + '</small>' },
        { key: 'rent_weekly', label: 'Asking rent', align: 'right', type: 'money' },
        { key: 'days_vacant', label: 'Days vacant', align: 'right' },
        { key: 'views', label: 'Views', align: 'right' },
        { key: 'enquiries', label: 'Enquiries', align: 'right' },
        { key: 'lost_rent', label: 'Rent lost', align: 'right', type: 'money' },
      ], d.vacant, { emptyTitle: 'No vacancy', emptyText: 'Every managed property is let.' }), { sub: 'Vacancy is the one cost an owner feels immediately.' });
    return { title: 'Insights', subtitle: 'Under-market rent, vacancy and supplier performance', html };
  };

  // ---------------------------------------------------------------- tasks

  screens.tasks = async function () {
    const data = await api('/tasks');
    const groups = [
      ['Overdue', data.rows.filter((t) => t.status === 'open' && t.days_away < 0)],
      ['Today', data.rows.filter((t) => t.status === 'open' && t.days_away === 0)],
      ['This week', data.rows.filter((t) => t.status === 'open' && t.days_away > 0 && t.days_away <= 7)],
      ['Later', data.rows.filter((t) => t.status === 'open' && t.days_away > 7)],
      ['Done', data.rows.filter((t) => t.status !== 'open')],
    ];
    const html = groups.map(([title, rows]) =>
      '<section class="task-group"><header><h2>' + title + '</h2><span class="muted">' + rows.length + '</span></header>' +
      (rows.length ? rows.map((t) =>
        '<div class="task-row ' + (t.status === 'done' ? 'done' : '') + '">' +
          '<button class="task-check ' + (t.status === 'done' ? 'on' : '') + '" data-action="toggle-task" data-id="' + t.id + '" aria-label="Complete task">' + (t.status === 'done' ? icon('check') : '') + '</button>' +
          '<div class="task-main"><b>' + esc(t.title) + '</b><small>' + esc(t.detail) + (t.address ? ' · ' + esc(t.address) : '') + '</small></div>' +
          '<span class="pill ' + (t.priority === 'High' ? 'red' : t.priority === 'Medium' ? 'amber' : 'slate') + '">' + esc(t.priority) + '</span>' +
          '<span class="task-meta">' + esc(t.assignee || '') + ' · ' + (t.status === 'done' ? 'done' : fmt.days(t.days_away)) + '</span>' +
        '</div>'
      ).join('') : '<p class="muted pad">Nothing here.</p>') +
      '</section>'
    ).join('');
    return { title: 'Diary & tasks', subtitle: 'What the office is working on today', html };
  };

  // ---------------------------------------------------------------- exporting (placeholder actions)

  const screensMeta = {};

  // expose small helpers for screens2.js
  window.PM.ui = { kv, facts, toolbar, chips, selectChips, sectionHead, riskPill, relatedTable, detailHeader, screensMeta };
  ['properties', 'owners', 'tenancies', 'tenants', 'bills', 'maintenance', 'inspections', 'compliance', 'applications'].forEach(function (k) {
    if (screens[k + '_detail']) screens[k + ':id'] = screens[k + '_detail'];
  });
  if (screens.reports_detail) screens['reports:id'] = screens.reports_detail;
  window.PM.screens = screens;
  window.PM.actions = actions;
  window.PM.forms = forms;
})();
