const Ticketmaster = (() => {
  async function fetchEvents(apiKey, lat, lng, radiusMiles) {
    if (!apiKey) return [];

    const params = new URLSearchParams({
      apikey: apiKey,
      latlong: `${lat},${lng}`,
      radius: String(radiusMiles),
      unit: 'miles',
      classificationName: 'family',
      keyword: 'kids toddler children',
      sort: 'date,asc',
      size: '50',
    });

    try {
      const res = await fetch(`https://app.ticketmaster.com/discovery/v2/events.json?${params}`);
      if (!res.ok) throw new Error(`Ticketmaster ${res.status}`);
      const data = await res.json();

      if (!data._embedded || !data._embedded.events) return [];

      return data._embedded.events.map((e, idx) => {
        const venue = e._embedded?.venues?.[0] || {};
        const image = e.images?.find(i => i.ratio === '16_9' && i.width > 300) || e.images?.[0];
        const priceRange = e.priceRanges?.[0];
        const startDate = e.dates?.start;

        return {
          id: 'tm_' + e.id,
          source: 'ticketmaster',
          name: e.name || 'Unnamed Event',
          date: startDate?.localDate || '',
          time: startDate?.localTime || '',
          venue: venue.name || '',
          address: [venue.address?.line1, venue.city?.name, venue.postalCode].filter(Boolean).join(', '),
          lat: parseFloat(venue.location?.latitude) || 0,
          lng: parseFloat(venue.location?.longitude) || 0,
          image: image?.url || '',
          url: e.url || '',
          price: priceRange ? (priceRange.min === 0 ? 'Free' : `£${priceRange.min.toFixed(2)}${priceRange.max > priceRange.min ? ' - £' + priceRange.max.toFixed(2) : ''}`) : 'See website',
          popularity: e.rank || (50 - idx),
          description: e.info || e.pleaseNote || '',
        };
      });
    } catch (err) {
      console.warn('Ticketmaster fetch failed:', err.message);
      return [];
    }
  }

  return { fetchEvents };
})();
