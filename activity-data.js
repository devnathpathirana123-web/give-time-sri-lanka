export const countries = {
  lk: 'Sri Lanka',
  in: 'India',
  both: 'Sri Lanka and India'
};

export function activeCountries(country) {
  return country === 'both' ? ['lk', 'in'] : [country];
}
export async function activityData(name) {
  const response = await fetch(new URL('data/' + name + '.json', import.meta.url));
  if (!response.ok) throw new Error('Could not load ' + name);
  return response.json();
}

export async function activityListings(catalogue, country) {
  const codes = activeCountries(country);
  const groups = await Promise.all(codes.map(async code => {
    const entries = await activityData('activities-' + code);
    return entries.map(entry => leadListing(entry, code));
  }));
  return catalogue.concat(...groups);
}

export function matchingActivities(entries, country, interests, fieldNames, { query = '', kind = '', place = '' } = {}) {
  const codes = activeCountries(country);
  const words = normalize(query.trim()).split(/\s+/).filter(Boolean);
  return entries.filter(entry => {
    const matchesCountry = entry.countries.some(code => codes.includes(code));
    const matchesInterest = !interests.length || entry.interests.some(id => interests.includes(id));
    if (!matchesCountry || !matchesInterest || (place && !entry.places?.includes(place))) return false;
    if (kind && (entry.published ? 'published' : 'enquiry') !== kind) return false;
    if (!words.length) return true;
    const text = [entry.name, entry.location, entry.type, entry.countryLabel, ...entry.interests.map(id => fieldNames.get(id))];
    const searchable = normalize(text.filter(Boolean).join(' '));
    return words.every(word => searchable.includes(word));
  });
}

function normalize(text) {
  return text.toLowerCase().normalize('NFKD').replace(/\p{Mark}/gu, '');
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

