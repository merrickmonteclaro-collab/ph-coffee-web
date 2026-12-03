// Web side of the shared country list. The data lives in countries.json,
// which is copied from the backend by scripts/sync-countries.mjs — don't edit
// that file here, edit backend/countries.json and re-run the sync.
//
// Centers use { lat, lng } to match the Google Maps JS API.
import data from './countries.json'

export const DEFAULT_COUNTRY = data.default

// utcOffset: hours from UTC, used to work out whether a shop is open right
// now in its own local time (see getOpenStatus on the shop page).
export const COUNTRIES = data.countries.map(c => ({
  code: c.code,
  label: c.label,
  flag: c.flag,
  center: { lat: c.center.lat, lng: c.center.lng },
  utcOffset: c.utcOffset,
  boxes: c.boxes,
}))

export function getCountryInfo(code) {
  return COUNTRIES.find(c => c.code === code) || COUNTRIES[0]
}

// Simple bounding-box check rather than a reverse-geocoding API call —
// supported countries don't overlap in lat/lng, so this is free, instant,
// and accurate enough for country-level detection. A country can have several
// boxes (Japan has three, to avoid also covering Korea and the Russian Far East).
export function detectCountry(lat, lng) {
  for (const c of COUNTRIES) {
    if (c.boxes.some(b => lat >= b.minLat && lat <= b.maxLat && lng >= b.minLng && lng <= b.maxLng)) {
      return c.code
    }
  }
  return DEFAULT_COUNTRY
}
