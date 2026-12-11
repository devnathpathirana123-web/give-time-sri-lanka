const countries = {
  lk: 'Sri Lanka',
  in: 'India',
  both: 'Sri Lanka and India'
};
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

async function loadData(name) {
  const response = await fetch('./data/activities-' + name + '.json');
  if (!response.ok) throw new Error('Could not load activities');
  return response.json();
}

function finderURL(interests, all = false) {
  const params = new URLSearchParams({ country });
  if (all) {
    params.set('view', 'results');
    params.set('all', '1');
  } else {
    for (const interest of interests) params.append('interest', interest);
  }
  return './activities.html?' + params;
}

function renderInterests(fields, selected) {
  const form = document.querySelector('#interest-form');
  form.elements.country.value = country;
  const grid = document.querySelector('#interest-grid');
  for (const field of fields) {
    const label = element('label', '', 'interest-choice');
    const checkbox = element('input');
    checkbox.type = 'checkbox';
    checkbox.name = 'interest';
    checkbox.value = field.id;
    checkbox.checked = selected.includes(field.id);
    const text = element('span');
    text.append(element('strong', field.name), element('small', field.description));
    label.append(checkbox, text);
    grid.append(label);
  }
  document.querySelector('#browse-all').href = finderURL([], true);
  const count = document.querySelector('#interest-count');
  const error = document.querySelector('#interest-error');
  const checkboxes = [...grid.querySelectorAll('input')];

  function updateCount() {
    const total = checkboxes.filter(checkbox => checkbox.checked).length;
    count.textContent = total + ' selected';
    if (total) error.hidden = true;
    return total;
  }

  updateCount();
  form.addEventListener('change', updateCount);
  form.addEventListener('submit', event => {
    if (updateCount()) return;
    event.preventDefault();
    error.hidden = false;
    checkboxes[0].focus();
  });
  document.querySelector('#interests').hidden = false;
}

function leadListing(entry, code) {
  const isIndia = code === 'in';
  const source = isIndia ? 'https://www.ivolunteer.in/organization/' : 'https://ngosec.gov.lk/about/registered-active-ngos';
  const search = new URLSearchParams({ searchvo_serve_with_this_org: entry.name, NoSearchCaching: 'true' });
  return {
    ...entry,
    countries: [code],
    countryLabel: countries[code],
    type: isIndia ? 'Volunteer partner enquiry' : 'NGO enquiry lead',
    summary: isIndia
      ? 'Listed as an iVolunteer partner. Check its search page for current opportunities.'
      : 'Listed in Sri Lanka’s NGO registry. Find the organisation in the registry to ask about student volunteering.',
    eligibility: isIndia
      ? 'The partner list leaves minimum age and international eligibility open. Check each live role.'
      : 'The register leaves minimum age, duties and intake open. Ask about supervised student roles.',
    timing: 'Enquire about current roles and dates.',
    link: isIndia ? 'https://www.ivolunteer.in/search?' + search : source,
    source
  };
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

function normalize(text) {
  return text.toLowerCase().normalize('NFKD').replace(/\p{Mark}/gu, '');
}

function renderMatches(entries, fields, selected) {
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

  const activeCountries = country === 'both' ? ['lk', 'in'] : [country];
  const matches = entries.filter(entry => entry.countries.some(code => activeCountries.includes(code))
    && (!selected.length || entry.interests.some(id => selected.includes(id))));
  const indexed = matches.map(entry => {
    const text = [entry.name, entry.location, entry.type, entry.countryLabel, ...entry.interests.map(id => fieldNames.get(id))];
    return { entry, searchable: normalize(text.filter(Boolean).join(' ')) };
  });

  document.querySelector('#match-interests').textContent = selected.length
    ? selected.map(id => fieldNames.get(id)).join(' · ')
    : 'All fields of interest';
  document.querySelector('#edit-interests').href = finderURL(selected);
  count.tabIndex = -1;

  function updateResults() {
    const words = normalize(search.value.trim()).split(/\s+/).filter(Boolean);
    const results = indexed
      .filter(({ entry, searchable }) => (!type.value || (entry.published ? 'published' : 'enquiry') === type.value)
        && words.every(word => searchable.includes(word)))
      .map(({ entry }) => entry);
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
  }

  search.addEventListener('input', () => { page = 1; updateResults(); });
  type.addEventListener('change', () => { page = 1; updateResults(); });
  for (const [button, delta] of [[previous, -1], [next, 1]]) {
    button.addEventListener('click', () => {
      page += delta;
      updateResults();
      count.focus();
    });
  }
  updateResults();
  document.querySelector('#matches').hidden = false;
}

try {
  if (!Object.hasOwn(countries, country)) {
    status.textContent = 'Choose Sri Lanka, India or both countries to start.';
  } else {
    const params = new URLSearchParams(location.search);
    const { fields, entries } = await loadData('catalogue');
    const selected = fields.filter(field => params.getAll('interest').includes(field.id)).map(field => field.id);
    for (const badge of document.querySelectorAll('[data-country]')) badge.textContent = countries[country];

    if (params.get('view') === 'results' && (selected.length || params.get('all') === '1')) {
      document.title = 'Activity matches · Give Time';
      const codes = country === 'both' ? ['lk', 'in'] : [country];
      const leadGroups = await Promise.all(codes.map(async code => (await loadData(code)).map(entry => leadListing(entry, code))));
      renderMatches(entries.concat(...leadGroups), fields, params.get('all') === '1' ? [] : selected);
    } else {
      document.title = 'Choose interests · Give Time';
      renderInterests(fields, selected);
    }
    status.hidden = true;
  }
} catch (error) {
  console.error(error);
  status.textContent = 'The activity finder could not load. Reload this page to try again.';
}
