// =====================================================================
//  config.js — Geography & data model for the Islamabad 3D scene.
//
//  Coordinate system (scene units ≈ metres):
//      +X  →  East
//      -Z  →  North   (the Margalla Hills lie to the north, at -Z)
//      +Z  →  South   (towards Rawalpindi / the Grand Trunk Road)
//      +Y  →  Up
//
//  Real-world rules encoded here (verified against CDA / Wikipedia):
//   • Sector LETTERS form bands that run East↔West and increase from
//     NORTH → SOUTH.  D & E sit at the foot of the Margalla Hills,
//     then F, G, H, I continue southwards.
//   • Sector NUMBERS increase from EAST → WEST within a band
//     (F-6 is east of F-7, which is west of F-8, …).
//   • The Blue Area is the central business strip along Jinnah Avenue
//     between the F and G bands.
//   • Faisal Mosque stands at the foot of the hills near E-7/E-8/F-6.
// =====================================================================

// ---- Grid metrics --------------------------------------------------
export const SECTOR = 150;          // side length of one sector (scene units)
export const ROAD = 26;             // width of the avenue between sectors
export const PITCH = SECTOR + ROAD; // centre-to-centre distance between sectors

// Grid placement.
//   colX(col) : column 0 is the EASTERN-most column; columns increase
//               westwards (matching "numbers increase east→west").
//   rowZ(row) : row 0 is the NORTHERN-most band; rows increase southwards.
export const COL0_X = 830;   // world X of column 0 (eastern edge)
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
export const BAND_SECTORS = {
  E: ['E-7', 'E-8', 'E-9', 'E-10', 'E-11'],
  F: ['F-6', 'F-7', 'F-8', 'F-9', 'F-10', 'F-11'],
  G: ['G-9', 'G-10', 'G-11', 'G-13', 'G-14', 'G-15'],
  H: ['H-8', 'H-9', 'H-11', 'H-12', 'H-13', 'H-14'],
  I: ['I-8', 'I-9', 'I-10', 'I-11', 'I-12', 'I-13'],
};

// ---- Blue Area (CBD) ----------------------------------------------
export const BLUE_AREA = {
  name: 'Blue Area',
  desc: 'Islamabad’s central business district — a dense strip of office towers, banks and hotels along Jinnah Avenue between the F and G bands.',
  row: 2,          // the gap row between F (row 1) and G (row 3)
  colStart: 1,     // does not span the full width; central columns only
  colEnd: 5,
};

