/**
 * JK Residency (GenX Infracon) — data transcribed from the project brochure
 * "Genx JK Residency_24-4-2025.pdf" (pages 1, 5–14). Areas are in sq ft exactly as printed.
 * Prices are NOT in the brochure: an indicative estimate is computed in 03_seed_db.js and labelled as such.
 */
const R = (name, size) => ({ name, size });

const ROOMS = {
  '3bhk-west': [
    R('Drawing / Dining', `21'0" × 11'7"`),
    R('Bedroom', `11'0" × 12'0"`),
    R('Bedroom', `11'0" × 12'10"`),
    R('Bedroom', `11'0" × 12'5"`),
    R('Kitchen', `9'6" × 9'0"`),
    R('Toilet', `9'0" × 4'6"`),
    R('Toilet', `7'6" × 4'6"`),
    R('Balcony', `4'0" wide (×3)`),
    R('Terrace', `7'0" wide (×2)`),
  ],
  '3bhk-east': [
    R('Drawing / Dining', `21'0" × 11'0"`),
    R('Bedroom', `11'0" × 12'0"`),
    R('Bedroom', `11'0" × 12'0"`),
    R('Bedroom', `11'0" × 13'0"`),
    R('Kitchen', `9'6" × 8'6"`),
    R('Toilet', `9'0" × 4'6"`),
    R('Toilet', `7'6" × 4'6"`),
    R('Balcony', `4'0" wide`),
    R('Terrace', `7'0" wide (×2)`),
  ],
  '2bhk-02': [
    R('Drawing / Dining', `11'0" × 18'9"`),
    R('Bedroom', `13'5" × 10'0"`),
    R('Bedroom', `10'0" × 11'0"`),
    R('Kitchen', `7'0" × 8'2"`),
    R('Toilet', `7'0" × 4'7"`),
    R('Toilet', `7'0" × 4'7"`),
    R('Balcony', `4'0" wide`),
    R('Terrace', `7'0" wide`),
  ],
  '2bhk-03': [
    R('Drawing / Dining', `20'4" × 11'0"`),
    R('Bedroom', `12'7" × 10'6"`),
    R('Bedroom', `10'7" × 10'6"`),
    R('Kitchen', `8'0" × 6'0"`),
    R('Toilet', `8'0" × 4'6"`),
    R('Toilet', `4'9" × 6'3"`),
    R('Balcony', `4'0" wide`),
    R('Terrace', `7'0" wide`),
  ],
  '2bhk-04': [
    R('Drawing / Dining', `20'4" × 11'0"`),
    R('Bedroom', `12'0" × 10'6"`),
    R('Bedroom', `11'2" × 10'6"`),
    R('Kitchen', `8'0" × 6'0"`),
    R('Toilet', `8'0" × 4'6"`),
    R('Toilet', `4'9" × 6'3"`),
    R('Balcony', `4'0" wide`),
    R('Terrace', `7'0" wide`),
  ],
  '4bhk-duplex': [
    R('Drawing', `16'8" × 18'9"`),
    R('Dining', `9'10" × 9'7"`),
    R('Kitchen', `13'0" × 10'0"`),
    R('Family Lounge', `15'0" × 10'0"`),
    R('Bedroom', `16'10" × 11'0"`),
    R('Bedroom', `15'0" × 12'10"`),
    R('Bedroom', `16'10" × 12'10"`),
    R('Dress', `11'0" × 5'0"`),
    R('Toilet', `11'0" × 9'0"`),
    R('Toilet', `11'0" × 6'0"`),
    R('Toilet', `5'6" × 8'0"`),
    R('Toilet', `5'6" × 6'6"`),
    R('Balcony', `4'0" wide (×4)`),
    R('Terrace', `7'0" wide (×2)`),
    R('Upper level (7th floor)', 'not shown in brochure'),
  ],
  shop1: [R('Shop 01', `11'5" × 49'5"`)],
  shop2: [R('Shop 02', `20'6" × 27'6"`)],
};

// position → facing (plan: North = passage side, 01 at the West end, 05 at the East end)
const FACING = { '01': 'West', '02': 'South', '03': 'South', '04': 'South', '05': 'East' };

const T = (bhk, carpet, balcony, builtup, superArea, rooms, unitType = 'Apartment') => ({
  bhk,
  carpet,
  balcony,
  builtup,
  superArea,
  rooms,
  unitType,
});

/** Flat types per floor plan type (brochure pages 6, 7, 8). */
const FLOOR_TYPES = {
  f135: {
    '01': T(3, 982, 365, 1402, 1905, '3bhk-west'),
    '02': T(2, 743, 123, 917, 1277, '2bhk-02'),
    '03': T(2, 633, 122, 792, 1066, '2bhk-03'),
    '04': T(2, 633, 122, 792, 1098, '2bhk-04'),
    '05': T(3, 960, 371, 1390, 1898, '3bhk-east'),
  },
  f24: {
    '01': T(3, 982, 342, 1378, 1948, '3bhk-west'),
    '02': T(2, 743, 121, 908, 1263, '2bhk-02'),
    '03': T(2, 633, 122, 792, 1063, '2bhk-03'),
    '04': T(2, 633, 122, 792, 1082, '2bhk-04'),
    '05': T(3, 960, 344, 1365, 1915, '3bhk-east'),
  },
  f6: {
    '01': T(4, 1801, 557, 2448, 4530, '4bhk-duplex', 'Duplex'),
    '02': T(2, 633, 122, 792, 1063, '2bhk-03'),
    '03': T(2, 633, 122, 792, 1082, '2bhk-04'),
    '04': T(3, 960, 344, 1365, 1915, '3bhk-east'),
  },
  ground: {
    S1: T(0, 564, 0, 600, 1142, 'shop1', 'Shop'),
    S2: T(0, 576, 0, 600, 933, 'shop2', 'Shop'),
  },
};

