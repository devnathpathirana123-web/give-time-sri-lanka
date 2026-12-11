const islandBounds = [[5.85, 79.48], [9.93, 82.00]];
const sriLanka = {
  bounds: islandBounds,
  maxBounds: [[3.75, 76.5], [11.7, 85.15]],
  minZoom: 6
};
const esri = 'https://server.arcgisonline.com/ArcGIS/rest/services';
const layers = {
  terrain: {
    service: 'World_Topo_Map',
    credit: 'Esri, HERE, Garmin, USGS, NGA and the GIS User Community'
  },
  satellite: {
    service: 'World_Imagery',
    credit: 'Esri, Maxar, Earthstar Geographics and the GIS User Community'
  }
};

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function link(text, href, external = false) {
  const anchor = node('a', text);
  anchor.href = href;
  if (external) {
    anchor.target = '_blank';
    anchor.rel = 'noopener';
  }
  return anchor;
}

export function organisationURL(id, place) {
  const path = './organisation.html?id=' + encodeURIComponent(id);
  return place ? path + '#' + encodeURIComponent(place) : path;
}

export async function loadData(file) {
  const response = await fetch(new URL('data/' + file + '.json', import.meta.url));
  if (!response.ok) throw new Error('Unable to load ' + file);
  return response.json();
}

function mapsURL(place) {
  const query = place.precision === 'venue'
    ? place.point.join(',')
    : [place.address || place.locality || place.name, 'Sri Lanka'].join(', ');
  const url = new URL('https://www.google.com/maps/search/');
  url.search = new URLSearchParams({ api: '1', query });
  return url.href;
}

function precisionLabel(place) {
  if (place.precision === 'venue') return 'Venue pin';
  if (place.precision === 'area') return 'Approximate area';
  return 'Pin to confirm';
}

