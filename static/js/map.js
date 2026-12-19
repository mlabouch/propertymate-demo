/* PropertyMate - property map: management portfolio and sales listings */
(function () {
  'use strict';

  const P = window.PM;
  const { api, esc, fmt, icon, stat } = P;
  const screens = P.screens;
  const actions = P.actions;

  const S = { map: null, layer: 'all', data: null, markers: {}, mgmtGroup: null, salesGroup: null, mgmtMarkers: [], salesMarkers: [], embeddedMap: null };

  function color(m) {
    if (m.kind === 'management') return m.status === 'vacant' ? '#b42318' : '#0d5c4d';
    if (m.type === 'Rent') return '#1d5f9e';
    if (m.status === 'Under offer') return '#8a5a00';
    return '#b1832f';
  }

  function statusLabel(m) {
    if (m.kind === 'management') return m.status === 'vacant' ? 'Vacant' : 'Leased';
    return m.status;
  }

  function kindLabel(m) {
    if (m.kind === 'management') return 'Portfolio';
    return m.type === 'Rent' ? 'Leasing' : 'Sales';
  }

  function priceLabel(m) {
    if (m.kind === 'management') return fmt.money(m.rent) + '/wk';
    if (m.type === 'Rent') return fmt.money(m.price) + '/wk';
    return fmt.money(m.price);
  }

  function visible() {
    return (S.data.markers || []).filter(function (m) {
      return m.lat && m.lng && (S.layer === 'all' || m.kind === S.layer);
    });
  }

  function popupHtml(m) {
    var detail;
    if (m.kind === 'management') {
      detail = (m.beds || 0) + ' bed · ' + (m.baths || 0) + ' bath · ' + esc(m.type) +
        (m.tenant ? ' · Tenant ' + esc(m.tenant) : '');
    } else {
      detail = (m.agent ? 'Agent ' + esc(m.agent) : '') + (m.days !== undefined ? ' · ' + m.days + ' days on market' : '');
    }
    var link = m.kind === 'management' ? 'Open property' : (m.embedded ? 'Open property map' : 'Open CRM listings');
    return '<div class="map-pop">' +
      '<span class="tag">' + esc(kindLabel(m)) + ' · ' + esc(statusLabel(m)) + '</span>' +
      '<h3>' + esc(m.title) + '</h3>' +
      '<p>' + esc(m.suburb) + ' · ' + detail + '</p>' +
      '<div class="map-pop-price">' + priceLabel(m) + '</div>' +
      '<a class="btn primary sm" href="' + esc(m.href) + '">' + link + '</a>' +
      '</div>';
  }

  function clusterGroup(markers, cls) {
    return L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 42,
      iconCreateFunction: function (cluster) {
        var n = cluster.getChildCount();
        var size = n < 10 ? 34 : n < 30 ? 40 : 46;
        return L.divIcon({
          html: '<div class="pm-cluster ' + cls + '">' + n + '</div>',
          className: 'pm-cluster-wrap',
          iconSize: [size, size],
        });
      },
    }).addLayers(markers);
  }

  function addTiles(map, warningId) {
    var osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      subdomains: 'abc', maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    });
    var fallback = L.tileLayer('https://tile.openstreetmap.de/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; OpenStreetMap contributors',
    });
    osm.addTo(map);
    var errors = 0;
    osm.on('tileerror', function () {
      errors += 1;
      if (errors === 4) {
        map.removeLayer(osm);
        fallback.addTo(map);
        if (warningId) {
          var warning = document.getElementById(warningId);
          if (warning) warning.hidden = false;
        }
      }
    });
  }

  function initMap(data, layer) {
    if (S.map) { S.map.remove(); S.map = null; }
    S.data = data;
    S.layer = layer;
    S.markers = {};
    S.mgmtMarkers = [];
    S.salesMarkers = [];

    var el = document.getElementById('property-map');
    if (!el || !window.L) {
      if (el) el.innerHTML = '<div class="map-unavailable">The map library could not be loaded. Check your connection and reload.</div>';
      return;
    }

    var markers = data.markers.filter(function (m) { return m.lat && m.lng; });
    S.data.markers = markers;
    markers.forEach(function (m) {
      var pin = L.divIcon({
        className: 'pm-marker',
        html: '<span class="pm-pin" style="background:' + color(m) + '">' + icon('home') + '</span>',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        popupAnchor: [0, -12],
      });
      var marker = L.marker([m.lat, m.lng], { icon: pin, title: m.title });
      marker.bindPopup(popupHtml(m), { maxWidth: 280, minWidth: 230 });
      marker.bindTooltip(esc(m.title), { direction: 'top', offset: [0, -12] });
      S.markers[m.kind + '-' + m.id] = marker;
      (m.kind === 'management' ? S.mgmtMarkers : S.salesMarkers).push(marker);
    });

    S.mgmtGroup = clusterGroup(S.mgmtMarkers, 'mgmt');
    S.salesGroup = clusterGroup(S.salesMarkers, 'sales');

    S.map = L.map(el, { zoomControl: true, scrollWheelZoom: true, attributionControl: true });
    S.map.setView([data.center.lat, data.center.lng], 11);
    addTiles(S.map, 'map-warning');

    applyLayer();
    renderList();

    if (data.markers.some(function (m) { return m.lat && m.lng; })) {
      var bounds = L.latLngBounds(visible().map(function (m) { return [m.lat, m.lng]; }));
      if (bounds.isValid()) S.map.fitBounds(bounds.pad(0.18));
    }
  }

  function applyLayer() {
    if (!S.map) return;
    S.map.removeLayer(S.mgmtGroup);
    S.map.removeLayer(S.salesGroup);
    if (S.layer === 'all' || S.layer === 'management') S.map.addLayer(S.mgmtGroup);
    if (S.layer === 'all' || S.layer === 'sales') S.map.addLayer(S.salesGroup);
    var items = visible();
    if (items.length) {
      var bounds = L.latLngBounds(items.map(function (m) { return [m.lat, m.lng]; }));
      S.map.fitBounds(bounds.pad(0.18));
    }
  }

  function renderList() {
    var list = document.getElementById('map-list');
    var count = document.getElementById('map-count');
    if (!list) return;
    var items = visible();
    if (count) count.textContent = items.length + ' shown';
    list.innerHTML = items.map(function (m) {
      return '<button class="map-item" data-action="map-focus" data-key="' + esc(m.kind + '-' + m.id) + '">' +
        '<span class="map-dot" style="background:' + color(m) + '"></span>' +
        '<span class="map-item-main"><b>' + esc(m.title) + '</b><small>' + esc(m.suburb) + ' · ' + esc(kindLabel(m)) + ' · ' + esc(statusLabel(m)) + '</small></span>' +
        '<span class="map-item-price">' + priceLabel(m) + '</span>' +
        '</button>';
    }).join('') || '<div class="map-empty">No properties in this layer.</div>';
  }

  function mountListingsMap(rows) {
    if (S.embeddedMap) { S.embeddedMap.remove(); S.embeddedMap = null; }
    var el = document.getElementById('listings-map');
    if (!el) return;
    if (!window.L) {
      el.innerHTML = '<div class="map-unavailable">The map library could not be loaded. Check your connection and reload.</div>';
      return;
    }
    var markers = (rows || []).filter(function (r) { return r.lat && r.lng; }).map(function (r) {
      return {
        kind: 'sales', id: r.id, title: r.address, suburb: r.suburb, lat: r.lat, lng: r.lng,
        status: r.status, type: r.type, price: r.price, agent: r.agent_name, days: r.days_on_market,
        href: '#/map?layer=sales', embedded: true,
      };
    });
    if (!markers.length) {
      el.innerHTML = '<div class="map-empty">No mapped listings yet.</div>';
      return;
    }
    var map = L.map(el, { zoomControl: true, scrollWheelZoom: false, attributionControl: true });
    addTiles(map, null);
    var layerMarkers = markers.map(function (m) {
      var pin = L.divIcon({
        className: 'pm-marker',
        html: '<span class="pm-pin" style="background:' + color(m) + '">' + icon('home') + '</span>',
        iconSize: [28, 28], iconAnchor: [14, 14], popupAnchor: [0, -12],
      });
      var marker = L.marker([m.lat, m.lng], { icon: pin, title: m.title });
      marker.bindPopup(popupHtml(m), { maxWidth: 280, minWidth: 230 });
      marker.bindTooltip(esc(m.title), { direction: 'top', offset: [0, -12] });
      return marker;
    });
    var group = clusterGroup(layerMarkers, 'sales');
    map.addLayer(group);
    var bounds = L.latLngBounds(markers.map(function (m) { return [m.lat, m.lng]; }));
    if (bounds.isValid()) map.fitBounds(bounds.pad(0.25));
    S.embeddedMap = map;
  }

  P.mountListingsMap = mountListingsMap;

  screens.map = async function (parts, query) {
    var layer = query.get('layer') || 'all';
    if (['all', 'management', 'sales'].indexOf(layer) === -1) layer = 'all';
    var data = await api('/map');
    var markers = data.markers || [];
    var suburbs = {};
    markers.forEach(function (m) { suburbs[m.suburb] = true; });
    var weekly = markers.filter(function (m) { return m.kind === 'management' && m.status !== 'vacant'; })
      .reduce(function (a, m) { return a + (m.rent || 0); }, 0);
    var counts = data.counts || { management: 0, sales: 0 };

    var html =
      '<div class="kpi-grid four">' +
        stat('Managed properties', String(counts.management), 'Across the rent roll', { icon: 'home' }) +
        stat('Sales listings', String(counts.sales), 'For sale in the CRM', { icon: 'pin' }) +
        stat('Suburbs covered', String(Object.keys(suburbs).length), 'Inner west, north shore and east', { icon: 'building' }) +
        stat('Weekly rent', fmt.money(weekly), 'Under management', { icon: 'cash' }) +
      '</div>' +
      '<div class="map-layout">' +
        '<div class="map-panel">' +
          '<div id="property-map" class="map-canvas"></div>' +
          '<div class="map-legend">' +
            '<span><i style="background:#0d5c4d"></i>Managed · leased</span>' +
            '<span><i style="background:#b42318"></i>Managed · vacant</span>' +
            '<span><i style="background:#b1832f"></i>Sale listing</span>' +
            '<span><i style="background:#8a5a00"></i>Under offer</span>' +
          '</div>' +
          '<div class="map-warning" id="map-warning" hidden>Basemap tiles are unavailable — pins and links still work offline.</div>' +
        '</div>' +
        '<aside class="map-side">' +
          '<div class="map-side-head">' +
            '<div class="map-side-title"><b>Properties</b><span class="muted small" id="map-count"></span></div>' +
            '<div class="chips" id="map-layers">' +
              '<button class="chip map-layer-chip ' + (layer === 'all' ? 'active' : '') + '" data-action="map-layer" data-layer="all">All <b>' + (counts.management + counts.sales) + '</b></button>' +
              '<button class="chip map-layer-chip ' + (layer === 'management' ? 'active' : '') + '" data-action="map-layer" data-layer="management">Management <b>' + counts.management + '</b></button>' +
              '<button class="chip map-layer-chip ' + (layer === 'sales' ? 'active' : '') + '" data-action="map-layer" data-layer="sales">Sales <b>' + counts.sales + '</b></button>' +
            '</div>' +
          '</div>' +
          '<div class="map-list" id="map-list"></div>' +
        '</aside>' +
      '</div>';

    return {
      title: 'Property map',
      subtitle: counts.management + ' managed properties and ' + counts.sales + ' sales listings across Sydney',
      html: html,
      after: function () { initMap(data, layer); },
    };
  };

  actions['map-layer'] = function (el) {
    S.layer = el.dataset.layer;
    P.$$('.map-layer-chip').forEach(function (c) {
      c.classList.toggle('active', c.dataset.layer === S.layer);
    });
    applyLayer();
    renderList();
  };

  actions['map-focus'] = function (el) {
    var marker = S.markers[el.dataset.key];
    if (!marker || !S.map) return;
    var group = S.mgmtMarkers.indexOf(marker) > -1 ? S.mgmtGroup : S.salesGroup;
    group.zoomToShowLayer(marker, function () {
      marker.openPopup();
      S.map.setView(marker.getLatLng(), Math.max(S.map.getZoom(), 15));
    });
  };

  window.addEventListener('hashchange', function () {
    var raw = location.hash.replace(/^#/, '') || '/';
    if (raw.indexOf('/map') !== 0 && S.map) {
      S.map.remove();
      S.map = null;
    }
    if (raw.indexOf('/crm-listings') !== 0 && S.embeddedMap) {
      S.embeddedMap.remove();
      S.embeddedMap = null;
    }
  });
})();
