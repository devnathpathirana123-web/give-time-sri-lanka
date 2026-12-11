import { activityData } from './activity-data.js';

const form = document.querySelector('#interest-form');
const status = document.querySelector('#interest-status');
const count = document.querySelector('#interest-count');
const error = document.querySelector('#interest-error');
const params = new URLSearchParams(location.search);
const selected = params.getAll('interest');

function updateCount() {
  const total = form.querySelectorAll('input[name="interest"]:checked').length;
  count.textContent = total === 1 ? '1 interest selected' : total + ' interests selected';
  if (total) error.hidden = true;
  return total;
}

try {
  const { fields } = await activityData('activities-catalogue');
  const grid = document.querySelector('#interest-grid');
  for (const { id, name, description } of fields) {
    const label = document.createElement('label');
    label.className = 'interest-choice';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.name = 'interest';
    checkbox.value = id;
    checkbox.checked = selected.includes(id);
    const content = document.createElement('span');
    const title = document.createElement('strong');
    title.textContent = name;
    const hint = document.createElement('small');
    hint.textContent = description;
    content.append(title, hint);
    label.append(checkbox, content);
    grid.append(label);
  }
  for (const radio of form.elements.country) {
    if (radio.value === params.get('country')) radio.checked = true;
  }
  updateCount();
  form.addEventListener('change', updateCount);
  form.addEventListener('submit', event => {
    if (event.submitter?.name === 'all' || updateCount()) return;
    event.preventDefault();
    error.hidden = false;
    grid.querySelector('input').focus();
  });
  status.hidden = true;
  document.querySelector('#preference-actions').hidden = false;
} catch (error) {
  console.error(error);
  status.textContent = 'Interests could not load. Reload this page to try again.';
}
