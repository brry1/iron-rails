/**
 * Iron Rails — Japan Express Railway Map & Bullet Network (pure ESM, no DOM)
 * 26 cities across Honshu, Hokkaido, Shikoku, and Kyushu.
 * 51 routes (10 shared Bullet Train routes + 41 personal routes).
 * 20 personal starting trains per player.
 */

export const JAPAN_VIEWBOX = { width: 1000, height: 620 };

export const JAPAN_LANDMASS_PATHS = {
  // Honshu (main island) curved gracefully SW -> NE
  continent: [
    'M 188 386 L 214 352 L 266 312 L 340 298 L 424 276 L 478 242',
    'L 548 232 L 606 206 L 642 152 L 678 100 L 722 98 L 748 134',
    'L 764 196 L 758 258 L 728 310 L 696 368 L 656 398 L 604 416',
    'L 552 406 L 498 424 L 456 446 L 418 424 L 368 408 L 306 416',
    'L 246 426 L 198 416 Z',
  ].join(' '),

  // Hokkaido, Shikoku, Kyushu
  islands: [
    // Hokkaido
    'M 756 88 L 784 58 L 832 42 L 904 34 L 946 66 L 932 104 L 876 116 L 814 128 L 764 114 Z',
    // Shikoku
    'M 244 466 L 296 436 L 366 432 L 382 464 L 336 496 L 274 500 Z',
    // Kyushu
    'M 64 434 L 116 402 L 166 398 L 222 436 L 214 494 L 166 558 L 114 576 L 88 530 L 82 478 Z',
  ],

  greatLakes: [],

  // Soft watercolor highland washes (Japanese Alps & Tohoku ridges)
  terrainWashes: [
    { d: 'M 442 276 C 508 248, 594 252, 628 308 C 624 358, 558 372, 488 346 C 446 326, 424 298, 442 276 Z', fill: '#aebc94', opacity: 0.42 },
    { d: 'M 664 134 C 708 118, 748 148, 744 214 C 736 266, 694 272, 668 232 C 652 192, 646 154, 664 134 Z', fill: '#aebc94', opacity: 0.34 },
    { d: 'M 232 342 C 288 320, 356 322, 384 358 C 368 386, 294 388, 240 374 Z', fill: '#dfc796', opacity: 0.30 },
  ],

  mountains: [
    // Japanese Alps
    'M 516 322 l 8 -14 l 8 14 M 542 336 l 9 -16 l 9 16 M 574 342 l 8 -14 l 8 14',
    // Tohoku spine
    'M 692 204 l 7 -12 l 7 12 M 700 162 l 7 -12 l 7 12',
    // Chugoku hills
    'M 296 364 l 7 -11 l 7 11 M 364 348 l 7 -11 l 7 11',
  ],

  internationalBorders: [],

  subtleRegions: [
    'M 366 300 L 388 408',
    'M 468 248 L 498 420',
    'M 622 206 L 622 406',
    'M 664 148 L 758 148',
  ],
};