// ---- Landmarks -----------------------------------------------------
// Positions are world XZ, chosen so each landmark sits in its real-sector
// location relative to the grid (E-7 = north-east at the hills, numbers
// increase westwards, H band = universities, Red Zone = Constitution Ave).
export const LANDMARKS = [
  {
    id: 'faisal-mosque', name: 'Faisal Mosque', type: 'mosque',
    sector: 'E-7 / F-6 foothills', x: 700, z: -645, color: 0xf5f2e8,
    desc: 'One of the largest mosques in the world (opened 1986). Its tent-like roof and 88 m minarets stand at the foot of the Margalla Hills near E-7/E-8.',
    chips: ['Religious landmark', 'Built 1986', '88 m minarets'],
  },
  {
    id: 'parliament', name: 'Parliament House', type: 'govt',
    sector: 'Red Zone · Constitution Ave', x: -402, z: -296, color: 0xe8e2d2,
    desc: 'The Parliament of Pakistan — an octagonal brutalist building on Constitution Avenue in the Red Zone, housing the National & Provincial Assemblies.',
    chips: ['Government', 'Octagonal', 'Constitution Avenue'],
  },
  {
    id: 'secretariat', name: 'Pakistan Secretariat', type: 'govt',
    sector: 'Red Zone', x: -226, z: -296, color: 0xe0d8c4,
    desc: 'The federal secretariat complex — a long low government building on Constitution Avenue, east of the Parliament House.',
    chips: ['Government', 'Red Zone'],
  },
  {
    id: 'aiwan-e-sadr', name: 'Aiwan-e-Sadr', type: 'govt',
    sector: 'Red Zone', x: -50, z: -296, color: 0xefe8d8,
    desc: 'The official residence and workplace of the President of Pakistan, set in gardens on Constitution Avenue at the Red Zone’s eastern end.',
    chips: ['Presidential residence'],
  },
  {
    id: 'centaurus', name: 'Centaurus Mall', type: 'commercial',
    sector: 'Blue Area', x: 302, z: -208, color: 0x9fb6c9,
    desc: 'One of Pakistan’s largest shopping malls and a dominant tower of the Blue Area skyline, with offices, a hotel and a mall.',
    chips: ['Shopping mall', 'Skyscraper', 'Blue Area'],
  },
  {
    id: 'fatima-jinnah-park', name: 'Fatima Jinnah Park', type: 'park',
    sector: 'F-9', x: -50, z: -384, color: 0x5c9a4e,
    desc: 'Also known as “F-9 Park”, one of the largest urban parks in Asia — a green lung with jogging tracks, a lake and birdlife.',
    chips: ['Urban park', 'F-9 Park'],
  },
  {
    id: 'zoo', name: 'Islamabad Zoo', type: 'park',
    sector: 'F-10 / hills edge', x: -226, z: -384, color: 0x6aa85a,
    desc: 'The Islamabad Zoo near the foot of the hills, home to leopards, Himalayan black bears and a wide range of birds.',
    chips: ['Zoo', 'Wildlife'],
  },
  {
    id: 'lok-virsa', name: 'Lok Virsa Museum', type: 'museum',
    sector: 'G-5 side', x: -578, z: -120, color: 0xc9a86a,
    desc: 'The National Museum of Folk Art & Culture (Lok Virsa) preserves Pakistan’s heritage, with an open-air museum and crafts village.',
    chips: ['Museum', 'Folk culture'],
  },
  {
    id: 'iiui', name: 'IIUI', type: 'institution',
    sector: 'H-10', x: 302, z: 144, color: 0xd8cfc0,
    desc: 'The International Islamic University Islamabad — a large 700-acre campus in Sector H-10, known for its architecture and scholarship.',
    chips: ['University', 'H-10'],
  },
  {
    id: 'nust', name: 'NUST', type: 'institution',
    sector: 'H-12', x: -50, z: 144, color: 0xcfd6da,
    desc: 'The National University of Sciences & Technology, one of Pakistan’s leading engineering and sciences universities (Sector H-12).',
    chips: ['University', 'H-12'],
  },
  {
    id: 'qau', name: 'Quaid-i-Azam University', type: 'institution',
    sector: 'H-13 / H-14 (west)', x: -402, z: 144, color: 0xd6cec2,
    desc: 'Quaid-i-Azam University (QAU) on the western edge of the H band, a major centre for higher education and research.',
    chips: ['University'],
  },
  {
    id: 'rawal-lake', name: 'Rawal Lake', type: 'water',
    sector: 'South-east', x: 760, z: 640, color: 0x2f6f8f,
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
// Polylines in world XZ.  `w` = width.
export const ROADS = [
  // East–west avenues (between the sector bands)
  { name: 'Jinnah Avenue', w: 30, pts: [[-1050, -296], [950, -296]] },   // Red Zone / Constitution Ave line
  { name: 'Constitution Avenue', w: 26, pts: [[-560, -296], [160, -296]] },
  { name: 'Margalla Road', w: 24, pts: [[-1150, -700], [1000, -700]] },  // foot of the hills
  { name: 'Grand Trunk Road', w: 30, pts: [[-1150, 560], [1000, 560]] }, // south edge, towards Rawalpindi
  // North–south avenues (between the sector columns)
  { name: 'Faisal Ave', w: 24, pts: [[700, -700], [700, 480]] },      // past the Faisal Mosque
  { name: 'Islamabad Expressway', w: 30, pts: [[940, -700], [940, 950]] },
  { name: 'West N-S Avenue', w: 22, pts: [[-880, -560], [-880, 760]] },
  { name: 'East N-S Avenue', w: 22, pts: [[654, -560], [654, 760]] },
];

// ---- Camera views --------------------------------------------------
// City spans roughly x ∈ [-650, 900], z ∈ [-640 (E band) … 400 (I band)],
// with the Margalla Hills rising behind z ≈ -700.
export const VIEWS = {
  overview: { pos: [300, 1150, 1500], target: [0, 0, -150] },
  north:    { pos: [750, 480, -1150], target: [400, 0, -560] },   // E band + Faisal Mosque + hills
  bluearea: { pos: [420, 240, 300],  target: [150, 0, -208] },    // Blue Area strip (row 2)
  govt:     { pos: [-220, 260, 20],  target: [-230, 0, -296] },   // Red Zone / Constitution Ave
  south:    { pos: [300, 520, 1250], target: [150, 0, 320] },     // I band towards Rawalpindi
};
