// =====================================================================
//  config.js — Geography & data model for the Islamabad 3D scene.
//
//  Coordinate system (scene units ≈ metres):
//      +X  →  East
//      -Z  →  North   (the Margalla Hills lie to the north, at -Z)
//      +Z  →  South   (towards Rawalpindi / the Grand Trunk Road)
//      +Y  →  Up
//
//  Real-world rules encoded here (verified against CDA / Wikipedia
//  "Sectors of Islamabad"):
//   • Sector LETTERS form bands running East↔West and increase from
//     NORTH → SOUTH (A→O).  E & F sit at the foot of the Margalla
//     Hills, then G, H, I continue southwards towards Rawalpindi.
//   • Sector NUMBERS increase from EAST → WEST within a band (1→20).
//   • Developed series: E-7…E-12, F-5…F-12, G-6…G-13, H-8…H-14, I-8…I-14.
//   • The Red Zone + Diplomatic Enclave occupy G-5 (with the G-5/4
//     Diplomatic Enclave), tucked between the hills and the F band.
//   • The Blue Area is the CBD strip along Jinnah Avenue between the
//     F and G bands (F-6/G-6 → F-8/G-8, plus New Blue Area by F-9 Park).
//   • Faisal Mosque stands at E-8, at the top of Faisal Avenue where it
//     meets the hills.  Fatima Jinnah Park ("F-9 Park") fills all of F-9.
// =====================================================================

// ---- Grid metrics --------------------------------------------------
export const SECTOR = 150;          // side length of one sector (scene units)
export const ROAD = 26;             // width of the avenue between sectors
export const PITCH = SECTOR + ROAD; // centre-to-centre distance between sectors

// Grid placement.
//   colX(col) : column 0 is the EASTERN-most column; columns increase
//               westwards (matching "numbers increase east→west").
//   rowZ(row) : row 0 is the NORTHERN-most band; rows increase southwards.
export const COL0_X = 760;   // world X of column 0 (eastern edge)
export const ROW0_Z = -560;  // world Z of row 0 (northern edge, E band)

export function colX(col) {
  return COL0_X - col * PITCH;
}
export function rowZ(row) {
  return ROW0_Z + row * PITCH;
}

// Compute a sector's world centre from its label, e.g. "F-7".
// Uses the band's row and the position of its number within the band.
export function sectorWorld(label) {
  const m = /^([EFGHI])-(\d+)$/.exec(label);
  if (!m) return null;
  const letter = m[1];
  const num = parseInt(m[2], 10);
  const band = BANDS.find((b) => b.letter === letter);
  if (!band) return null;
  const cols = BAND_SECTORS[letter]; // listed east→west
  const col = cols.indexOf(label);
  if (col < 0) return null;
  return { x: colX(col), z: rowZ(band.row), col, row: band.row, letter, num };
}

// ---- Colour palette ------------------------------------------------
export const COLORS = {
  sky:        0x8fc4e8,
  skyNight:   0x0a1226,
  fog:        0xa9cde6,
  fogNight:   0x0a1226,
  ground:     0x8fae6a,
  groundNight:0x24344a,
  hill:       0x4f7a3a,
  hillNight:  0x1d2f22,
  hillRock:   0x8a7f5c,
  water:      0x2f6f8f,
  waterNight: 0x123047,
  road:       0x3a3f47,
  roadNight:  0x232830,
  roadLine:   0xd9d9d9,
  park:       0x5c9a4e,
  parkNight:  0x274a30,
  residential:0xcfc6b8,
  commercial: 0x9fb6c9,
  govt:       0xe8e2d2,
  industrial: 0xb0a89a,
  institutional:0xd8cfc0,
  diplomatic: 0xd9cdb8,
  building:   [0xd8d2c4, 0xc9c2b2, 0xbfc7cd, 0xd0c8ba, 0xb8c4cc, 0xcdd5da],
  roof:       0x9a938a,
  glass:      0x7fa8c9,
  glassNight: 0xffe9a8,
};

