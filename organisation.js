import { loadData, locationExplorer } from './map.js';

const status = document.querySelector('#profile-status');
const article = document.querySelector('#organisation');
const id = new URLSearchParams(location.search).get('id');

try {
  const [organisations, { locations, notes }] = await Promise.all([
    loadData('organisations'),
    loadData('locations')
  ]);
  const organisation = Object.hasOwn(organisations, id) ? organisations[id] : undefined;
  if (!organisation) {
    status.textContent = 'Organisation not found. Choose a listing from the directory.';
  } else {
    document.title = organisation.name + ' · Give Time';
    for (const field of article.querySelectorAll('[data-field]')) {
      field.textContent = organisation[field.dataset.field];
    }
    const apply = document.querySelector('#apply');
    apply.href = organisation.apply;
    apply.textContent = organisation.applyLabel;
    if (organisation.apply.startsWith('https://')) {
      apply.target = '_blank';
      apply.rel = 'noopener';
    }
    const website = document.querySelector('#website');
    website.href = organisation.website;
    website.target = '_blank';
    website.rel = 'noopener';

    const venues = locations.filter(place => place.organisation === id);
    const note = document.querySelector('#location-note');
    note.textContent = notes[id] || 'Contact the organisation to confirm the venue, volunteer intake and visiting arrangements.';
    status.hidden = true;
    article.hidden = false;
    const explorer = document.querySelector('#profile-explorer');
    if (venues.length) {
      locationExplorer(explorer, venues, { profile: true, initialPlace: location.hash.slice(1) });
    } else {
      explorer.hidden = true;
    }
  }
} catch (error) {
  console.error(error);
  status.hidden = false;
  status.textContent = 'This organisation could not load. You can still browse the directory.';
}