/** Building levels (level → plan type). Level 7 is the upper level of duplex 601 (shown in 3D only). */
const LEVELS = [
  { level: -1, label: 'Basement (Parking)', plan: 'basement' },
  { level: 0, label: 'Ground Floor (Parking + Shops)', plan: 'ground' },
  { level: 1, label: 'Floor 1', plan: 'f135' },
  { level: 2, label: 'Floor 2', plan: 'f24' },
  { level: 3, label: 'Floor 3', plan: 'f135' },
  { level: 4, label: 'Floor 4', plan: 'f24' },
  { level: 5, label: 'Floor 5', plan: 'f135' },
  { level: 6, label: 'Floor 6', plan: 'f6' },
];

function unitNumber(level, key) {
  if (level === 0) return `Shop ${key.slice(1)}`;
  return `${level}${key}`;
}
function svgId(level, key) {
  return level === 0 ? `flat-G0${key.slice(1)}` : `flat-${level}${key}`;
}

/** Indicative pricing (NOT from the brochure) */
const PRICE = { residentialPerSqft: 5200, floorRisePerSqft: 40, shopPerSqft: 9500 };
const PRICE_NOTE =
  'Indicative estimate on super built-up area (not from the brochure). Brochure lists fixed charges of ₹5,00,000 (generator, lift, parking, intercom). Contact GenX for the actual price.';

const SOCIETY = {
  name: 'JK Residency',
  slug: 'jk-residency',
  city: 'Patna',
  locality: 'Maurya Path, R.P.S. Nagar',
  lat: 25.6055,
  lon: 85.059,
  developer: 'GenX Infracon Pvt Ltd',
  rera: 'BRERAP182828070325251229E00',
  tagline: 'Your Place, Your Pace',
  description:
    'Luxurious 2/3/4 BHK deluxe flats by GenX Infracon on Maurya Path, R.P.S. Nagar, near R.P.S. Engineering College, Patna. ' +
    'An earthquake-resistant R.C.C. frame building with basement and stilt parking, two shops on the ground floor, five flats per floor ' +
    'and a 4 BHK duplex on the 6th–7th floors. RERA approved. Location shown on the map is approximate (from the brochure map).',
  amenities: [
    'Earthquake Resistant Structure',
    '24x7 Power Backup',
    '24x7 Water Supply',
    'Intercom',
    'CCTV Security',
    'Car Parking',
    'Fire Safety',
    'Own Transformer',
    'Waterproofing',
    'Heat Treatment',
    '2 Lifts',
    'Generator',
  ],
  specifications: {
    Structure: 'R.C.C. frame structure building as per structural drawing with wall.',
    Doors:
      'Main door: 125×62.5 mm thick sal wood frame, decorative moulding, solid core flush door (ISI mark). Internal & toilet doors: sal wood frame, flush doors.',
    Windows: 'Aluminium / uPVC frames and shutters with 3 mm clear glass, including M.S. grill.',
    Flooring:
      'Living & dining: vitrified tile · Master bedroom: wooden tile · Kitchen & utility: anti-skid vitrified tile · Toilets & balconies: anti-skid ceramic tiles · Lobbies: granite / marble / vitrified.',
    Kitchen:
      'Granite counter with stainless steel sink of ISI mark; glazed ceramic tiles up to 2 ft above counter.',
    Toilets:
      'Jaquar / Kerovit / Hindware fittings; hot & cold water mixer; glazed ceramic tiles up to 7 ft.',
    Electrical:
      'Concealed copper wiring with modular switches (Philips / Anchor or equivalent); exhaust fan, water-purifier and washing-machine points.',
    'Painting & cladding':
      'Interior grade wall putty; partially exterior grade texture paint (ICI / Asian Paints or equivalent).',
    Security:
      'CCTV for ground floor common area and campus; intercom from main security cabin to all apartments.',
    'Lift & power': '2 lifts; Kirloskar or equivalent silent generator; own transformer.',
  },
  nearby: [
    ['RPS Engineering College', '170 m'],
    ['Danapur – Khagaul Road', '450 m'],
    ['Aqua Water Park', '750 m'],
    ["St. Karen's School", '1.1 km'],
    ['Radient School', '1.1 km'],
    ['Bailey Road (RPS More)', '1.6 km'],
    ['Rukunpura – Khagaul Road', '1.7 km'],
    ['Saguna More', '2.4 km'],
    ['Danapur Railway Station', '3.1 km'],
    ['Patliputra Railway Station', '5.2 km'],
    ['AIIMS', '7.5 km'],
    ['Jayprakash Narayan Airport', '7.9 km'],
  ],
  paymentPlan: [
    ['At the time of booking', '10%'],
    ['At the time of plinth work', '10%'],
    ['At the time of ground floor', '10%'],
    ['On completion of 1st floor casting', '10%'],
    ['On completion of 2nd floor casting', '10%'],
    ['On completion of 3rd floor casting', '10%'],
    ['On completion of 4th floor casting', '10%'],
    ['On completion of 5th floor casting', '10%'],
    ['On completion of 6th floor casting', '5%'],
    ['After brick work', '5%'],
    ['After sanitary fitting & electrical work', '5%'],
    ['At the time of hand over', '5%'],
  ],
  credit: 'GenX Infracon Pvt Ltd — JK Residency brochure (24-04-2025)',
};

module.exports = {
  SOCIETY,
  FLOOR_TYPES,
  LEVELS,
  ROOMS,
  FACING,
  PRICE,
  PRICE_NOTE,
  unitNumber,
  svgId,
};