export const JAPAN_CITIES = [
  // Kyushu (5)
  { id: 'kagoshima', name: 'Kagoshima', x: 122, y: 544, labelDx: 0,   labelDy: 19  },
  { id: 'kumamoto',  name: 'Kumamoto',  x: 138, y: 478, labelDx: -32, labelDy: 4   },
  { id: 'nagasaki',  name: 'Nagasaki',  x: 78,  y: 446, labelDx: -14, labelDy: -14 },
  { id: 'fukuoka',   name: 'Fukuoka',   x: 150, y: 406, labelDx: -26, labelDy: -13 },
  { id: 'oita',      name: 'Oita',      x: 208, y: 454, labelDx: 20,  labelDy: 16  },
  // Shikoku (2)
  { id: 'matsuyama', name: 'Matsuyama', x: 274, y: 468, labelDx: 0,   labelDy: 19  },
  { id: 'takamatsu', name: 'Takamatsu', x: 344, y: 444, labelDx: 8,   labelDy: 19  },
  // Chugoku & Kansai (6)
  { id: 'hiroshima', name: 'Hiroshima', x: 248, y: 392, labelDx: -16, labelDy: -14 },
  { id: 'matsue',    name: 'Matsue',    x: 282, y: 326, labelDx: -16, labelDy: -14 },
  { id: 'okayama',   name: 'Okayama',   x: 334, y: 374, labelDx: -10, labelDy: -14 },
  { id: 'kobe',      name: 'Kobe',      x: 402, y: 388, labelDx: 0,   labelDy: 19  },
  { id: 'osaka',     name: 'Osaka',     x: 454, y: 416, labelDx: 10,  labelDy: 19  },
  { id: 'kyoto',     name: 'Kyoto',     x: 452, y: 342, labelDx: -8,  labelDy: -14 },
  // Chubu & Kanto (7)
  { id: 'kanazawa',  name: 'Kanazawa',  x: 492, y: 262, labelDx: -24, labelDy: -13 },
  { id: 'nagoya',    name: 'Nagoya',    x: 526, y: 372, labelDx: 0,   labelDy: 19  },
  { id: 'nagano',    name: 'Nagano',    x: 562, y: 294, labelDx: -14, labelDy: -14 },
  { id: 'niigata',   name: 'Niigata',   x: 616, y: 234, labelDx: -20, labelDy: -13 },
  { id: 'shizuoka',  name: 'Shizuoka',  x: 598, y: 384, labelDx: 0,   labelDy: 19  },
  { id: 'yokohama',  name: 'Yokohama',  x: 664, y: 374, labelDx: 14,  labelDy: 19  },
  { id: 'tokyo',     name: 'Tokyo',     x: 666, y: 306, labelDx: 26,  labelDy: 4   },
  // Tohoku (4)
  { id: 'sendai',    name: 'Sendai',    x: 722, y: 244, labelDx: 26,  labelDy: 4   },
  { id: 'akita',     name: 'Akita',     x: 666, y: 170, labelDx: -24, labelDy: -8  },
  { id: 'morioka',   name: 'Morioka',   x: 734, y: 174, labelDx: 28,  labelDy: 4   },
  { id: 'aomori',    name: 'Aomori',    x: 706, y: 112, labelDx: -26, labelDy: -8  },
  // Hokkaido (2)
  { id: 'hakodate',  name: 'Hakodate',  x: 786, y: 92,  labelDx: -10, labelDy: -14 },
  { id: 'sapporo',   name: 'Sapporo',   x: 874, y: 68,  labelDx: 0,   labelDy: -14 },
];

export const JAPAN_CITY_BY_ID = Object.fromEntries(JAPAN_CITIES.map((c) => [c.id, c]));

