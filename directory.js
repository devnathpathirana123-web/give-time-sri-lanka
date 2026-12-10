const filters = document.querySelector('#filters');
const query = document.querySelector('#query');
const category = document.querySelector('#category');
const route = document.querySelector('#route');
const cards = Array.from(document.querySelectorAll('.card'));
const count = document.querySelector('#count');
const empty = document.querySelector('#empty');

function normalize(text) {
  return text.toLowerCase().normalize('NFKD').replace(/\p{Mark}/gu, '').replace(/[’']/g, '');
}

const entries = cards.map(card => ({ card, searchable: normalize(card.dataset.search) }));

function readFilters() {
  const parameters = new URLSearchParams(location.search);
  for (const field of [query, category, route]) {
    field.value = parameters.get(field.name) ?? '';
    if (field instanceof HTMLSelectElement && field.selectedIndex < 0) field.selectedIndex = 0;
  }
}

function renderFilters() {
  const words = normalize(query.value.trim()).split(/\s+/).filter(Boolean);
  let visible = 0;
  for (const { card, searchable } of entries) {
    const matches = (!category.value || card.dataset.category === category.value)
      && (!route.value || card.dataset.route === route.value)
      && words.every(word => searchable.includes(word));
    card.hidden = !matches;
    if (matches) visible += 1;
  }
  empty.hidden = visible > 0;
  count.textContent = visible === cards.length
    ? `Showing all ${visible} opportunities`
    : `Showing ${visible} of ${cards.length} opportunities`;
}

function applyFilters() {
  const url = new URL(location.href);
  for (const field of [query, category, route]) {
    if (field.value.trim()) url.searchParams.set(field.name, field.value.trim());
    else url.searchParams.delete(field.name);
  }
  if (url.href !== location.href) history.replaceState(null, '', url);
  renderFilters();
}

filters.addEventListener('input', applyFilters);
filters.addEventListener('submit', event => event.preventDefault());
filters.addEventListener('reset', event => {
  event.preventDefault();
  for (const field of [query, category, route]) field.value = '';
  applyFilters();
  query.focus();
});
window.addEventListener('popstate', () => {
  readFilters();
  renderFilters();
});
readFilters();
renderFilters();
filters.hidden = false;
