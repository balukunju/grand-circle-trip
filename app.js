(function () {
  var mapEl = document.getElementById("map");
  var statusEl = document.getElementById("map-status");
  var errorEl = document.getElementById("map-error");
  var showAllBtn = document.getElementById("show-all");

  function showMapError() {
    if (errorEl) errorEl.hidden = false;
  }

  if (!window.L || !window.TRIP || !mapEl) {
    showMapError();
    return;
  }

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var active = null;
  var markerByN = {};
  var fullBounds = L.latLngBounds([]);

  var map = L.map(mapEl, {
    scrollWheelZoom: true,
    tapTolerance: 15,
    zoomSnap: 0.25,
    zoomDelta: 0.5
  });

  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);

  L.control.scale({ imperial: true, metric: false, position: "bottomleft" }).addTo(map);

  window.TRIP.routes.forEach(function (route) {
    route.casing = L.polyline(route.latlngs, {
      color: "#ffffff",
      weight: 7.5,
      opacity: 0.9,
      lineJoin: "round",
      lineCap: "round"
    }).addTo(map);
    route.line = L.polyline(route.latlngs, {
      color: route.color,
      weight: 4.5,
      opacity: 0.95,
      lineJoin: "round",
      lineCap: "round"
    }).addTo(map);
    function select() { showDay(route.day); }
    route.casing.on("click", select);
    route.line.on("click", select);
    fullBounds.extend(route.line.getBounds());
  });

  window.TRIP.stops.forEach(function (stop) {
    fullBounds.extend([stop.lat, stop.lon]);
    var marker = L.marker([stop.lat, stop.lon], {
      icon: L.divIcon({
        className: "pin-icon",
        html: '<span class="pin pin-' + stop.kind + " pin-n" + stop.n + '">' + stop.n + "</span>",
        iconSize: [32, 32],
        iconAnchor: [16, 16],
        popupAnchor: [0, -18]
      }),
      title: stop.name,
      alt: "Stop " + stop.n + ": " + stop.name,
      riseOnHover: true
    }).addTo(map);
    var popupWidth = Math.max(180, Math.min(300, mapEl.clientWidth - 56));
    marker.bindPopup(popupHtml(stop), {
      maxWidth: popupWidth,
      minWidth: Math.min(200, popupWidth),
      autoPanPaddingTopLeft: [12, 12],
      autoPanPaddingBottomRight: [12, 28],
      keepInView: true
    });
    markerByN[stop.n] = marker;
  });

  mapEl.dataset.routes = String(window.TRIP.routes.length);
  mapEl.dataset.stops = String(window.TRIP.stops.length);

  function popupHtml(stop) {
    return (
      '<div class="popup">' +
        '<p class="popup-kicker">Stop ' + stop.n + "</p>" +
        "<h3>" + escapeHtml(stop.name) + "</h3>" +
        '<div class="popup-body">' + stop.description + "</div>" +
        '<a class="popup-link" href="' + escapeHtml(stop.mapsUrl) + '" target="_blank" rel="noopener noreferrer">Google Maps pin</a>' +
      "</div>"
    );
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function stopsFor(n) {
    var card = document.querySelector('article.day[data-show-day="' + n + '"]');
    if (!card || !card.dataset.stops) return [];
    return card.dataset.stops.split(",").map(Number);
  }

  function statusFor(n) {
    if (n == null) return "Full loop · San Jose to San Jose";
    var card = document.querySelector('article.day[data-show-day="' + n + '"]');
    if (!card) return "Day " + n;
    return "Day " + n + " · " + card.querySelector(".day-date").textContent.trim() + " · " + card.querySelector("h3").textContent.trim();
  }

  function paint() {
    window.TRIP.routes.forEach(function (route) {
      var selected = active != null && route.day === active;
      var on = active == null || selected;
      route.line.setStyle({ opacity: on ? 0.95 : 0.18, weight: selected ? 6.5 : 4.5 });
      route.casing.setStyle({ opacity: on ? 0.9 : 0.12, weight: selected ? 10 : 7.5 });
      if (selected) {
        route.casing.bringToFront();
        route.line.bringToFront();
      }
    });

    var wanted = active == null ? null : stopsFor(active);
    Object.keys(markerByN).forEach(function (key) {
      var n = Number(key);
      var marker = markerByN[key];
      var el = marker.getElement();
      if (!el) return;
      var pin = el.querySelector(".pin");
      var on = wanted == null || wanted.indexOf(n) !== -1;
      pin.classList.toggle("is-active", wanted != null && on);
      pin.classList.toggle("is-dim", !on);
      var kind = pin.classList.contains("pin-base") ? 260 : pin.classList.contains("pin-home") ? 80 : 0;
      marker.setZIndexOffset((on ? 400 : 0) + kind);
    });

    document.querySelectorAll("article.day").forEach(function (card) {
      var on = String(active) === card.dataset.showDay;
      card.classList.toggle("is-active", on);
      if (on) card.setAttribute("aria-current", "true");
      else card.removeAttribute("aria-current");
      var btn = card.querySelector(".show-btn");
      if (!btn) return;
      btn.textContent = on ? "Showing on map" : "Show on map";
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });

    document.querySelectorAll(".legend button[data-show-day]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(active) === btn.dataset.showDay ? "true" : "false");
    });

    if (showAllBtn) showAllBtn.setAttribute("aria-pressed", active == null ? "true" : "false");
    if (statusEl) statusEl.textContent = statusFor(active);
    mapEl.dataset.activeDay = active == null ? "" : String(active);
  }

  function revealMap() {
    var section = document.getElementById("map-section");
    var rect = section.getBoundingClientRect();
    if (rect.bottom < 90 || rect.top > window.innerHeight * 0.35) {
      section.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    }
  }

  function showDay(n) {
    n = Number(n);
    active = n;
    map.closePopup();
    paint();
    var route = window.TRIP.routes.find(function (item) { return item.day === n; });
    if (route) {
      map.fitBounds(route.line.getBounds(), { padding: [28, 28], maxZoom: 13, animate: !reduce });
    } else {
      var zion = window.TRIP.stops.find(function (stop) { return stop.n === 4; });
      map.setView([zion.lat, zion.lon], 12, { animate: !reduce });
    }
    revealMap();
  }

  function showAll() {
    active = null;
    map.closePopup();
    paint();
    map.fitBounds(fullBounds, { padding: [24, 24], animate: !reduce });
    revealMap();
  }

  function publish() {
    var center = map.getCenter();
    var bounds = map.getBounds();
    mapEl.dataset.lat = center.lat.toFixed(3);
    mapEl.dataset.lng = center.lng.toFixed(3);
    mapEl.dataset.zoom = map.getZoom().toFixed(2);
    mapEl.dataset.south = bounds.getSouth().toFixed(3);
    mapEl.dataset.north = bounds.getNorth().toFixed(3);
    mapEl.dataset.west = bounds.getWest().toFixed(3);
    mapEl.dataset.east = bounds.getEast().toFixed(3);
  }

  map.on("moveend", publish);

  document.body.addEventListener("click", function (event) {
    if (event.target.closest("a")) return;
    var trigger = event.target.closest("[data-show-day]");
    if (!trigger) return;
    showDay(trigger.dataset.showDay);
  });

  if (showAllBtn) showAllBtn.addEventListener("click", showAll);

  window.addEventListener("resize", function () { map.invalidateSize(); });

  map.invalidateSize();
  map.fitBounds(fullBounds, { padding: [24, 24], animate: false });
  paint();
  publish();
})();
