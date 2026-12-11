import { locationExplorer } from './map.js';
import { activityMapLocations, activityRegions } from './activity-map-view.js';
import { countries, activityData, activityListings, matchingActivities } from './activity-data.js';

const params = new URLSearchParams(location.search);
const selectedCountry = params.get('country');
const country = Object.hasOwn(countries, selectedCountry) ? selectedCountry : 'both';
const explorer = document.querySelector('#activity-map');
const coverage = document.querySelector('#map-coverage');
const resultsLink = document.querySelector('#map-results');
const status = explorer.querySelector('[data-status]');

function resultsURL(code, place) {
  const next = new URLSearchParams(params);
  next.set('country', code);
  next.set('view', 'results');
  next.delete('page');
  if (!next.has('interest')) next.set('all', '1');
  if (place) next.set('place', place);
  else next.delete('place');
  return './activities.html?' + next;
}

for (const link of document.querySelectorAll('.map-countries a')) {
  const next = new URLSearchParams(params);
  const code = link.dataset.country;
  next.set('country', code);
  next.delete('place');
  link.href = '?' + next;
  if (code === country) link.setAttribute('aria-current', 'page');
}
resultsLink.href = resultsURL(country);

try {
  const [{ fields, entries }, places] = await Promise.all([
    activityData('activities-catalogue'),
    activityData('activity-map-places')
  ]);
  const fieldNames = new Map(fields.map(field => [field.id, field.name]));
  const selected = params.get('all') === '1'
    ? []
    : params.getAll('interest').filter(field => fieldNames.has(field));
  const kind = ['published', 'enquiry'].includes(params.get('kind')) ? params.get('kind') : '';
  const listings = await activityListings(entries, country);
  const matches = matchingActivities(listings, country, selected, fieldNames, { query: params.get('q') || '', kind });
  const { locations, mappedCount } = activityMapLocations(matches, places, country, resultsURL);

  if (selected.length) {
    document.querySelector('#map-page-title').textContent = 'Your matches on the map';
  }
  const label = new Intl.NumberFormat('en');
  coverage.textContent = `${label.format(mappedCount)} of ${label.format(matches.length)} listings have a mapped town or city in ${countries[country]}.`;
  if (locations.length) {
    locationExplorer(explorer, locations, {
      region: activityRegions[country],
      initialPlace: params.get('place')
    });
    explorer.querySelector('.map-tools').hidden = false;
  } else {
    status.textContent = 'No mapped towns match these filters. You can still browse the activity results.';
    explorer.querySelector('.map-layout').hidden = true;
  }
} catch (error) {
  console.error(error);
  status.textContent = 'Activity locations could not load. Try refreshing this page.';
  explorer.querySelector('.map-layout').hidden = true;
}
