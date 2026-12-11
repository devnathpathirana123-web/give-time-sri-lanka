import { countries } from './activity-data.js';

export const activityRegions = {
  lk: { bounds: [[5.85, 79.48], [9.93, 82.0]], minZoom: 6, maxBounds: [[3.75, 76.5], [11.7, 85.15]] },
  in: { bounds: [[7.9, 68], [36.0, 97.6]], minZoom: 3, maxBounds: [[3, 63], [41, 102]] },
  both: { bounds: [[5.75, 68], [36.0, 97.6]], minZoom: 3, maxBounds: [[2, 63], [41, 102]] }
};

export function activityMapLocations(listings, places, country, activityHref) {
  const counts = new Map();
  let mappedCount = 0;
  for (const listing of listings) {
    const ids = (listing.places || []).filter(id => places[id] && (country === 'both' || places[id].country === country));
    if (ids.length) mappedCount += 1;
    for (const id of ids) counts.set(id, (counts.get(id) || 0) + 1);
  }

  const locations = [...counts].map(([id, count]) => {
    const place = places[id];
    return {
      id,
      name: place.name,
      locality: [place.region, countries[place.country]].filter(Boolean).join(', '),
      organisationName: count === 1 ? '1 listing' : count + ' listings',
      point: place.point,
      precision: 'area',
      activityHref: activityHref(place.country, id)
    };
  }).sort((a, b) => a.name.localeCompare(b.name));

  return { locations, mappedCount };
}
