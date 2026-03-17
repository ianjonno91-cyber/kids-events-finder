const Skiddle = (() => {
  async function fetchEvents(apiKey, lat, lng, radiusMiles) {
    if (!apiKey) return [];

    const params = new URLSearchParams({
      api_key: apiKey,
      latitude: String(lat),
      longitude: String(lng),
      radius: String(radiusMiles),
      eventcode: 'KIDS',
      order: 'date',
      limit: '50',
    });

    try {
      const res = await fetch(`https://www.skiddle.com/api/v1/events/search/?${params}`);
      if (!res.ok) throw new Error(`Skiddle ${res.status}`);
      const data = await res.json();

      if (!data.results || !Array.isArray(data.results)) return [];

      return data.results.map(e => {
        return {
          id: 'sk_' + e.id,
          source: 'skiddle',
          name: e.eventname || 'Unnamed Event',
          date: e.date || '',
          time: e.openingtimes?.doorsopen || '',
          venue: e.venue?.name || '',
          address: [e.venue?.address, e.venue?.town, e.venue?.postcode].filter(Boolean).join(', '),
          lat: parseFloat(e.venue?.latitude) || 0,
          lng: parseFloat(e.venue?.longitude) || 0,
          image: e.largeimageurl || e.imageurl || '',
          url: e.link || '',
          price: e.entryprice === '0' || e.entryprice === '0.00' ? 'Free' : (e.entryprice ? `£${e.entryprice}` : 'See website'),
          popularity: parseInt(e.goingcount) || 0,
          description: e.description || '',
        };
      });
    } catch (err) {
      console.warn('Skiddle fetch failed:', err.message);
      return [];
    }
  }

  return { fetchEvents };
})();