function normalize(text) {
  return text.normalize('NFKD').toLowerCase().replace(/\p{Mark}/gu, '').replace(/[’']/g, '');
}

function pinIcon(leaflet, precision, selected = false) {
  return leaflet.divIcon({
    className: 'map-pin ' + precision + (selected ? ' selected' : ''),
    html: '<span class="pin-dot" aria-hidden="true"></span>',
    iconSize: [21, 21],
    iconAnchor: [10, 10],
    popupAnchor: [0, -13]
  });
}

export function locationExplorer(root, locations, { profile = false, initialPlace, region = sriLanka, showEmptyMap = false } = {}) {
  const panel = root.querySelector('[data-venues]');
  const status = root.querySelector('[data-status]');
  const mapBox = root.querySelector('[data-map]');
  const mapStation = mapBox.parentElement;
  const layerSwitch = root.querySelector('[data-layers]');
  const tileStatus = root.querySelector('[data-tile-status]');
  const leaflet = window.L;
  let mapped = locations.filter(place => place.point);
  const canMap = Boolean(leaflet && (mapped.length || showEmptyMap));
  const search = root.querySelector('input[type="search"]');
  const areaButton = root.querySelector('[data-area]');
  const locate = root.querySelector('[data-locate]');
  let places = searchablePlaces(locations);

  function searchablePlaces(items) {
    return items.map(place => ({
      ...place,
      searchable: normalize([
        place.name, place.address, place.locality, place.organisationName
      ].filter(Boolean).join(' '))
    }));
  }
  const markers = new Map();
  const rows = new Map();
  let map;
  let markersLayer;
  let tiles;
  let currentTile;
  let selected;
  let inArea;
  let nearby;
  let userPin;
  let userCircle;
  let notice = '';
  let locationRequest = 0;

  function showTiles(key) {
    if (tiles) map.removeLayer(tiles);
    const source = layers[key];
    tileStatus.hidden = true;
    currentTile = key;
    const layer = leaflet.tileLayer(esri + '/' + source.service + '/MapServer/tile/{z}/{y}/{x}', {
      attribution: '<a href="https://www.esri.com/">Esri</a> · ' + source.credit,
      maxZoom: 17,
      noWrap: true
    });
    tiles = layer;
    let tileCount = 0;
    layer.on('tileloadstart', () => {
      if (tileCount === 0 && tiles === layer) tileStatus.hidden = true;
    });
    layer.on('tileload', () => {
      if (tiles === layer) {
        tileCount += 1;
        tileStatus.hidden = true;
      }
    });
    layer.on('tileerror', () => {
      if (tiles !== layer || tileCount > 0) return;
      tileStatus.textContent = 'Map tiles are unavailable. You can still select pins or use the location list.';
      tileStatus.hidden = false;
    });
    layer.addTo(map);
    for (const button of layerSwitch.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.layer === key));
    }
  }

  if (canMap) {
    map = leaflet.map(mapBox, {
      minZoom: region.minZoom,
      maxZoom: 17,
      maxBounds: region.maxBounds,
      maxBoundsViscosity: 1,
      scrollWheelZoom: false,
      zoomAnimation: !matchMedia('(prefers-reduced-motion: reduce)').matches
    });
    map.fitBounds(region.bounds);
    const cluster = leaflet.markerClusterGroup?.({
      maxClusterRadius: 37,
      spiderfyOnMaxZoom: true,
      zoomToBoundsOnClick: true,
      animate: false,
      iconCreateFunction(group) {
        return leaflet.divIcon({
          html: '<span>' + group.getChildCount() + '</span>',
          className: 'map-cluster',
          iconSize: [39, 39]
        });
      }
    });
    markersLayer = (cluster || leaflet.layerGroup()).addTo(map);
    layerSwitch.hidden = false;
    showTiles('terrain');
    layerSwitch.addEventListener('click', event => {
      const button = event.target.closest('[data-layer]');
      if (button && button.dataset.layer !== currentTile) showTiles(button.dataset.layer);
    });
  } else {
    mapStation.hidden = true;
    mapStation.parentElement.classList.add('without-map');
    if (areaButton) areaButton.hidden = true;
    if (locate) locate.hidden = true;
    if (mapped.length) notice = 'The map could not load. All location links are available in the list.';
  }

  function zoomTo(points) {
    if (!map) return;
    if (points.length === 0) return;
    map.fitBounds(leaflet.latLngBounds(points), { padding: [29, 29], maxZoom: 13, animate: false });
  }

  function markSelected(place, revealList) {
    const previous = markers.get(selected);
    const previousRow = rows.get(selected);
    if (previous) previous.setIcon(pinIcon(leaflet, previous.options.precision));
    if (previousRow) previousRow.removeAttribute('aria-current');
    selected = place.id;
    markers.get(place.id)?.setIcon(pinIcon(leaflet, place.precision, true));
    const row = rows.get(place.id);
    if (!row) return;
    row.setAttribute('aria-current', 'true');
    if (revealList) {
      panel.scrollTop += row.getBoundingClientRect().top - panel.getBoundingClientRect().top;
    }
  }

  function openPin(place) {
    const marker = markers.get(place.id);
    if (!marker) return;
    markSelected(place, false);
    if (markersLayer.zoomToShowLayer) {
      markersLayer.zoomToShowLayer(marker, () => marker.openPopup());
    } else {
      map.setView(place.point, Math.max(map.getZoom(), 12));
      marker.openPopup();
    }
  }

  function placeLink(place) {
    return place.activityHref
      ? link('View activities', place.activityHref)
      : link('View organisation', organisationURL(place.organisation, place.id));
  }

  function markerFor(place) {
    if (!place.point) return null;
    const title = place.name + ' · ' + place.organisationName + ' · ' + precisionLabel(place);
    const marker = leaflet.marker(place.point, {
      icon: pinIcon(leaflet, place.precision),
      title,
      alt: title,
      precision: place.precision
    });
    const popup = node('div');
    popup.append(node('strong', place.name), node('p', place.organisationName, 'popup-text'));
    if (place.address || place.locality) {
      popup.append(node('p', place.address || place.locality, 'popup-text'));
    }
    popup.append(node('p', precisionLabel(place), 'popup-text'));
    const action = profile
      ? link('Open in Google Maps', mapsURL(place), true)
      : placeLink(place);
    action.className = 'popup-action';
    popup.append(action);
    marker.bindPopup(popup);
    marker.on('popupopen', () => markSelected(place, true));
    markers.set(place.id, marker);
    return marker;
  }

  function renderRow(place) {
    const item = node('li');
    item.id = place.id;
    const interactive = map && place.point;
    const main = node(interactive ? 'button' : 'div', '', 'venue-main');
    if (interactive) {
      main.type = 'button';
      main.addEventListener('click', () => openPin(place));
    }
    main.append(node('strong', place.name));
    if (!profile) main.append(node('small', place.organisationName));
    if (place.address || place.locality) {
      main.append(node('small', place.address || place.locality));
    }
    item.append(main);
    const actions = node('div', '', 'venue-actions');
    actions.append(node('span', precisionLabel(place)));
    if (place.kind) actions.append(node('span', '· ' + place.kind));
    if (nearby && place.point) {
      const km = nearby.distanceTo(place.point) / 1000;
      actions.append(node('span', '· ~' + (km < 1 ? '<1' : Math.round(km)) + ' km'));
    }
    if (profile) {
      if (place.point || place.address) actions.append(link('Open in Google Maps', mapsURL(place), true));
      if (place.source) actions.append(link('Address source', place.source, true));
      if (place.pinSource) actions.append(link('Pin source', place.pinSource, true));
    } else {
      actions.append(placeLink(place));
    }
    item.append(actions);
    if (profile && place.note) item.append(node('p', place.note, 'venue-confirm'));
    rows.set(place.id, item);
    return item;
  }

  function render({ fit = false } = {}) {
    const words = normalize(search?.value.trim() || '').split(/\s+/).filter(Boolean);
    let results = places.filter(place => (profile || place.point)
      && (!inArea || inArea.contains(place.point))
      && words.every(word => place.searchable.includes(word)));
    if (nearby) {
      const distance = place => place.point ? nearby.distanceTo(place.point) : Infinity;
      results = results.map(place => [distance(place), place]).sort((a, b) => a[0] - b[0]).map(([, place]) => place);
    }
    rows.clear();
    const empty = profile ? 'No public location is listed.' : 'No matching locations are mapped.';
    panel.replaceChildren(...(results.length ? results.map(renderRow) : [node('li', empty, 'venue-empty')]));
    if (map) {
      markers.clear();
      markersLayer.clearLayers();
      selected = undefined;
      const visibleMarkers = results.map(markerFor).filter(Boolean);
      if (markersLayer.addLayers) markersLayer.addLayers(visibleMarkers);
      else visibleMarkers.forEach(marker => markersLayer.addLayer(marker));
      if (fit && visibleMarkers.length) zoomTo(results.flatMap(place => place.point ? [place.point] : []));
    }
    const shown = results.filter(place => place.point).length;
    const count = profile
      ? results.length + (results.length === 1 ? ' listed location' : ' listed locations') + ' · ' + shown + ' on the map'
      : shown + (shown === 1 ? ' mapped location' : ' mapped locations') + (nearby ? ' · nearest first (straight-line estimates)' : inArea ? ' in this area' : '');
    status.textContent = [count, notice].filter(Boolean).join('. ');
  }

  search?.form.addEventListener('submit', event => {
    event.preventDefault();
    inArea = undefined;
    render({ fit: true });
  });
  search?.addEventListener('input', () => {
    inArea = undefined;
    render();
  });
  areaButton?.addEventListener('click', () => {
    if (!map) return;
    inArea = map.getBounds();
    render();
  });

  root.querySelector('[data-all]')?.addEventListener('click', () => {
    locationRequest += 1;
    if (locate) {
      locate.disabled = false;
      locate.textContent = 'Use my location';
    }
    search.value = '';
    inArea = undefined;
    nearby = undefined;
    if (userPin) map.removeLayer(userPin);
    if (userCircle) map.removeLayer(userCircle);
    notice = canMap ? '' : notice;
    if (map) map.fitBounds(region.bounds);
    render();
  });

  locate?.addEventListener('click', () => {
    if (!navigator.geolocation) {
      notice = 'Location is unavailable in this browser. Search for a town instead.';
      render();
      return;
    }
    const requestId = ++locationRequest;
    locate.disabled = true;
    locate.textContent = 'Finding you…';
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (requestId !== locationRequest) return;
      locate.disabled = false;
      locate.textContent = 'Use my location';
      if (userPin) map.removeLayer(userPin);
      if (userCircle) map.removeLayer(userCircle);
      nearby = leaflet.latLng(coords.latitude, coords.longitude);
      search.value = '';
      inArea = undefined;
      const withinRegion = leaflet.latLngBounds(region.bounds).contains(nearby);
      notice = withinRegion ? '' : 'Your reported location is outside the selected map area.';
      render();
      if (!withinRegion) return;
      userPin = leaflet.circleMarker(nearby, {
        radius: 8, color: '#fdf8f0', weight: 2, fillColor: '#2a363b', fillOpacity: 1
      }).bindTooltip('Your reported location').addTo(map);
      userCircle = leaflet.circle(nearby, {
        radius: coords.accuracy, color: '#2a363b', weight: 1, fillOpacity: .09, interactive: false
      }).addTo(map);
      const closest = [...mapped].sort((a, b) => nearby.distanceTo(a.point) - nearby.distanceTo(b.point)).slice(0, 4);
      zoomTo([nearby, ...closest.map(place => place.point)]);
    }, error => {
      if (requestId !== locationRequest) return;
      locate.disabled = false;
      locate.textContent = 'Use my location';
      notice = error.code === 1
        ? 'Location access was declined. Search for a town instead.'
        : 'Your location is unavailable. Search for a town instead.';
      render();
    }, { timeout: 9000, maximumAge: 120000 });
  });

  render({ fit: profile || Boolean(initialPlace) });
  if (initialPlace) {
    const place = places.find(location => location.id === initialPlace);
    if (place) {
      if (map && place.point) openPin(place);
      else markSelected(place, true);
    }
  }

  return function updateLocations(items) {
    places = searchablePlaces(items);
    mapped = items.filter(place => place.point);
    render();
  };
}