export const JAPAN_ROUTES = [
  // === 10 Shared Bullet Train Trunk Routes (20 spaces, 16-piece shared pool) ===
  { id: 'jp_b_aom_mor', from: 'aomori',    to: 'morioka',   length: 2, color: 'gray', isBullet: true },
  { id: 'jp_b_mor_sen', from: 'morioka',   to: 'sendai',    length: 2, color: 'gray', isBullet: true },
  { id: 'jp_b_sen_tok', from: 'sendai',    to: 'tokyo',     length: 2, color: 'gray', isBullet: true },
  { id: 'jp_b_tok_shi', from: 'tokyo',     to: 'shizuoka',  length: 2, color: 'gray', isBullet: true, arch: 8 },
  { id: 'jp_b_shi_nag', from: 'shizuoka',  to: 'nagoya',    length: 2, color: 'gray', isBullet: true },
  { id: 'jp_b_nag_osa', from: 'nagoya',    to: 'osaka',     length: 2, color: 'gray', isBullet: true },
  { id: 'jp_b_osa_oka', from: 'osaka',     to: 'okayama',   length: 2, color: 'gray', isBullet: true, arch: -18 },
  { id: 'jp_b_oka_hir', from: 'okayama',   to: 'hiroshima', length: 2, color: 'gray', isBullet: true },
  { id: 'jp_b_hir_fuk', from: 'hiroshima', to: 'fukuoka',   length: 2, color: 'gray', isBullet: true },
  { id: 'jp_b_fuk_kum', from: 'fukuoka',   to: 'kumamoto',  length: 2, color: 'gray', isBullet: true },

  // === Hokkaido & Tohoku Personal Routes ===
  { id: 'jp_sap_hak_1', from: 'sapporo',   to: 'hakodate',  length: 3, color: 'white',  doubleGroup: 'jp_sap_hak', curveOffset: -7 },
  { id: 'jp_sap_hak_2', from: 'sapporo',   to: 'hakodate',  length: 3, color: 'blue',   doubleGroup: 'jp_sap_hak', curveOffset: 7 },
  { id: 'jp_hak_aom',   from: 'hakodate',  to: 'aomori',    length: 2, color: 'green' },
  { id: 'jp_aom_aki',   from: 'aomori',    to: 'akita',     length: 2, color: 'red' },
  { id: 'jp_aki_mor',   from: 'akita',     to: 'morioka',   length: 2, color: 'yellow' },
  { id: 'jp_aki_nii',   from: 'akita',     to: 'niigata',   length: 2, color: 'orange' },
  { id: 'jp_aki_sen',   from: 'akita',     to: 'sendai',    length: 3, color: 'black' },
  { id: 'jp_sen_nii',   from: 'sendai',    to: 'niigata',   length: 3, color: 'pink' },

  // === Kanto & Chubu Personal Routes ===
  { id: 'jp_nii_tok',   from: 'niigata',   to: 'tokyo',     length: 3, color: 'blue' },
  { id: 'jp_nii_nan',   from: 'niigata',   to: 'nagano',    length: 2, color: 'gray' },
  { id: 'jp_nii_kan',   from: 'niigata',   to: 'kanazawa',  length: 4, color: 'green',  arch: 12 },
  { id: 'jp_nan_tok',   from: 'nagano',    to: 'tokyo',     length: 3, color: 'red' },
  { id: 'jp_nan_shi',   from: 'nagano',    to: 'shizuoka',  length: 3, color: 'yellow' },
  { id: 'jp_nan_nag',   from: 'nagano',    to: 'nagoya',    length: 3, color: 'pink' },
  { id: 'jp_nan_kan',   from: 'nagano',    to: 'kanazawa',  length: 2, color: 'orange' },
  { id: 'jp_tok_yok_1', from: 'tokyo',     to: 'yokohama',  length: 1, color: 'white',  doubleGroup: 'jp_tok_yok', curveOffset: -7 },
  { id: 'jp_tok_yok_2', from: 'tokyo',     to: 'yokohama',  length: 1, color: 'black',  doubleGroup: 'jp_tok_yok', curveOffset: 7 },
  { id: 'jp_yok_shi',   from: 'yokohama',  to: 'shizuoka',  length: 2, color: 'green' },
  { id: 'jp_kan_kyo',   from: 'kanazawa',  to: 'kyoto',     length: 3, color: 'red' },
  { id: 'jp_kan_nag',   from: 'kanazawa',  to: 'nagoya',    length: 3, color: 'black' },
  { id: 'jp_kyo_nag',   from: 'kyoto',     to: 'nagoya',    length: 2, color: 'blue' },

  // === Kansai, Chugoku & Shikoku Personal Routes ===
  { id: 'jp_kyo_osa',   from: 'kyoto',     to: 'osaka',     length: 1, color: 'yellow' },
  { id: 'jp_kyo_kob',   from: 'kyoto',     to: 'kobe',      length: 2, color: 'white' },
  { id: 'jp_kyo_mat',   from: 'kyoto',     to: 'matsue',    length: 4, color: 'orange', arch: -10 },
  { id: 'jp_osa_kob',   from: 'osaka',     to: 'kobe',      length: 1, color: 'gray' },
  { id: 'jp_osa_tak',   from: 'osaka',     to: 'takamatsu', length: 3, color: 'pink',   arch: -10 },
  { id: 'jp_kob_oka',   from: 'kobe',      to: 'okayama',   length: 2, color: 'green' },
  { id: 'jp_oka_mat',   from: 'okayama',   to: 'matsue',    length: 2, color: 'blue' },
  { id: 'jp_oka_tak',   from: 'okayama',   to: 'takamatsu', length: 2, color: 'red' },
  { id: 'jp_mat_hir',   from: 'matsue',    to: 'hiroshima', length: 2, color: 'black' },
  { id: 'jp_mat_fuk',   from: 'matsue',    to: 'fukuoka',   length: 4, color: 'yellow', arch: 14 },
  { id: 'jp_tak_mya',   from: 'takamatsu', to: 'matsuyama', length: 2, color: 'orange' },
  { id: 'jp_hir_mya',   from: 'hiroshima', to: 'matsuyama', length: 2, color: 'white' },
  { id: 'jp_mya_oit',   from: 'matsuyama', to: 'oita',      length: 2, color: 'green' },

  // === Kyushu Personal Routes ===
  { id: 'jp_fuk_oit',   from: 'fukuoka',   to: 'oita',      length: 2, color: 'pink' },
  { id: 'jp_fuk_nsg',   from: 'fukuoka',   to: 'nagasaki',  length: 2, color: 'red' },
  { id: 'jp_nsg_kum',   from: 'nagasaki',  to: 'kumamoto',  length: 2, color: 'blue' },
  { id: 'jp_oit_kum',   from: 'oita',      to: 'kumamoto',  length: 2, color: 'yellow' },
  { id: 'jp_kum_kag_1', from: 'kumamoto',  to: 'kagoshima', length: 2, color: 'orange', doubleGroup: 'jp_kum_kag', curveOffset: -7 },
  { id: 'jp_kum_kag_2', from: 'kumamoto',  to: 'kagoshima', length: 2, color: 'black',  doubleGroup: 'jp_kum_kag', curveOffset: 7 },
  { id: 'jp_oit_kag',   from: 'oita',      to: 'kagoshima', length: 3, color: 'red',    arch: -14 },
];

