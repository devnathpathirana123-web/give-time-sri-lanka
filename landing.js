import { loadData, locationExplorer } from './map.js';

const explorer = document.querySelector('#landing-explorer');
try {
  const { locations } = await loadData('locations');
  locationExplorer(explorer, locations);
  explorer.querySelector('.map-tools').hidden = false;
} catch (error) {
  console.error(error);
  explorer.querySelector('[data-status]').textContent = 'Locations could not load. You can still browse the directory below.';
  explorer.querySelector('.map-tools').hidden = true;
  explorer.querySelector('.map-layout').hidden = true;
}
