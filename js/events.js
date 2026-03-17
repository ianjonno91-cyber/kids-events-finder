const Events = (() => {
  function normalize(allEvents) {
    // Filter out events with no date
    const valid = allEvents.filter(e => e.date);

    // Deduplicate by similar name + same date
    const unique = [];
    valid.forEach(event => {
      const dup = unique.find(u =>
        u.date === event.date && nameSimilarity(u.name, event.name) > 0.7
      );
      if (!dup) {
        unique.push(event);
      } else if (event.popularity > dup.popularity) {
        // Keep the more popular version
        Object.assign(dup, event);
      }
    });

    // Normalize popularity to 0-1 scale
    const pops = unique.map(e => e.popularity);
    const minPop = Math.min(...pops, 0);
    const maxPop = Math.max(...pops, 1);
    const range = maxPop - minPop || 1;

    unique.forEach(e => {
      e.popularityNorm = (e.popularity - minPop) / range;
    });

    // Sort by date ascending, then by time
    unique.sort((a, b) => {
      const dc = a.date.localeCompare(b.date);
      if (dc !== 0) return dc;
      return (a.time || '').localeCompare(b.time || '');
    });

    // Assign tile size based on popularity
    unique.forEach(e => {
      if (e.popularityNorm > 0.7) e.tileSize = 'large';
      else if (e.popularityNorm > 0.3) e.tileSize = 'medium';
      else e.tileSize = 'small';
    });

    return unique;
  }

  function nameSimilarity(a, b) {
    const la = a.toLowerCase().trim();
    const lb = b.toLowerCase().trim();
    if (la === lb) return 1;
    // Simple word overlap
    const wa = new Set(la.split(/\s+/));
    const wb = new Set(lb.split(/\s+/));
    let overlap = 0;
    wa.forEach(w => { if (wb.has(w)) overlap++; });
    return overlap / Math.max(wa.size, wb.size);
  }

  function formatDate(dateStr) {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr + 'T00:00:00');
      return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    } catch { return dateStr; }
  }

  function formatTime(timeStr) {
    if (!timeStr) return '';
    try {
      const [h, m] = timeStr.split(':');
      const hr = parseInt(h);
      return `${hr > 12 ? hr - 12 : hr}:${m} ${hr >= 12 ? 'PM' : 'AM'}`;
    } catch { return timeStr; }
  }

  function daysUntil(dateStr) {
    if (!dateStr) return Infinity;
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const d = new Date(dateStr + 'T00:00:00');
    return Math.ceil((d - now) / 86400000);
  }

  function dateBadge(dateStr) {
    const days = daysUntil(dateStr);
    if (days === 0) return 'Today';
    if (days === 1) return 'Tomorrow';
    if (days <= 7) return `In ${days} days`;
    return formatDate(dateStr);
  }

  return { normalize, formatDate, formatTime, daysUntil, dateBadge };
})();