export const JAPAN_ROUTE_BY_ID = Object.fromEntries(JAPAN_ROUTES.map((r) => [r.id, r]));

// 32 original Japan destination tickets (exact Dijkstra shortest-path lengths)
export const JAPAN_TICKETS = [
  { id: 'jpt_sap_tok', from: 'sapporo',   to: 'tokyo',     points: 11 },
  { id: 'jpt_sap_sen', from: 'sapporo',   to: 'sendai',    points: 9  },
  { id: 'jpt_sap_nii', from: 'sapporo',   to: 'niigata',   points: 9  },
  { id: 'jpt_sap_osa', from: 'sapporo',   to: 'osaka',     points: 16 },
  { id: 'jpt_hak_tok', from: 'hakodate',  to: 'tokyo',     points: 8  },
  { id: 'jpt_hak_kan', from: 'hakodate',  to: 'kanazawa',  points: 10 },
  { id: 'jpt_aom_yok', from: 'aomori',    to: 'yokohama',  points: 7  },
  { id: 'jpt_aom_nag', from: 'aomori',    to: 'nagoya',    points: 9  },
  { id: 'jpt_aki_tok', from: 'akita',     to: 'tokyo',     points: 5  },
  { id: 'jpt_aki_osa', from: 'akita',     to: 'osaka',     points: 9  },
  { id: 'jpt_mor_nag', from: 'morioka',   to: 'nagano',    points: 6  },
  { id: 'jpt_sen_kyo', from: 'sendai',    to: 'kyoto',     points: 8  },
  { id: 'jpt_sen_hir', from: 'sendai',    to: 'hiroshima', points: 12 },
  { id: 'jpt_nii_osa', from: 'niigata',   to: 'osaka',     points: 7  },
  { id: 'jpt_nii_shi', from: 'niigata',   to: 'shizuoka',  points: 5  },
  { id: 'jpt_kan_hir', from: 'kanazawa',  to: 'hiroshima', points: 8  },
  { id: 'jpt_nan_osa', from: 'nagano',    to: 'osaka',     points: 5  },
  { id: 'jpt_tok_osa', from: 'tokyo',     to: 'osaka',     points: 6  },
  { id: 'jpt_tok_hir', from: 'tokyo',     to: 'hiroshima', points: 10 },
  { id: 'jpt_tok_fuk', from: 'tokyo',     to: 'fukuoka',   points: 12 },
  { id: 'jpt_tok_kag', from: 'tokyo',     to: 'kagoshima', points: 16 },
  { id: 'jpt_yok_kyo', from: 'yokohama',  to: 'kyoto',     points: 6  },
  { id: 'jpt_shi_mat', from: 'shizuoka',  to: 'matsue',    points: 8  },
  { id: 'jpt_nag_tak', from: 'nagoya',    to: 'takamatsu', points: 5  },
  { id: 'jpt_nag_fuk', from: 'nagoya',    to: 'fukuoka',   points: 8  },
  { id: 'jpt_kyo_mya', from: 'kyoto',     to: 'matsuyama', points: 6  },
  { id: 'jpt_osa_fuk', from: 'osaka',     to: 'fukuoka',   points: 6  },
  { id: 'jpt_osa_kag', from: 'osaka',     to: 'kagoshima', points: 10 },
  { id: 'jpt_kob_nsg', from: 'kobe',      to: 'nagasaki',  points: 8  },
  { id: 'jpt_oka_oit', from: 'okayama',   to: 'oita',      points: 6  },
  { id: 'jpt_hir_kag', from: 'hiroshima', to: 'kagoshima', points: 6  },
  { id: 'jpt_mat_kag', from: 'matsue',    to: 'kagoshima', points: 8  },
];

