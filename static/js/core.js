/* PropertyMate - core: helpers, shell, router, tables, charts, modals */
(function () {
  'use strict';

  const state = { boot: null, route: { parts: [], query: new URLSearchParams() }, searchTimer: null };
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (v) => String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, (c) => ESC[c]);

  const toNum = (v) => (v === null || v === undefined || v === '' ? null : Number(v));

  const fmt = {
    money(v) {
      const n = toNum(v);
      if (n === null || Number.isNaN(n)) return '—';
      return '$' + n.toLocaleString('en-AU', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
    },
    money2(v) {
      const n = toNum(v);
      if (n === null || Number.isNaN(n)) return '—';
      return '$' + n.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },
    num(v) {
      const n = toNum(v);
      return n === null || Number.isNaN(n) ? '—' : n.toLocaleString('en-AU');
    },
    pct(v, digits) {
      const n = toNum(v);
      return n === null || Number.isNaN(n) ? '—' : n.toFixed(digits === undefined ? 1 : digits) + '%';
    },
    date(v, style) {
      if (!v) return '—';
      const d = new Date(String(v).slice(0, 10) + 'T00:00:00');
      if (Number.isNaN(d.getTime())) return esc(v);
      if (style === 'short') {
        const opts = { day: 'numeric', month: 'short' };
        if (d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
        return d.toLocaleDateString('en-AU', opts);
      }
      if (style === 'month') return d.toLocaleDateString('en-AU', { month: 'long', year: 'numeric' });
      return d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
    },
    day(v) {
      if (!v) return '—';
      const d = new Date(String(v).slice(0, 10) + 'T00:00:00');
      return d.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' });
    },
    days(v) {
      if (v === null || v === undefined) return '—';
      const n = Number(v);
      if (Number.isNaN(n)) return '—';
      if (n === 0) return 'Today';
      if (n > 0) return n === 1 ? 'Tomorrow' : 'In ' + n + ' days';
      const a = Math.abs(n);
      return a === 1 ? 'Yesterday' : a + ' days ago';
    },
    initials(name) {
      return String(name || '?').split(/\s+/).slice(0, 2).map((s) => s[0]).join('').toUpperCase();
    },
  };

  const TONES = {
    paid: 'green', completed: 'green', approved: 'green', current: 'green', active: 'green',
    leased: 'green', matched: 'green', done: 'green', settled: 'green', opened: 'green',
    issued: 'amber',
    due_soon: 'amber', pending: 'amber', quoted: 'amber', scheduled: 'amber', screening: 'amber',
    new: 'amber', advertised: 'amber', ending: 'amber', watch: 'amber', open: 'amber',
    reported: 'amber', high: 'red',
    rejected: 'red', declined: 'red', overdue: 'red', critical: 'red', urgent: 'red',
    vacant: 'red', unmatched: 'red', breached: 'red',
    in_progress: 'blue', under_offer: 'blue', listed: 'blue', qualified: 'blue', appraisal: 'blue',
    in_office: 'slate', draft: 'slate', ended: 'slate', clear: 'slate', closed: 'slate',
  };

  const LABELS = {
    due_soon: 'Due soon', in_progress: 'In progress', in_office: 'In office', under_offer: 'Under offer',
    new: 'New', open: 'Open', done: 'Done', matched: 'Matched', unmatched: 'Unmatched',
    ended: 'Ended', ending: 'Ending', issued: 'Issued', opened: 'Opened',
  };

  const label = (v) => LABELS[v] || String(v || '').replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
  const tone = (v) => TONES[v] || 'slate';

  function pill(text, t, dot) {
    return '<span class="pill ' + (t || tone(text)) + '">' + (dot ? '<i class="dot"></i>' : '') + esc(label(text)) + '</span>';
  }

  const ICONS = {
    grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    home: 'M4 11l8-7 8 7M6 10v9h12v-9',
    building: 'M5 21V4h9v17M14 9h5v12M8 8h3M8 12h3M8 16h3M17 13h1M17 17h1',
    users: 'M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM17 11a3 3 0 1 0 0-6M21 20v-1a4 4 0 0 0-3-3.87',
    user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    key: 'M14 7a3 3 0 1 1-2.9 3.8L4 18v2h2l1-1h2v-2h2l1.2-1.2A3 3 0 0 0 14 7z',
    file: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
    wrench: 'M14 6a4 4 0 0 1 5 5l-8 8-3 1 1-3 8-8M6 4l3 3',
    shield: 'M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z',
    calendar: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
    cash: 'M3 6h18v12H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 9v0M18 15v0',
    chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
    search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
    bell: 'M18 9a6 6 0 1 0-12 0c0 6-3 7-3 7h18s-3-1-3-7M10 21a2 2 0 0 0 4 0',
    plus: 'M12 5v14M5 12h14',
    check: 'M4 12l5 5L20 6',
    x: 'M6 6l12 12M18 6L6 18',
    alert: 'M12 3l9 16H3zM12 9v5M12 17v0',
    clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
    briefcase: 'M4 8h16v12H4zM9 8V5h6v3M4 13h16',
    settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1l2-1.5-2-3.4-2.3 1a7 7 0 0 0-1.7-1L14.5 3h-4l-.4 2.1a7 7 0 0 0-1.7 1l-2.3-1-2 3.4L6 11a7 7 0 0 0 0 2l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 1.7 1l.5 2.1h4l.4-2.1a7 7 0 0 0 1.7-1l2.3 1 2-3.4-2-1.5a7 7 0 0 0 .1-1z',
    sparkle: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z',
    arrow: 'M5 12h14M13 6l6 6-6 6',
    chevron: 'M9 6l6 6-6 6',
    chevronDown: 'M6 9l6 6 6-6',
    menu: 'M4 6h16M4 12h16M4 18h16',
    phone: 'M5 3h3l2 5-2 1a12 12 0 0 0 6 6l1-2 5 2v3a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z',
    mail: 'M3 6h18v12H3zM3 7l9 6 9-6',
    pin: 'M12 21s7-6 7-12a7 7 0 1 0-14 0c0 6 7 12 7 12zM12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    bed: 'M3 18v-8h11a4 4 0 0 1 4 4v4M3 18h18M3 14h18M6 10V7h5v3',
    bath: 'M4 12h16v4a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM7 12V5a2 2 0 0 1 4 0M8 20l-1 2M16 20l1 2',
    car: 'M5 16h14l-2-6H7zM4 16v4M20 16v4M7 19v2M17 19v2',
    external: 'M14 4h6v6M20 4l-9 9M18 14v5H5V6h5',
    download: 'M12 4v11M7 11l5 5 5-5M4 20h16',
    filter: 'M3 5h18l-7 8v6l-4 2v-8z',
    refresh: 'M20 11a8 8 0 1 0-2 6M20 4v7h-7',
    logo: 'M4 20V9l8-5 8 5v11M9 20v-6h6v6',
  };

  function icon(name, cls) {
    const d = ICONS[name] || ICONS.grid;
    return '<svg class="ico ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
  }

  const NAV = [
    { group: 'Overview', items: [
      ['dashboard', 'Dashboard', 'grid'],
      ['tasks', 'Diary & tasks', 'clock'],
      ['insights', 'Insights', 'sparkle'],
      ['reports', 'Reports', 'chart'],
    ]},
    { group: 'Portfolio', items: [
      ['rent-roll', 'Rent roll', 'home'],
      ['properties', 'Properties', 'building'],
      ['map', 'Property map', 'pin'],
      ['owners', 'Owners', 'briefcase'],
      ['arrears', 'Arrears workbench', 'alert'],
    ]},
    { group: 'Tenancies', items: [
      ['tenancies', 'Tenancies', 'file'],
      ['tenants', 'Tenants', 'users'],
      ['ledger', 'Rent ledger', 'cash'],
      ['rent-reviews', 'Rent reviews', 'chart'],
    ]},
    { group: 'Money', items: [
      ['bills', 'Bills & approvals', 'file'],
      ['owner-payments', 'Owner payments', 'cash'],
      ['statements', 'Statements', 'download'],
      ['reconciliation', 'Reconciliation', 'refresh'],
    ]},
    { group: 'Operations', items: [
      ['maintenance', 'Maintenance', 'wrench'],
      ['trades', 'Trades', 'briefcase'],
      ['inspections', 'Inspections', 'calendar'],
      ['compliance', 'Compliance', 'shield'],
      ['keys', 'Key register', 'key'],
    ]},
    { group: 'Growth', items: [
      ['leasing', 'Leasing', 'home'],
      ['applications', 'Applications', 'users'],
      ['documents', 'Documents', 'file'],
      ['workflows', 'Workflows', 'refresh'],
      ['automations', 'Automations', 'sparkle'],
    ]},
    { group: 'Sales CRM', items: [
      ['crm', 'CRM overview', 'chart'],
      ['crm-contacts', 'Contacts', 'users'],
      ['crm-pipeline', 'Pipeline', 'briefcase'],
      ['crm-listings', 'Sales listings', 'home'],
      ['crm-activity', 'Activity', 'phone'],
    ]},
    { group: 'Portals', items: [
      ['portals', 'Portal previews', 'external'],
    ]},
    { group: 'Agency', items: [
      ['billing', 'Plan & billing', 'settings'],
      ['team', 'Team', 'users'],
      ['audit', 'Audit log', 'file'],
    ]},
  ];

  function api(path, opts) {
    const options = Object.assign({ headers: { 'Content-Type': 'application/json' } }, opts || {});
    return fetch('/api' + path, options).then(async (res) => {
      const text = await res.text();
      let data = {};
      try { data = text ? JSON.parse(text) : {}; } catch (e) { data = { error: text }; }
      if (!res.ok) throw new Error(data.error || 'Request failed (' + res.status + ')');
      return data;
    });
  }

  function queryString(params) {
    const usp = new URLSearchParams();
    Object.keys(params || {}).forEach((k) => {
      if (params[k] !== null && params[k] !== undefined && params[k] !== '') usp.set(k, params[k]);
    });
    const s = usp.toString();
    return s ? '?' + s : '';
  }

  // ---------------------------------------------------------------- layout

  function navHtml() {
    return NAV.map((g) =>
      '<div class="nav-group"><div class="nav-label">' + esc(g.group) + '</div>' +
      g.items.map((it) =>
        '<a class="nav-item" href="#/' + it[0] + '" data-nav="' + it[0] + '">' + icon(it[2]) +
        '<span>' + esc(it[1]) + '</span></a>'
      ).join('') + '</div>'
    ).join('');
  }

  function shell() {
    const b = state.boot;
    const agency = b.agency || {};
    const user = b.user || {};
    const app = $('#app');
    app.innerHTML =
      '<div class="layout">' +
      '<aside class="sidebar" id="sidebar">' +
        '<div class="brand">' +
          '<div class="brand-mark">' + icon('logo') + '</div>' +
          '<div class="brand-text"><strong>PropertyMate</strong><span>property management</span></div>' +
        '</div>' +
        '<div class="agency-switch">' +
          '<div class="agency-avatar">' + esc(fmt.initials(agency.name)) + '</div>' +
          '<div class="agency-meta"><strong>' + esc(agency.name || 'Agency') + '</strong>' +
          '<span>' + esc(agency.plan || 'Core') + ' plan · ' + esc(b.billing.properties) + ' properties</span></div>' +
          icon('chevronDown') +
        '</div>' +
        '<nav class="nav">' + navHtml() + '</nav>' +
        '<div class="sidebar-foot">' +
          '<div class="foot-row"><span>Demo workspace</span><b>' + esc(b.seeded_on) + '</b></div>' +
          '<div class="foot-row muted">A$' + Number(b.billing.price_per_property).toFixed(2) + ' / property / month</div>' +
        '</div>' +
      '</aside>' +
      '<div class="main">' +
        '<header class="topbar">' +
          '<button class="icon-btn sidebar-toggle" data-action="toggle-sidebar" aria-label="Menu">' + icon('menu') + '</button>' +
          '<div class="top-title"><h1 id="page-title">Dashboard</h1><p id="page-sub"></p></div>' +
          '<div class="top-actions">' +
            '<div class="search-wrap">' + icon('search') +
              '<input id="global-search" type="search" placeholder="Search properties, tenants, owners…" autocomplete="off" aria-label="Search">' +
              '<kbd>/</kbd><div class="search-results" id="search-results" hidden></div>' +
            '</div>' +
            '<div class="top-date">' + fmt.day(b.today) + '</div>' +
            '<button class="icon-btn notif-btn" data-action="toggle-notifications" aria-label="Notifications">' + icon('bell') +
              ((b.counts.compliance_overdue + b.counts.unmatched) > 0 ? '<i class="notif-dot"></i>' : '') + '</button>' +
            '<div class="avatar" title="' + esc(user.name) + '">' + esc(fmt.initials(user.name)) + '</div>' +
          '</div>' +
          '<div class="notif-panel" id="notif-panel" hidden></div>' +
        '</header>' +
        '<main class="view" id="view"></main>' +
      '</div>' +
      '</div>';
    bindGlobal();
  }

  function notifHtml() {
    const c = state.boot.counts;
    const rows = [
      ['Compliance overdue', c.compliance_overdue, '#/compliance?status=overdue', 'alert'],
      ['Unmatched bank transactions', c.unmatched, '#/reconciliation', 'refresh'],
      ['New applications', c.new_applications, '#/applications?status=new', 'users'],
      ['Open tasks', c.open_tasks, '#/tasks', 'clock'],
      ['Open maintenance jobs', c.open_jobs, '#/maintenance', 'wrench'],
    ];
    return '<div class="notif-head"><strong>Needs attention</strong><span class="muted">' + fmt.day(state.boot.today) + '</span></div>' +
      rows.map((r) =>
        '<a class="notif-row" href="' + r[2] + '">' + icon(r[3]) + '<span>' + esc(r[0]) + '</span><b>' + r[1] + '</b></a>'
      ).join('');
  }

  // ---------------------------------------------------------------- cells

  function cell(type, value, row) {
    if (value === null || value === undefined || value === '') return '<span class="dash">—</span>';
    switch (type) {
      case 'money': return '<span class="num">' + fmt.money(value) + '</span>';
      case 'money2': return '<span class="num">' + fmt.money2(value) + '</span>';
      case 'date': return fmt.date(value);
      case 'dateShort': return fmt.date(value, 'short');
      case 'badge': return pill(value);
      case 'risk': {
        const band = row.risk_band || 'Clear';
        return '<span class="risk risk-' + band.toLowerCase() + '"><i style="width:' + (row.risk_score || 0) + '%"></i></span><span class="risk-label">' + esc(band) + '</span>';
      }
      case 'num': return '<span class="num">' + fmt.num(value) + '</span>';
      case 'days': return fmt.days(value);
      default: return esc(value);
    }
  }

  function table(cols, rows, opts) {
    const o = opts || {};
    if (!rows || !rows.length) return empty(o.emptyTitle || 'Nothing here yet', o.emptyText || '');
    const head = '<thead><tr>' + cols.map((c) =>
      '<th class="' + (c.align || '') + '"' + (c.width ? ' style="width:' + c.width + '"' : '') + '>' + esc(c.label) + '</th>'
    ).join('') + '</tr></thead>';
    const body = rows.map((r) => {
      const tds = cols.map((c) => {
        const raw = c.key ? c.key.split('.').reduce((o2, k) => (o2 ? o2[k] : undefined), r) : r;
        const val = c.render ? c.render(raw, r) : cell(c.type, raw, r);
        return '<td class="' + (c.align || '') + '">' + val + '</td>';
      }).join('');
      const href = o.href ? o.href(r) : '';
      return '<tr' + (href ? ' class="clickable" data-href="' + esc(href) + '"' : '') + '>' + tds + '</tr>';
    }).join('');
    return '<div class="table-wrap"><table class="table">' + head + '<tbody>' + body + '</tbody></table></div>';
  }

  function empty(title, text, action) {
    return '<div class="empty">' + icon('sparkle') + '<h3>' + esc(title) + '</h3>' +
      (text ? '<p>' + esc(text) + '</p>' : '') + (action || '') + '</div>';
  }

  function stat(labelText, value, sub, opts) {
    const o = opts || {};
    return '<div class="stat ' + (o.tone || '') + '">' +
      '<div class="stat-top"><span>' + esc(labelText) + '</span>' + (o.icon ? icon(o.icon) : '') + '</div>' +
      '<div class="stat-value">' + value + '</div>' +
      (sub ? '<div class="stat-sub">' + sub + '</div>' : '') + '</div>';
  }

  function card(title, body, opts) {
    const o = opts || {};
    return '<section class="card ' + (o.cls || '') + '">' +
      (title ? '<header class="card-head"><div><h2>' + esc(title) + '</h2>' +
        (o.sub ? '<p>' + esc(o.sub) + '</p>' : '') + '</div>' + (o.actions || '') + '</header>' : '') +
      '<div class="card-body">' + body + '</div></section>';
  }

  function tabs(items, active) {
    return '<div class="tabs">' + items.map((it) =>
      '<a class="tab ' + (it[0] === active ? 'active' : '') + '" href="' + it[1] + '">' + esc(it[2]) + '</a>'
    ).join('') + '</div>';
  }

  // ---------------------------------------------------------------- charts

  function barPair(series) {
    if (!series || !series.length) return '<div class="muted">No ledger activity yet.</div>';
    const max = Math.max.apply(null, series.map((s) => Math.max(s.charged || 0, s.collected || 0))) || 1;
    return '<div class="bars">' + series.map((s) => {
      const ch = Math.round((s.charged / max) * 100);
      const co = Math.round((s.collected / max) * 100);
      const d = new Date(s.month + '-01T00:00:00');
      return '<div class="bar-col" title="' + esc(s.month) + '">' +
        '<div class="bar-stack"><i class="bar charged" style="height:' + ch + '%"></i>' +
        '<i class="bar collected" style="height:' + co + '%"></i></div>' +
        '<span>' + d.toLocaleDateString('en-AU', { month: 'short' }) + '</span></div>';
    }).join('') + '</div>' +
      '<div class="legend"><span><i class="sw charge"></i>Charged</span><span><i class="sw collect"></i>Collected</span></div>';
  }

  function donut(segments, centerLabel, centerValue) {
    const total = segments.reduce((a, s) => a + s.value, 0) || 1;
    let acc = 0;
    const stops = segments.map((s) => {
      const from = (acc / total) * 100;
      acc += s.value;
      const to = (acc / total) * 100;
      return s.color + ' ' + from + '% ' + to + '%';
    }).join(', ');
    return '<div class="donut-wrap"><div class="donut" style="background:conic-gradient(' + stops + ')">' +
      '<div class="donut-hole"><b>' + centerValue + '</b><span>' + esc(centerLabel) + '</span></div></div>' +
      '<ul class="donut-legend">' + segments.map((s) =>
        '<li><i style="background:' + s.color + '"></i><span>' + esc(s.label) + '</span><b>' + s.value + '</b></li>'
      ).join('') + '</ul></div>';
  }

  function progress(pct, t) {
    return '<div class="progress ' + (t || '') + '"><i style="width:' + Math.max(0, Math.min(100, pct)) + '%"></i></div>';
  }

  // ---------------------------------------------------------------- toast / modal

  function toast(message, kind) {
    const root = $('#toast-root');
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || 'success');
    el.innerHTML = icon(kind === 'error' ? 'alert' : 'check') + '<span>' + esc(message) + '</span>';
    root.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, 3200);
  }

  function modal(opts) {
    const o = opts || {};
    const root = $('#modal-root');
    const fields = o.body || '';
    root.innerHTML =
      '<div class="overlay" data-modal-close="1">' +
        '<div class="modal ' + (o.wide ? 'wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(o.title) + '">' +
          '<header class="modal-head"><div><h2>' + esc(o.title) + '</h2>' +
            (o.sub ? '<p>' + esc(o.sub) + '</p>' : '') + '</div>' +
            '<button type="button" class="icon-btn" data-modal-close="1" aria-label="Close">' + icon('x') + '</button></header>' +
          '<form id="modal-form"><div class="modal-body">' + fields + '</div>' +
            '<footer class="modal-foot">' +
              '<button type="button" class="btn ghost" data-modal-close="1">' + esc(o.cancel || 'Cancel') + '</button>' +
              (o.hideSubmit ? '' : '<button type="submit" class="btn primary ' + (o.tone || '') + '">' + esc(o.submit || 'Save') + '</button>') +
            '</footer></form>' +
        '</div></div>';
    const close = () => { root.innerHTML = ''; };
    $$('[data-modal-close]', root).forEach((el) => el.addEventListener('click', (e) => {
      if (e.target === el || el.classList.contains('icon-btn') || el.classList.contains('btn')) close();
    }));
    const form = $('#modal-form', root);
    if (form && o.onSubmit) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(form).entries());
        const btn = $('button[type=submit]', form);
        if (btn) { btn.disabled = true; btn.textContent = 'Working…'; }
        try { await o.onSubmit(data, form); close(); }
        catch (err) { toast(err.message || 'Something went wrong', 'error'); if (btn) { btn.disabled = false; btn.textContent = o.submit || 'Save'; } }
      });
    }
    document.addEventListener('keydown', function onKey(e) {
      if (e.key === 'Escape') { close(); document.removeEventListener('keydown', onKey); }
    });
    const first = $('input,select,textarea', root);
    if (first) setTimeout(() => first.focus(), 30);
  }

  function field(labelText, name, opts) {
    const o = opts || {};
    const val = o.value === undefined || o.value === null ? '' : o.value;
    let control;
    if (o.type === 'select') {
      control = '<select name="' + name + '" id="f-' + name + '">' + (o.options || []).map((op) => {
        const v = Array.isArray(op) ? op[0] : op;
        const t = Array.isArray(op) ? op[1] : op;
        return '<option value="' + esc(v) + '"' + (String(v) === String(val) ? ' selected' : '') + '>' + esc(t) + '</option>';
      }).join('') + '</select>';
    } else if (o.type === 'textarea') {
      control = '<textarea name="' + name + '" id="f-' + name + '" rows="' + (o.rows || 3) + '" placeholder="' + esc(o.placeholder || '') + '">' + esc(val) + '</textarea>';
    } else {
      control = '<input name="' + name + '" id="f-' + name + '" type="' + (o.type || 'text') + '" value="' + esc(val) + '"' +
        (o.step ? ' step="' + o.step + '"' : '') + (o.min ? ' min="' + o.min + '"' : '') +
        (o.required ? ' required' : '') + ' placeholder="' + esc(o.placeholder || '') + '">';
    }
    return '<label class="field ' + (o.wide ? 'wide' : '') + '"><span>' + esc(labelText) + '</span>' + control +
      (o.hint ? '<small>' + esc(o.hint) + '</small>' : '') + '</label>';
  }

  // ---------------------------------------------------------------- router

  async function render() {
    const raw = location.hash.replace(/^#/, '') || '/';
    const [path, qs] = raw.split('?');
    const parts = path.split('/').filter(Boolean);
    const query = new URLSearchParams(qs || '');
    state.route = { parts, query };
    const key = parts[0] || 'dashboard';
    const screen = (parts.length > 1 && window.PM.screens[key + ':id']) || window.PM.screens[key] || window.PM.screens.notfound;
    const view = $('#view');
    if (!view) return;
    view.innerHTML = skeleton();
    try {
      const out = await screen(parts, query);
      if (!out) return;
      if (out.title) {
        $('#page-title').textContent = out.title;
        $('#page-sub').textContent = out.subtitle || '';
        document.title = out.title + ' · PropertyMate';
      }
      view.innerHTML = out.html;
      if (out.after) out.after();
    } catch (err) {
      console.error(err);
      view.innerHTML = '<div class="error-state">' + icon('alert') + '<h2>Could not load this screen</h2><p>' + esc(err.message) + '</p>' +
        '<button class="btn" onclick="location.reload()">Reload</button></div>';
    }
    setActive(key);
    const main = $('.main');
    if (main) main.scrollTop = 0;
  }

  function skeleton() {
    return '<div class="skeleton-page"><div class="sk sk-title"></div><div class="sk-row">' +
      '<div class="sk sk-card"></div><div class="sk sk-card"></div><div class="sk sk-card"></div><div class="sk sk-card"></div>' +
      '</div><div class="sk sk-block"></div></div>';
  }

  function setActive(key) {
    const map = { 'rent-roll': 'rent-roll', 'crm-contacts': 'crm-contacts', 'crm-pipeline': 'crm-pipeline', 'crm-listings': 'crm-listings', 'crm-activity': 'crm-activity' };
    const active = map[key] || key;
    $$('.nav-item').forEach((a) => a.classList.toggle('active', a.dataset.nav === active || (key === 'dashboard' && a.dataset.nav === 'dashboard')));
  }

  // ---------------------------------------------------------------- global events

  function bindGlobal() {
    document.removeEventListener('click', onDocumentClick);
    document.addEventListener('click', onDocumentClick);
    document.removeEventListener('submit', onDocumentSubmit);
    document.addEventListener('submit', onDocumentSubmit);
    document.addEventListener('change', onDocumentChange);
    document.addEventListener('keydown', onKeydown);
    const search = $('#global-search');
    if (search) {
      search.addEventListener('input', onSearchInput);
      search.addEventListener('focus', () => { if (search.value.length >= 2) onSearchInput(); });
      document.addEventListener('click', (e) => {
        const wrap = $('.search-wrap');
        if (wrap && !wrap.contains(e.target)) { const box = $('#search-results'); if (box) box.hidden = true; }
      });
    }
  }

  function onDocumentClick(e) {
    const actionEl = e.target.closest('[data-action]');
    if (actionEl) {
      const fn = window.PM.actions && window.PM.actions[actionEl.dataset.action];
      if (fn) { e.preventDefault(); fn(actionEl, e); return; }
    }
    const closeEl = e.target.closest('[data-dismiss]');
    if (closeEl) { const t = document.getElementById(closeEl.dataset.dismiss); if (t) t.hidden = true; return; }
    const row = e.target.closest('tr[data-href]');
    if (row && !e.target.closest('a,button,select,input')) { location.hash = row.dataset.href; return; }
    if (e.target.closest('a[href^="#/"]')) return;
  }

  function onDocumentSubmit(e) {
    const form = e.target.closest('[data-form]');
    if (!form) return;
    e.preventDefault();
    const fn = window.PM.forms && window.PM.forms[form.dataset.form];
    if (fn) fn(Object.fromEntries(new FormData(form).entries()), form);
  }

  function onDocumentChange(e) {
    const select = e.target.closest('[data-select]');
    if (!select) return;
    const base = select.dataset.base || location.hash.replace(/^#/, '');
    const param = select.dataset.param || 'filter';
    location.hash = base + (select.value ? (base.indexOf('?') > -1 ? '&' : '?') + param + '=' + encodeURIComponent(select.value) : '');
  }

  function onKeydown(e) {
    if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
      const s = $('#global-search');
      if (s) { e.preventDefault(); s.focus(); }
    }
    if (e.key === 'Escape') {
      const box = $('#search-results'); if (box) box.hidden = true;
      const n = $('#notif-panel'); if (n) n.hidden = true;
    }
  }

  function onSearchInput() {
    const input = $('#global-search');
    const box = $('#search-results');
    if (!input || !box) return;
    const term = input.value.trim();
    clearTimeout(state.searchTimer);
    if (term.length < 2) { box.hidden = true; return; }
    state.searchTimer = setTimeout(async () => {
      try {
        const data = await api('/search?q=' + encodeURIComponent(term));
        if (!data.results.length) {
          box.innerHTML = '<div class="search-empty">No matches for “' + esc(term) + '”</div>';
        } else {
          const routes = { Property: 'properties', Tenant: 'tenants', Owner: 'owners', Contact: 'crm-contacts', Bill: 'bills' };
          box.innerHTML = data.results.map((r) =>
            '<a class="search-hit" href="#/' + (routes[r.type] || 'properties') + '/' + r.id + '">' +
            '<span class="hit-type">' + esc(r.type) + '</span><span class="hit-label">' + esc(r.label) + '</span>' +
            '<span class="hit-sub">' + esc(r.sub || '') + '</span></a>'
          ).join('');
        }
        box.hidden = false;
      } catch (err) { box.hidden = true; }
    }, 180);
  }

  // ---------------------------------------------------------------- actions registry (filled by screens.js)

  async function start() {
    try {
      state.boot = await api('/bootstrap');
    } catch (err) {
      $('#app').innerHTML = '<div class="boot-error">PropertyMate could not reach its API.<br><small>' + esc(err.message) + '</small></div>';
      return;
    }
    shell();
    window.addEventListener('hashchange', render);
    await render();
  }

  window.PM = window.PM || {};
  Object.assign(window.PM, {
    state, api, queryString, esc, fmt, icon, pill, label, tone, table, empty, stat, card, tabs,
    barPair, donut, progress, toast, modal, field, render, start, $, $$, skeleton,
    actions: window.PM.actions || {}, forms: window.PM.forms || {}, screens: window.PM.screens || {},
  });
})();