// ---- Sector bands --------------------------------------------------
// `row` is the north→south index.  `type` drives building style/height.
export const BANDS = [
  { letter: 'E', row: 0, type: 'residential',   desc: 'Upscale residential at the foot of the Margalla Hills; home to many diplomats and embassies.' },
  { letter: 'F', row: 1, type: 'residential',   desc: 'Established, sought-after residential sector with the city’s most iconic markaz (Super Market, Jinnah Super).' },
  // row 2 reserved for the Blue Area CBD strip
  { letter: 'G', row: 3, type: 'mixed',         desc: 'Mixed residential and government housing with busy traditional markets (Aabpara, Karachi Company).' },
  { letter: 'H', row: 4, type: 'institutional', desc: 'Largely institutional: universities (IIUI, NUST, FAST, QAU), hospitals and research institutes.' },
  { letter: 'I', row: 5, type: 'industrial',    desc: 'Mainly industrial and trade areas with some residential neighbourhoods.' },
];

// Sector labels per band, listed EAST → WEST (numbers increase westwards).
// Developed CDA series (Wikipedia "Sectors of Islamabad"): E-7…E-12,
// F-5…F-12, G-5…G-13, H-8…H-14, I-8…I-14.  G-5 is the Red Zone /
// Diplomatic Enclave and is treated as a special area (see RED_ZONE).
export const BAND_SECTORS = {
  E: ['E-7', 'E-8', 'E-9', 'E-10', 'E-11', 'E-12'],
  F: ['F-5', 'F-6', 'F-7', 'F-8', 'F-9', 'F-10', 'F-11', 'F-12'],
  G: ['G-6', 'G-7', 'G-8', 'G-9', 'G-10', 'G-11', 'G-12', 'G-13'],
  H: ['H-8', 'H-9', 'H-10', 'H-11', 'H-12', 'H-13', 'H-14'],
  I: ['I-8', 'I-9', 'I-10', 'I-11', 'I-12', 'I-13', 'I-14'],
};

// ---- Blue Area (CBD) ----------------------------------------------
// The CBD spine along Jinnah Avenue in the gap row between the F (row 1)
// and G (row 3) bands — roughly F-6/G-6 (col 1) to F-8/G-8 (col 3).
export const BLUE_AREA = {
  name: 'Blue Area',
  desc: 'Islamabad’s central business district — a dense strip of office towers, banks and hotels along Jinnah Avenue between the F and G bands (F-6/G-6 → F-8/G-8), with the New Blue Area extension opposite F-9 Park.',
  row: 2,          // the gap row between F (row 1) and G (row 3)
  colStart: 1,     // F-6 / G-6
  colEnd: 3,       // F-8 / G-8
};

// ---- Red Zone + Diplomatic Enclave (G-5) ----------------------------
// The government & diplomatic core along Constitution Avenue.  In the
// real city G-5 sits between the E/F bands and the Blue Area; here it
// occupies the gap row between F (row 1, z=-384) and the Blue Area strip
// (row 2, z=-208), centred on Constitution Avenue at z = -296.  Parliament
// House, the Pakistan Secretariat, the Supreme Court and Aiwan-e-Sadr sit
// here, with the Diplomatic Enclave (G-5/4, 43+ embassies) to the east.
export const RED_ZONE = {
  name: 'Red Zone',
  desc: 'The government precinct on Constitution Avenue — Parliament House, the Pakistan Secretariat, the Supreme Court and Aiwan-e-Sadr (the President’s house), flanked by the Diplomatic Enclave (G-5/4).',
  label: 'G-5 · Red Zone',
  z: -296,          // Constitution Avenue line (between F band and Blue Area)
  rowZ: -296,       // centre line of the precinct strip
  xMin: -120,       // world-X extent of the precinct (west of F-10)
  xMax: 672,        // east edge ≈ Islamabad Expressway
};

