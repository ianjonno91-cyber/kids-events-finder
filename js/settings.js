const Settings = (() => {
  const DEFAULTS = {
    ticketmasterKey: '',
    skiddleKey: '',
    openRouteKey: '',
    postcode: 'M20 2BG',
    lat: 53.4084,
    lng: -2.2234,
    radiusMiles: 60,
  };

  function get(key) {
    return localStorage.getItem('kef_' + key) || DEFAULTS[key] || '';
  }

  function set(key, value) {
    localStorage.setItem('kef_' + key, value);
  }

  function getAll() {
    const result = {};
    Object.keys(DEFAULTS).forEach(k => {
      const stored = localStorage.getItem('kef_' + k);
      result[k] = stored !== null ? (typeof DEFAULTS[k] === 'number' ? Number(stored) : stored) : DEFAULTS[k];
    });
    return result;
  }

  function setAll(obj) {
    Object.keys(obj).forEach(k => set(k, obj[k]));
  }

  function hasApiKeys() {
    return !!(get('ticketmasterKey') || get('skiddleKey'));
  }

  return { get, set, getAll, setAll, hasApiKeys, DEFAULTS };
})();
