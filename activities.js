import { countries, activityData, activityListings, matchingActivities } from './activity-data.js';
import { locationExplorer } from './map.js';
import { activityMapLocations, activityRegions } from './activity-map-view.js';

const country = new URLSearchParams(location.search).get('country');
const status = document.querySelector('#finder-status');
const pageSize = 24;

function element(tag, text = '', className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function externalLink(label, href, className) {
  const link = element('a', label, className);
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener';
  return link;
}

function preferencesURL(interests) {
  const params = new URLSearchParams();
  if (Object.hasOwn(countries, country)) params.set('country', country);
  for (const interest of interests) params.append('interest', interest);
  return './' + (params.size ? '?' + params : '') + '#find';
}

function activityCard(entry, fieldNames, selected) {
  const card = element('article', '', 'card activity-card' + (entry.published ? '' : ' tone-1'));
  const metadata = element('div', '', 'card-meta');
  metadata.append(element('span', entry.countryLabel, 'pill'), element('span', entry.type, 'route'));
  card.append(metadata, element('h3', entry.name));
  if (entry.location) card.append(element('p', entry.location, 'location'));
  card.append(element('p', entry.summary, 'overview'));
  const relevant = selected.length ? entry.interests.filter(id => selected.includes(id)) : entry.interests;
  card.append(element('p', relevant.map(id => fieldNames.get(id)).join(' · '), 'interest-summary'));
  const eligibility = element('p', '', 'finder-eligibility');
  eligibility.append(element('strong', 'Eligibility'), entry.eligibility);
  card.append(eligibility);

  const details = element('details');
  details.append(element('summary', entry.published ? 'Participation and fees' : 'Enquiry details'));
  const facts = element('dl');
  const rows = [
    ['Current intake', entry.timing],
    ['Requirements', entry.requirements],
    ['Steps', entry.steps],
    ['Fees and funding', entry.fee],
    ['Registry ID', entry.registry]
  ];
  for (const [label, value] of rows) {
    if (value) facts.append(element('dt', label), element('dd', value));
  }
  details.append(facts);
  if (entry.source !== entry.link) details.append(externalLink('Source listing', entry.source, 'source'));
  card.append(details, externalLink(entry.published ? 'Open programme page' : 'Open enquiry route', entry.link, 'cta'));
  return card;
}

function renderMatches(entries, fields, selected, placeIndex, place) {
  const search = document.querySelector('#match-search');
  const type = document.querySelector('#match-type');
  const count = document.querySelector('#match-count');
  const grid = document.querySelector('#match-grid');
  const pages = document.querySelector('#match-pages');
  const pageLabel = document.querySelector('#page-label');
  const previous = document.querySelector('#prev-page');
  const next = document.querySelector('#next-page');
  const fieldNames = new Map(fields.map(field => [field.id, field.name]));
  const params = new URLSearchParams(location.search);
  search.value = params.get('q') || '';
  type.value = ['published', 'enquiry'].includes(params.get('kind')) ? params.get('kind') : '';
  let page = Number(params.get('page')) || 1;
  if (!Number.isSafeInteger(page) || page < 1) page = 1;

  document.querySelector('#match-interests').textContent = selected.length
    ? selected.map(id => fieldNames.get(id)).join(' · ')
    : 'All fields of interest';
  document.querySelector('#edit-interests').href = preferencesURL(selected);
  count.tabIndex = -1;
  const mapLink = document.querySelector('#matches-map');
  const mapRoot = document.querySelector('#match-explorer');
  const coverage = document.querySelector('#match-map-coverage');
  let updateMapLocations;
  function cityLink(_code, id) {
    const next = new URLSearchParams(params);
    next.set('place', id);
    next.delete('page');
    return '?' + next;
  }
  if (place) {
    const filter = document.querySelector('#match-place');
    const clear = element('a', 'Clear location');
    const clearParams = new URLSearchParams(params);
    clearParams.delete('place');
    clearParams.delete('page');
    clear.href = '?' + clearParams;
    filter.append('Location: ' + place.name, clear);
    filter.hidden = false;
  }

  function updateResults({ refreshMap = true } = {}) {
    const results = matchingActivities(entries, country, selected, fieldNames, {
      query: search.value, kind: type.value, place: place?.id
    });
    const totalPages = Math.max(1, Math.ceil(results.length / pageSize));
    page = Math.min(page, totalPages);
    const start = (page - 1) * pageSize;
    const end = Math.min(start + pageSize, results.length);
    const published = results.filter(entry => entry.published).length;
    count.textContent = results.length
      ? `Showing ${(start + 1).toLocaleString('en')}–${end.toLocaleString('en')} of ${results.length.toLocaleString('en')} · ${published.toLocaleString('en')} published · ${(results.length - published).toLocaleString('en')} enquiry leads`
      : '0 matching listings';
    grid.replaceChildren(...(results.length
      ? results.slice(start, end).map(entry => activityCard(entry, fieldNames, selected))
      : [element('p', 'No listings match. Try a different search or edit your interests.', 'empty')]));
    pages.hidden = totalPages === 1;
    previous.disabled = page <= 1;
    next.disabled = page >= totalPages;
    pageLabel.textContent = `Page ${page} of ${totalPages}`;

    for (const [key, value] of [['q', search.value.trim()], ['kind', type.value], ['page', page > 1 ? page : '']]) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    history.replaceState(null, '', '?' + params);
    const mapParams = new URLSearchParams(params);
    mapParams.delete('page');
    mapLink.href = './maps.html?' + mapParams;

    if (refreshMap && placeIndex) {
      const { locations, mappedCount } = activityMapLocations(results, placeIndex, country, cityLink);
      coverage.textContent = mappedCount
        ? `${mappedCount.toLocaleString('en')} of ${results.length.toLocaleString('en')} matches have a mapped town or city.`
        : 'No matches have a mapped town or city for these filters.';
      if (updateMapLocations) {
        updateMapLocations(locations);
      } else {
        updateMapLocations = locationExplorer(mapRoot, locations, {
          region: activityRegions[country],
          initialPlace: place?.id,
          showEmptyMap: true
        });
      }
    }
  }

  search.addEventListener('input', () => { page = 1; updateResults(); });
  type.addEventListener('change', () => { page = 1; updateResults(); });
  for (const [button, delta] of [[previous, -1], [next, 1]]) {
    button.addEventListener('click', () => {
      page += delta;
      updateResults({ refreshMap: false });
      count.focus();
    });
  }
  document.querySelector('#matches').hidden = false;
  if (!placeIndex) {
    mapRoot.hidden = true;
    coverage.textContent = 'Map data could not load. The matching activities are still available.';
  }
  updateResults();
}

try {
  const params = new URLSearchParams(location.search);
  const wantsResults = params.get('view') === 'results';
  if (!Object.hasOwn(countries, country) || !wantsResults) {
    location.replace(preferencesURL(params.getAll('interest')));
  } else {
    const { fields, entries } = await activityData('activities-catalogue');
    const selected = fields.filter(field => params.getAll('interest').includes(field.id)).map(field => field.id);
    const all = params.get('all') === '1';
    if (!selected.length && !all) {
      location.replace(preferencesURL([]));
    } else {
      document.title = 'Activity matches · Give Time';
      document.querySelector('[data-country]').textContent = countries[country];
      const placeId = params.get('place');
      const [listings, placeIndex] = await Promise.all([
        activityListings(entries, country),
        activityData('activity-map-places').catch(() => null)
      ]);
      const place = placeIndex && Object.hasOwn(placeIndex, placeId) ? { ...placeIndex[placeId], id: placeId } : null;
      renderMatches(listings, fields, all ? [] : selected, placeIndex, place);
      status.hidden = true;
    }
  }
} catch (error) {
  console.error(error);
  status.textContent = 'The activity finder could not load. Reload this page to try again.';
}