// ---- Landmarks -----------------------------------------------------
// Positions are world XZ matching the grid in this file:
//   colX(col) = 760 − 176·col   (col 0 = east edge; numbers increase west)
//   rowZ(row) = −560 + 176·row  (row 0 = E band at the hills)
// so E-8 = (584, −560), F-9 = (56, −384), the Blue Area strip sits in the
// gap row at z = −208, and the Red Zone / Diplomatic Enclave precinct is
// the G-5 gap row at z = −384 west of F-9 Park.
export const LANDMARKS = [
  {
    id: 'faisal-mosque', name: 'Faisal Mosque', type: 'mosque',
    sector: 'E-8 foothills', x: 584, z: -660, color: 0xf5f2e8,
    desc: 'One of the largest mosques in the world (opened 1986). Its tent-like roof and 88 m minarets stand at the foot of the Margalla Hills at E-8, at the head of Faisal Avenue.',
    chips: ['Religious landmark', 'Built 1986', '88 m minarets'],
  },
  {
    id: 'parliament', name: 'Parliament House', type: 'govt',
    sector: 'G-5 · Red Zone', x: 150, z: -296, color: 0xe8e2d2,
    desc: 'The Parliament of Pakistan — an octagonal brutalist building on Constitution Avenue in the Red Zone (G-5), housing the National & Provincial Assemblies.',
    chips: ['Government', 'Octagonal', 'Constitution Avenue'],
  },
  {
    id: 'secretariat', name: 'Pakistan Secretariat', type: 'govt',
    sector: 'G-5 · Red Zone', x: 260, z: -296, color: 0xe0d8c4,
    desc: 'The federal secretariat complex — a long low government building on Constitution Avenue, east of the Parliament House.',
    chips: ['Government', 'Red Zone'],
  },
  {
    id: 'supreme-court', name: 'Supreme Court', type: 'govt',
    sector: 'G-5 · Red Zone', x: 205, z: -250, color: 0xded6c6,
    desc: 'The Supreme Court of Pakistan, a modernist building complex in the Red Zone just south of Constitution Avenue.',
    chips: ['Judiciary', 'Red Zone'],
  },
  {
    id: 'aiwan-e-sadr', name: 'Aiwan-e-Sadr', type: 'govt',
    sector: 'G-5 · Red Zone', x: 90, z: -296, color: 0xefe8d8,
    desc: 'The official residence and workplace of the President of Pakistan, set in gardens on Constitution Avenue at the Red Zone’s eastern end.',
    chips: ['Presidential residence'],
  },
  {
    id: 'diplomatic-enclave', name: 'Diplomatic Enclave', type: 'govt',
    sector: 'G-5/4', x: 330, z: -345, color: 0xd9cdb8,
    desc: 'The Diplomatic Enclave (G-5/4) — more than forty embassies and high commissions clustered behind secured perimeter walls beside the Red Zone.',
    chips: ['Embassies', 'G-5/4', 'Diplomatic Enclave'],
  },
  {
    id: 'centaurus', name: 'Centaurus Mall', type: 'commercial',
    sector: 'Blue Area · F-8', x: 232, z: -208, color: 0x9fb6c9,
    desc: 'One of Pakistan’s largest shopping malls and a dominant tower of the Blue Area skyline along Jinnah Avenue, with offices, a hotel and a mall.',
    chips: ['Shopping mall', 'Skyscraper', 'Blue Area'],
  },
  {
    id: 'fatima-jinnah-park', name: 'Fatima Jinnah Park', type: 'park',
    sector: 'F-9', x: 56, z: -384, color: 0x5c9a4e,
    desc: 'Also known as “F-9 Park”, one of the largest urban parks in Asia — a green lung with jogging tracks, a lake and birdlife, opposite the New Blue Area.',
    chips: ['Urban park', 'F-9 Park'],
  },
  {
    id: 'zoo', name: 'Islamabad Zoo', type: 'park',
    sector: 'F-10 / hills edge', x: -120, z: -430, color: 0x6aa85a,
    desc: 'The Islamabad Zoo near the foot of the hills at F-10, home to leopards, Himalayan black bears and a wide range of birds.',
    chips: ['Zoo', 'Wildlife'],
  },
  {
    id: 'shakarparian', name: 'Shakarparian & Monument', type: 'park',
    sector: 'West of Red Zone', x: -200, z: -330, color: 0x74a862,
    desc: 'The Shakarparian hills and the Pakistan Monument — a petal-shaped national memorial on the ridge west of the Red Zone, with sweeping city views.',
    chips: ['National monument', 'Hill park'],
  },
  {
    id: 'lok-virsa', name: 'Lok Virsa Museum', type: 'museum',
    sector: 'G-6 / hills side', x: 660, z: -80, color: 0xc9a86a,
    desc: 'The National Museum of Folk Art & Culture (Lok Virsa) preserves Pakistan’s heritage, with an open-air museum and crafts village.',
    chips: ['Museum', 'Folk culture'],
  },
  {
    id: 'iiui', name: 'IIUI', type: 'institution',
    sector: 'H-10', x: 408, z: 144, color: 0xd8cfc0,
    desc: 'The International Islamic University Islamabad — a large 700-acre campus in Sector H-10, known for its architecture and scholarship.',
    chips: ['University', 'H-10'],
  },
  {
    id: 'nust', name: 'NUST', type: 'institution',
    sector: 'H-12', x: 56, z: 144, color: 0xcfd6da,
    desc: 'The National University of Sciences & Technology, one of Pakistan’s leading engineering and sciences universities (Sector H-12).',
    chips: ['University', 'H-12'],
  },
  {
    id: 'qau', name: 'Quaid-i-Azam University', type: 'institution',
    sector: 'H-13 / H-14 (west)', x: -296, z: 144, color: 0xd6cec2,
    desc: 'Quaid-i-Azam University (QAU) on the western edge of the H band, a major centre for higher education and research.',
    chips: ['University'],
  },
  {
    id: 'aiou', name: 'Allama Iqbal Open University', type: 'institution',
    sector: 'H-8', x: 760, z: 144, color: 0xd4ccbe,
    desc: 'Allama Iqbal Open University (AIOU), Pakistan’s national distance-learning university, with its main campus in Sector H-8.',
    chips: ['University', 'H-8'],
  },
  {
    id: 'rawal-lake', name: 'Rawal Lake', type: 'water',
    sector: 'South-east', x: 900, z: 620, color: 0x2f6f8f,
    desc: 'Rawal Dam & Lake impound the Corral River in the south-east — a scenic reservoir and popular picnic spot.',
    chips: ['Reservoir', 'South-east'],
  },
];

