/** Shared seed configuration: the 3 demo societies and their real localities. */
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const SAMPLE_DIR = path.join(DATA_DIR, 'sample');
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const CLIENT_ASSETS = path.join(__dirname, '..', '..', 'client', 'public', 'assets');

const SOCIETIES = [
  {
    name: 'Aurelia Heights',
    slug: 'aurelia-heights',
    city: 'Bengaluru',
    kaggleCity: 'Bangalore',
    locality: 'Whitefield',
    lat: 12.9698,
    lon: 77.75,
    priceFactor: 1.35,
    description:
      'Aurelia Heights is a premium gated community in Whitefield, minutes from ITPL and the Purple Line metro. Twin towers with sky-lit corridors, a landscaped central court and a rooftop clubhouse.',
    amenities: ['Swimming Pool', 'Gym', 'Clubhouse', 'Kids Play Area', 'Jogging Track', 'Power Backup', 'EV Charging', '24x7 Security'],
    photoQuery: 'apartment buildings Bangalore',
  },
  {
    name: 'Verdant Court',
    slug: 'verdant-court',
    city: 'Mumbai',
    kaggleCity: 'Mumbai',
    locality: 'Powai',
    lat: 19.1176,
    lon: 72.906,
    priceFactor: 1.25,
    description:
      'Verdant Court overlooks Powai Lake with lush podium gardens, a half-Olympic pool and quick access to JVLR and Hiranandani Gardens.',
    amenities: ['Infinity Pool', 'Gym', 'Clubhouse', 'Landscaped Garden', 'Indoor Games', 'Co-working Lounge', 'Covered Parking', '24x7 Security'],
    photoQuery: 'Hiranandani Gardens Powai',
  },
  {
    name: 'Skyline Crest',
    slug: 'skyline-crest',
    city: 'Hyderabad',
    kaggleCity: 'Hyderabad',
    locality: 'Gachibowli',
    lat: 17.4401,
    lon: 78.3489,
    priceFactor: 1.3,
    description:
      'Skyline Crest sits in the Financial District corridor of Gachibowli with panoramic city views, a sports arena and a 2-acre central park.',
    amenities: ['Swimming Pool', 'Gym', 'Tennis Court', 'Badminton Court', 'Amphitheatre', 'Party Hall', 'Rainwater Harvesting', '24x7 Security'],
    photoQuery: 'Gachibowli Hyderabad buildings',
  },
];

const BUILDINGS = [
  { name: 'Tower A', slug: 'tower-a', prefix: 'A' },
  { name: 'Tower B', slug: 'tower-b', prefix: 'B' },
];
const FLOOR_LEVELS = [0, 1, 2, 3, 4, 5];
const FLATS_PER_FLOOR = 6;

/** The deliberate demo mismatch: this floor's SVG uses flat-A107 instead of flat-A106. */
const DEMO_UNMAPPED = { society: 'aurelia-heights', building: 'tower-a', level: 1, dbId: 'flat-A106', svgId: 'flat-A107' };

function flatNumber(prefix, level, slot) {
  return `${prefix}${level === 0 ? 'G' : level}${String(slot + 1).padStart(2, '0')}`;
}

/** Deterministic PRNG so every seed run produces the same data. */
function rng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

module.exports = {
  DATA_DIR, SAMPLE_DIR, UPLOADS_DIR, CLIENT_ASSETS, SOCIETIES, BUILDINGS, FLOOR_LEVELS, FLATS_PER_FLOOR,
  DEMO_UNMAPPED, flatNumber, rng,
};
