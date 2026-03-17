const Distance = (() => {
  const cache = {};

  async function getDrivingDistance(originLat, originLng, destLat, destLng) {
    const key = `${originLat},${originLng}-${destLat},${destLng}`;

    // Check memory cache
    if (cache[key]) return cache[key];

    // Check sessionStorage
    const stored = sessionStorage.getItem('dist_' + key);
    if (stored) { cache[key] = JSON.parse(stored); return cache[key]; }

    const apiKey = Settings.get('openRouteKey');
    if (!apiKey) return { distance: null, duration: null, error: 'No API key' };
    if (!destLat || !destLng) return { distance: null, duration: null, error: 'No coordinates' };

    try {
      const res = await fetch(
        `https://api.openrouteservice.org/v2/directions/driving-car?api_key=${apiKey}&start=${originLng},${originLat}&end=${destLng},${destLat}`
      );
      if (!res.ok) throw new Error(`ORS ${res.status}`);
      const data = await res.json();

      const seg = data.features?.[0]?.properties?.summary;
      if (!seg) throw new Error('No route found');

      const result = {
        distance: seg.distance, // meters
        duration: seg.duration, // seconds
        distanceMiles: (seg.distance / 1609.34).toFixed(1),
        durationMins: Math.round(seg.duration / 60),
        error: null,
      };

      cache[key] = result;
      sessionStorage.setItem('dist_' + key, JSON.stringify(result));
      return result;
    } catch (err) {
      return { distance: null, duration: null, error: err.message };
    }
  }

  function formatDistance(result) {
    if (result.error || !result.distanceMiles) return 'Distance unavailable';
    const hrs = Math.floor(result.durationMins / 60);
    const mins = result.durationMins % 60;
    const timeStr = hrs > 0 ? `${hrs}h ${mins}m` : `${mins} min`;
    return `${result.distanceMiles} miles (${timeStr} drive)`;
  }

  return { getDrivingDistance, formatDistance };
})();