// Margalla Hills: a band of hills along the north (-Z) edge.
// The ridge line runs a little south of the band centre (the city sits
// right at the foothills), so heights peak near z ≈ -920 and fade to
// nothing by z ≈ -540.
export const HILLS = {
  zCenter: -980,     // north of the city
  depth: 560,        // north-south thickness
  width: 3400,       // east-west extent
  height: 560,       // peak height above the plain (~500 m real relief)
};

// ---- Major roads ---------------------------------------------------
// Polylines in world XZ.  `w` = width.  City spans x ≈ -547…835,
// z ≈ -560 (E band) … 395 (I band); hills rise behind z ≈ -700.
export const ROADS = [
  // East–west avenues (between the sector bands)
  { name: 'Jinnah Avenue', w: 30, pts: [[-620, -208], [880, -208]] },     // Blue Area spine (row 2)
  { name: 'Constitution Avenue', w: 26, pts: [[-560, -296], [700, -296]] }, // Red Zone line
  { name: 'Margalla Road', w: 24, pts: [[-900, -680], [950, -680]] },      // foot of the hills
  { name: 'Grand Trunk Road', w: 30, pts: [[-900, 470], [950, 470]] },     // south edge, towards Rawalpindi
  // North–south avenues
  { name: 'Faisal Ave', w: 24, pts: [[584, -680], [584, 470]] },       // from Faisal Mosque (E-8) south
  { name: 'Islamabad Expressway', w: 30, pts: [[880, -680], [880, 900]] },
  { name: 'West N-S Avenue', w: 22, pts: [[-560, -560], [-560, 700]] },
  { name: 'East N-S Avenue', w: 22, pts: [[672, -560], [672, 700]] },   // between col 0 and the expressway
];

// ---- Camera views --------------------------------------------------
// City spans roughly x ∈ [-550, 840], z ∈ [-560 (E band) … 395 (I band)],
// with the Margalla Hills rising behind z ≈ -700 and Rawal Lake to the SE.
export const VIEWS = {
  overview: { pos: [40, 980, 1250], target: [110, 0, -140] },
  north:    { pos: [700, 520, -1300], target: [520, 0, -560] },   // E band + Faisal Mosque + hills
  bluearea: { pos: [660, 250, 180],   target: [400, 0, -208] },   // Blue Area strip (row 2)
  govt:     { pos: [120, 300, 160],   target: [190, 0, -300] },   // Red Zone / Constitution Ave
  south:    { pos: [200, 560, 1350],  target: [200, 0, 300] },    // I band towards Rawalpindi
};
