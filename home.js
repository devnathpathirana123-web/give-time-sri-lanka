function openLegacyVolunteerLink() {
  const links = ['#map', '#directory', '#about', '#location-results'];
  if (links.includes(location.hash)) {
    location.replace('./volunteer.html' + location.search + location.hash);
  }
}

openLegacyVolunteerLink();
window.addEventListener('hashchange', openLegacyVolunteerLink);