export const JAPAN_MAP = {
  id: 'japan',
  name: 'Japan Express',
  shortName: 'Japan',
  subtitle: 'Share the high-speed Bullet Train across the islands',
  icon: '🚅',
  viewBox: JAPAN_VIEWBOX,
  compassPos: { x: 112, y: 120 },
  legendPos: { x: 742, y: 528 },
  showLength8Legend: false,
  startingTrains: 20,
  stationsEnabled: false,
  maxStations: 0,
  stationUnusedPoints: 0,
  bulletEnabled: true,
  bulletPool: 16,
  landmassPaths: JAPAN_LANDMASS_PATHS,
  cities: JAPAN_CITIES,
  cityById: JAPAN_CITY_BY_ID,
  routes: JAPAN_ROUTES,
  routeById: JAPAN_ROUTE_BY_ID,
  defaultExpansionId: 'bullet_network',
  expansions: [
    {
      id: 'bullet_network',
      name: 'Bullet Network',
      badge: '20 Trains · Shared Bullet Line',
      summary: '20 personal trains · 16 shared Bullet cars · Deal 4 (keep ≥2), draw 3 (keep ≥1) · Final round at ≤2 trains & (≤2 Bullets or no Bullet route fits) · Bullet rank bonus up to +25 (−20 for 0).',
      ticketDeckMode: 'single',
      initialDraw: 4,
      initialMinKeep: 2,
      drawCount: 3,
      drawMinKeep: 1,
      unkeptInitialToBottom: true,
      bonuses: { bulletRanking: true },
      tickets: JAPAN_TICKETS,
    },
  ],
};
