const App = (() => {
  let currentEvents = [];
  let cardMap = null;

  // DOM refs
  const grid = document.getElementById('tileGrid');
  const statusText = document.getElementById('statusText');
  const loadingOverlay = document.getElementById('loadingOverlay');
  const settingsModal = document.getElementById('settingsModal');
  const cardOverlay = document.getElementById('cardOverlay');
  const cardExpanded = document.getElementById('cardExpanded');

  // Settings inputs
  const inputTmKey = document.getElementById('inputTmKey');
  const inputSkKey = document.getElementById('inputSkKey');
  const inputOrsKey = document.getElementById('inputOrsKey');
  const inputRadius = document.getElementById('inputRadius');
  const radiusValue = document.getElementById('radiusValue');

  function init() {
    registerServiceWorker();
    bindEvents();
    if (Settings.hasApiKeys()) {
      loadEvents();
    } else {
      showEmpty();
    }
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/service-worker.js').catch(() => {});
    }
  }

  // PWA install
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredPrompt = e;
  });

  function bindEvents() {
    document.getElementById('btnSettings').addEventListener('click', openSettings);
    document.getElementById('btnCloseSettings').addEventListener('click', closeSettings);
    document.getElementById('btnSaveSettings').addEventListener('click', saveSettings);
    document.getElementById('btnRefresh').addEventListener('click', loadEvents);

    inputRadius.addEventListener('input', () => {
      radiusValue.textContent = inputRadius.value;
    });

    // Close card overlay
    cardOverlay.addEventListener('click', e => {
      if (e.target === cardOverlay) closeCard();
    });
  }

  // --- Settings ---
  function openSettings() {
    const s = Settings.getAll();
    inputTmKey.value = s.ticketmasterKey;
    inputSkKey.value = s.skiddleKey;
    inputOrsKey.value = s.openRouteKey;
    inputRadius.value = s.radiusMiles;
    radiusValue.textContent = s.radiusMiles;
    settingsModal.classList.add('active');
  }

  function closeSettings() {
    settingsModal.classList.remove('active');
  }

  function saveSettings() {
    Settings.setAll({
      ticketmasterKey: inputTmKey.value.trim(),
      skiddleKey: inputSkKey.value.trim(),
      openRouteKey: inputOrsKey.value.trim(),
      radiusMiles: parseInt(inputRadius.value),
    });
    closeSettings();
    loadEvents();
  }

  // --- Load Events ---
  async function loadEvents() {
    if (!Settings.hasApiKeys()) {
      showEmpty();
      return;
    }

    showLoading(true);
    setStatus('Searching for kids events...');
    showSkeletons();

    const s = Settings.getAll();
    const lat = s.lat;
    const lng = s.lng;
    const radius = s.radiusMiles;

    try {
      const [tmEvents, skEvents] = await Promise.allSettled([
        Ticketmaster.fetchEvents(s.ticketmasterKey, lat, lng, radius),
        Skiddle.fetchEvents(s.skiddleKey, lat, lng, radius),
      ]);

      const allEvents = [
        ...(tmEvents.status === 'fulfilled' ? tmEvents.value : []),
        ...(skEvents.status === 'fulfilled' ? skEvents.value : []),
      ];

      if (allEvents.length === 0) {
        showLoading(false);
        showNoResults();
        return;
      }

      currentEvents = Events.normalize(allEvents);
      renderTiles(currentEvents);
      setStatus(`${currentEvents.length} events found near ${s.postcode}`);

      // Cache for offline
      try {
        localStorage.setItem('kef_cachedEvents', JSON.stringify(currentEvents));
        localStorage.setItem('kef_cachedAt', new Date().toISOString());
      } catch {}
    } catch (err) {
      console.error('Event load error:', err);
      // Try cached
      const cached = localStorage.getItem('kef_cachedEvents');
      if (cached) {
        currentEvents = JSON.parse(cached);
        const cachedAt = localStorage.getItem('kef_cachedAt');
        renderTiles(currentEvents);
        setStatus(`Showing cached events from ${new Date(cachedAt).toLocaleString()}`);
      } else {
        showNoResults('Failed to load events. Check your API keys.');
      }
    }

    showLoading(false);
  }

  // --- Rendering ---
  function showSkeletons() {
    grid.innerHTML = '';
    const sizes = ['large', 'small', 'small', 'medium', 'small', 'small', 'small', 'small'];
    sizes.forEach(s => {
      const div = document.createElement('div');
      div.className = `skeleton ${s}`;
      grid.appendChild(div);
    });
  }

  function renderTiles(events) {
    grid.innerHTML = '';
    events.forEach((event, idx) => {
      const tile = document.createElement('div');
      tile.className = `tile ${event.tileSize || ''}`;
      tile.setAttribute('role', 'button');
      tile.setAttribute('tabindex', '0');

      const imageStyle = event.image
        ? `background-image: url('${event.image}')`
        : `background-image: url('/images/placeholder.svg')`;

      const days = Events.daysUntil(event.date);
      const badgeClass = days <= 7 ? 'soon' : '';
      const badgeText = Events.dateBadge(event.date);

      tile.innerHTML = `
        <div class="tile-image" style="${imageStyle}"></div>
        <span class="tile-source">${event.source}</span>
        <span class="tile-price ${event.price === 'Free' ? 'free' : ''}">${event.price}</span>
        <div class="tile-content">
          <div class="tile-name">${escapeHtml(event.name)}</div>
          <span class="tile-date-badge ${badgeClass}">${badgeText}</span>
        </div>
      `;

      tile.addEventListener('click', () => openCard(event));
      tile.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCard(event); }
      });

      grid.appendChild(tile);
    });
  }

  function showEmpty() {
    grid.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">🎪</div>
        <h3>Welcome!</h3>
        <p>Tap the ⚙ icon to add your API keys and start discovering kids events near Manchester.</p>
      </div>
    `;
    setStatus('Configure API keys in Settings to get started');
  }

  function showNoResults(msg) {
    grid.innerHTML = `
      <div class="no-results">
        <div class="empty-state-icon">🔍</div>
        <h3>No Events Found</h3>
        <p>${msg || 'Try increasing your search radius or check back later.'}</p>
      </div>
    `;
  }

  // --- Expanded Card ---
  function openCard(event) {
    const heroStyle = event.image
      ? `background-image: url('${event.image}')`
      : `background-image: url('/images/placeholder.svg')`;

    cardExpanded.innerHTML = `
      <div class="card-hero" style="${heroStyle}">
        <button class="card-close" id="btnCloseCard">&times;</button>
        <div class="card-hero-title">
          <h2>${escapeHtml(event.name)}</h2>
        </div>
      </div>
      <div class="card-body">
        <div class="card-detail">
          <span class="card-detail-icon">📅</span>
          <div>
            <div class="card-detail-label">Date</div>
            <div class="card-detail-value">${Events.formatDate(event.date)}${event.time ? ' at ' + Events.formatTime(event.time) : ''}</div>
          </div>
        </div>
        <div class="card-detail">
          <span class="card-detail-icon">📍</span>
          <div>
            <div class="card-detail-label">Venue</div>
            <div class="card-detail-value">${escapeHtml(event.venue)}${event.address ? '<br>' + escapeHtml(event.address) : ''}</div>
          </div>
        </div>
        <div class="card-detail">
          <span class="card-detail-icon">💰</span>
          <div>
            <div class="card-detail-label">Price</div>
            <div class="card-detail-value">${escapeHtml(event.price)}</div>
          </div>
        </div>
        <div class="card-detail" id="cardDistance">
          <span class="card-detail-icon">🚗</span>
          <div>
            <div class="card-detail-label">Driving Distance</div>
            <div class="card-detail-value" id="distanceValue">Calculating...</div>
          </div>
        </div>
        ${event.description ? `
        <div class="card-detail">
          <span class="card-detail-icon">ℹ️</span>
          <div>
            <div class="card-detail-label">About</div>
            <div class="card-detail-value">${escapeHtml(event.description).substring(0, 300)}${event.description.length > 300 ? '...' : ''}</div>
          </div>
        </div>` : ''}
        <div class="card-map" id="cardMapContainer"></div>
        <div class="card-actions">
          <a href="${event.url}" target="_blank" rel="noopener" class="btn btn-primary btn-block" style="text-decoration:none">View Event ↗</a>
        </div>
      </div>
    `;

    document.getElementById('btnCloseCard').addEventListener('click', closeCard);
    cardOverlay.classList.add('active');
    document.body.style.overflow = 'hidden';

    // Render map
    setTimeout(() => renderMap(event), 100);

    // Fetch driving distance
    fetchDistance(event);
  }

  function closeCard() {
    cardOverlay.classList.remove('active');
    document.body.style.overflow = '';
    if (cardMap) { cardMap.remove(); cardMap = null; }
  }

  function renderMap(event) {
    const container = document.getElementById('cardMapContainer');
    if (!container || !event.lat || !event.lng) return;

    cardMap = L.map(container, { zoomControl: false, attributionControl: false }).setView([event.lat, event.lng], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
    }).addTo(cardMap);
    L.marker([event.lat, event.lng]).addTo(cardMap);

    // Show home marker
    const homeLat = Settings.get('lat') || Settings.DEFAULTS.lat;
    const homeLng = Settings.get('lng') || Settings.DEFAULTS.lng;
    L.marker([homeLat, homeLng], {
      icon: L.divIcon({ className: '', html: '<div style="font-size:24px">🏠</div>', iconSize: [24, 24], iconAnchor: [12, 12] })
    }).addTo(cardMap);

    // Fit bounds to show both markers
    cardMap.fitBounds([[event.lat, event.lng], [homeLat, homeLng]], { padding: [30, 30] });
  }

  async function fetchDistance(event) {
    const el = document.getElementById('distanceValue');
    if (!el) return;

    const homeLat = Settings.get('lat') || Settings.DEFAULTS.lat;
    const homeLng = Settings.get('lng') || Settings.DEFAULTS.lng;

    const result = await Distance.getDrivingDistance(homeLat, homeLng, event.lat, event.lng);
    el.textContent = Distance.formatDistance(result);
  }

  // --- Helpers ---
  function setStatus(text) {
    statusText.textContent = text;
  }

  function showLoading(show) {
    loadingOverlay.classList.toggle('active', show);
  }

  function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // Boot
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  return { loadEvents, openSettings };
})();
