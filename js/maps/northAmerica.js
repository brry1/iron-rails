/**
 * Iron Rails — North America Railway Map & Expansion Packs (pure ESM, no DOM)
 * 36 cities across Canada & the USA, 100 routes, and 4 ticket/rule packs:
 * Classic (30), 1910 Rail Pack (35), Mega Rail (69), and Big Cities (35).
 */

export const MAP_VIEWBOX = { width: 1000, height: 620 };

export const LANDMASS_PATHS = {
  canadaNorth:
    'M 0 0 L 1000 0 L 1000 58 L 930 62 L 882 48 L 818 46 L 748 56 L 694 64 L 628 46 L 548 28 L 424 22 L 288 22 L 154 24 L 96 24 L 64 34 L 46 20 L 0 26 Z',

  mexicoSouth:
    'M 146 456 L 168 470 L 214 484 L 266 490 L 318 486 L 352 496 L 386 508 L 418 518 L 434 548 L 456 566 L 468 620 L 266 620 L 246 570 L 220 538 L 194 504 L 196 544 L 218 588 L 228 620 L 194 620 L 176 572 L 154 514 L 136 472 Z',

  continent: [
    'M 64 34 L 96 24 L 154 24',
    'L 288 22 L 424 22 L 548 28 L 628 46 L 694 64 L 748 56 L 818 46 L 882 48 L 928 62',
    'L 948 92 L 944 128 L 924 152 L 934 166',
    'L 916 178 L 902 184 L 892 204 L 872 222 L 866 248',
    'L 852 276 L 844 304 L 832 330 L 826 356 L 808 382',
    'L 802 404 L 796 426 L 790 456 L 802 492 L 820 538',
    'L 826 566 L 808 576 L 792 558 L 774 522 L 760 486',
    'L 724 472 L 680 472 L 640 480 L 614 494 L 588 490',
    'L 556 488 L 520 498 L 494 522 L 474 556 L 456 566',
    'L 434 548 L 418 518 L 386 508 L 352 496 L 318 486',
    'L 266 490 L 214 484 L 168 470 L 146 456',
    'L 134 432 L 114 402 L 94 366 L 78 326 L 68 286',
    'L 66 244 L 68 202 L 72 158 L 72 118 L 74 86 L 66 58 Z',
  ].join(' '),

  terrainWashes: [
    {
      d: 'M 140 52 C 210 38, 290 54, 336 122 C 372 178, 382 280, 356 356 C 324 394, 240 382, 188 320 C 122 246, 108 134, 140 52 Z',
      fill: '#aebc94',
      opacity: 0.38,
    },
    {
      d: 'M 730 156 C 788 122, 858 148, 864 216 C 868 292, 818 378, 744 404 C 696 398, 684 342, 710 278 C 724 234, 704 186, 730 156 Z',
      fill: '#aebc94',
      opacity: 0.28,
    },
    {
      d: 'M 152 346 C 212 318, 326 328, 376 378 C 402 422, 368 480, 292 482 C 210 482, 144 452, 138 398 C 134 372, 142 356, 152 346 Z',
      fill: '#dfc796',
      opacity: 0.28,
    },
  ],

  greatLakes: [
    'M 548 118 C 570 104, 610 104, 632 120 C 618 134, 580 138, 550 134 Z',
    'M 612 146 C 624 140, 636 148, 636 176 C 636 202, 626 216, 614 214 C 606 204, 604 168, 612 146 Z',
    'M 644 146 C 660 140, 676 154, 678 174 C 668 188, 650 186, 644 172 Z',
    'M 688 196 C 708 186, 730 182, 746 186 C 734 200, 708 206, 688 202 Z',
    'M 738 164 C 756 156, 776 156, 788 164 C 774 174, 754 176, 738 172 Z',
  ],

  mountains: [
    'M 212 72 l 8 -14 l 8 14 M 234 102 l 8 -14 l 8 14 M 254 134 l 8 -14 l 8 14',
    'M 272 162 l 9 -16 l 9 16 M 288 196 l 8 -14 l 8 14',
    'M 304 236 l 9 -16 l 9 16 M 322 276 l 8 -14 l 8 14 M 298 326 l 8 -13 l 8 13',
    'M 122 278 l 7 -12 l 7 12 M 136 312 l 7 -12 l 7 12 M 148 346 l 7 -12 l 7 12',
    'M 776 266 l 7 -11 l 7 11 M 762 298 l 7 -11 l 7 11 M 744 334 l 7 -11 l 7 11 M 724 366 l 7 -11 l 7 11',
  ],

  internationalBorders: [
    'M 74 88 L 154 88 L 276 88 L 412 90 L 512 94 L 542 104 L 596 128',
    'M 786 160 L 826 126 L 866 112 L 896 106',
    'M 146 456 L 168 470 L 214 484 L 266 490 L 318 486 L 352 496 L 386 508 L 418 518 L 434 548 L 456 566',
  ],

  subtleRegions: [
    'M 186 88 L 186 244',
    'M 276 88 L 276 246',
    'M 362 89 L 362 248',
    'M 456 92 L 456 490',
    'M 548 112 L 548 486',
    'M 642 146 L 642 478',
    'M 744 166 L 744 420',
    'M 110 244 L 456 244',
    'M 150 364 L 548 364',
    'M 456 306 L 836 306',
  ],

  longIsland: 'M 874 222 L 906 210 L 908 218 L 876 230 Z',
};

export const CITIES = [
  // Canada (6)
  { id: 'vancouver',     name: 'Vancouver',       x: 116, y: 56,  labelDx: 0,   labelDy: -15 },
  { id: 'calgary',       name: 'Calgary',         x: 244, y: 58,  labelDx: 0,   labelDy: -15 },
  { id: 'winnipeg',      name: 'Winnipeg',        x: 472, y: 74,  labelDx: 0,   labelDy: -15 },
  { id: 'saultstemarie', name: 'Sault St. Marie', x: 646, y: 112, labelDx: 0,   labelDy: -15 },
  { id: 'toronto',       name: 'Toronto',         x: 740, y: 148, labelDx: 0,   labelDy: -15 },
  { id: 'montreal',      name: 'Montreal',        x: 848, y: 84,  labelDx: 0,   labelDy: -15 },

  // West & Mountain (10)
  { id: 'seattle',       name: 'Seattle',         x: 112, y: 118, labelDx: -24, labelDy: -11 },
  { id: 'portland',      name: 'Portland',        x: 96,  y: 184, labelDx: -12, labelDy: 20  },
  { id: 'sanfrancisco',  name: 'San Francisco',   x: 86,  y: 316, labelDx: -4,  labelDy: 22  },
  { id: 'losangeles',    name: 'Los Angeles',     x: 142, y: 418, labelDx: -26, labelDy: 22  },
  { id: 'helena',        name: 'Helena',          x: 274, y: 158, labelDx: -18, labelDy: -14 },
  { id: 'saltlake',      name: 'Salt Lake City',  x: 230, y: 264, labelDx: -10, labelDy: -15 },
  { id: 'lasvegas',      name: 'Las Vegas',       x: 196, y: 364, labelDx: -8,  labelDy: 19  },
  { id: 'phoenix',       name: 'Phoenix',         x: 242, y: 424, labelDx: -14, labelDy: -14 },
  { id: 'denver',        name: 'Denver',          x: 350, y: 286, labelDx: 18,  labelDy: -13 },
  { id: 'santafe',       name: 'Santa Fe',        x: 332, y: 380, labelDx: -28, labelDy: 4   },

  // Midwest & Plains (7)
  { id: 'duluth',        name: 'Duluth',          x: 522, y: 154, labelDx: 0,   labelDy: -15 },
  { id: 'omaha',         name: 'Omaha',           x: 468, y: 244, labelDx: -10, labelDy: -14 },
  { id: 'kansascity',    name: 'Kansas City',     x: 492, y: 316, labelDx: -14, labelDy: 20  },
  { id: 'oklahomacity',  name: 'Oklahoma City',   x: 442, y: 380, labelDx: -18, labelDy: -14 },
  { id: 'littlerock',    name: 'Little Rock',     x: 540, y: 400, labelDx: 0,   labelDy: 20  },
  { id: 'chicago',       name: 'Chicago',         x: 602, y: 236, labelDx: 0,   labelDy: -15 },
  { id: 'saintlouis',    name: 'Saint Louis',     x: 576, y: 320, labelDx: -6,  labelDy: 21  },

  // South (9)
  { id: 'elpaso',        name: 'El Paso',         x: 320, y: 468, labelDx: -4,  labelDy: 21  },
  { id: 'dallas',        name: 'Dallas',          x: 460, y: 448, labelDx: -14, labelDy: -16 },
  { id: 'houston',       name: 'Houston',         x: 496, y: 514, labelDx: 0,   labelDy: 21  },
  { id: 'neworleans',    name: 'New Orleans',     x: 604, y: 484, labelDx: -8,  labelDy: 21  },
  { id: 'nashville',     name: 'Nashville',       x: 656, y: 368, labelDx: 0,   labelDy: 20  },
  { id: 'atlanta',       name: 'Atlanta',         x: 716, y: 414, labelDx: -18, labelDy: -14 },
  { id: 'raleigh',       name: 'Raleigh',         x: 786, y: 356, labelDx: 34,  labelDy: 4   },
  { id: 'charleston',    name: 'Charleston',      x: 786, y: 424, labelDx: 44,  labelDy: 4   },
  { id: 'miami',         name: 'Miami',           x: 806, y: 550, labelDx: 0,   labelDy: 20  },

  // Northeast & Mid-Atlantic (4)
  { id: 'pittsburgh',    name: 'Pittsburgh',      x: 752, y: 252, labelDx: -16, labelDy: -14 },
  { id: 'boston',        name: 'Boston',          x: 914, y: 154, labelDx: -4,  labelDy: -15 },
  { id: 'newyork',       name: 'New York',        x: 858, y: 222, labelDx: 38,  labelDy: 4   },
  { id: 'washington',    name: 'Washington',      x: 822, y: 298, labelDx: 44,  labelDy: 4   },
];

export const CITY_BY_ID = Object.fromEntries(CITIES.map((c) => [c.id, c]));

export const ROUTES = [
  // Canada & Pacific Northwest
  { id: 'r_van_cal',     from: 'vancouver',     to: 'calgary',       length: 3, color: 'gray' },
  { id: 'r_van_sea_1',   from: 'vancouver',     to: 'seattle',       length: 1, color: 'gray',   doubleGroup: 'van_sea', curveOffset: -7 },
  { id: 'r_van_sea_2',   from: 'vancouver',     to: 'seattle',       length: 1, color: 'gray',   doubleGroup: 'van_sea', curveOffset: 7 },
  { id: 'r_cal_sea',     from: 'calgary',       to: 'seattle',       length: 4, color: 'gray',   arch: -8 },
  { id: 'r_cal_hel',     from: 'calgary',       to: 'helena',        length: 4, color: 'gray' },
  { id: 'r_cal_win',     from: 'calgary',       to: 'winnipeg',      length: 6, color: 'white',  arch: -14 },
  { id: 'r_win_hel',     from: 'winnipeg',      to: 'helena',        length: 4, color: 'blue' },
  { id: 'r_win_dul',     from: 'winnipeg',      to: 'duluth',        length: 4, color: 'black' },
  { id: 'r_win_ssm',     from: 'winnipeg',      to: 'saultstemarie', length: 6, color: 'gray' },
  { id: 'r_ssm_dul',     from: 'saultstemarie', to: 'duluth',        length: 3, color: 'gray' },
  { id: 'r_ssm_tor',     from: 'saultstemarie', to: 'toronto',       length: 2, color: 'gray' },
  { id: 'r_ssm_mon',     from: 'saultstemarie', to: 'montreal',      length: 5, color: 'black',  arch: -14 },
  { id: 'r_tor_mon',     from: 'toronto',       to: 'montreal',      length: 3, color: 'gray' },
  { id: 'r_tor_dul',     from: 'toronto',       to: 'duluth',        length: 6, color: 'pink',   arch: -6 },
  { id: 'r_tor_chi',     from: 'toronto',       to: 'chicago',       length: 4, color: 'white' },
  { id: 'r_tor_pit',     from: 'toronto',       to: 'pittsburgh',    length: 2, color: 'gray' },
  { id: 'r_mon_bos_1',   from: 'montreal',      to: 'boston',        length: 2, color: 'gray',   doubleGroup: 'mon_bos', curveOffset: -7 },
  { id: 'r_mon_bos_2',   from: 'montreal',      to: 'boston',        length: 2, color: 'gray',   doubleGroup: 'mon_bos', curveOffset: 7 },
  { id: 'r_mon_ny',      from: 'montreal',      to: 'newyork',       length: 3, color: 'blue' },

  // Pacific Coast
  { id: 'r_sea_por_1',   from: 'seattle',       to: 'portland',      length: 1, color: 'gray',   doubleGroup: 'sea_por', curveOffset: -7 },
  { id: 'r_sea_por_2',   from: 'seattle',       to: 'portland',      length: 1, color: 'gray',   doubleGroup: 'sea_por', curveOffset: 7 },
  { id: 'r_sea_hel',     from: 'seattle',       to: 'helena',        length: 6, color: 'yellow' },
  { id: 'r_por_sf_1',    from: 'portland',      to: 'sanfrancisco',  length: 5, color: 'green',  doubleGroup: 'por_sf', curveOffset: -7, arch: 14 },
  { id: 'r_por_sf_2',    from: 'portland',      to: 'sanfrancisco',  length: 5, color: 'pink',   doubleGroup: 'por_sf', curveOffset: 7,  arch: 14 },
  { id: 'r_por_slc',     from: 'portland',      to: 'saltlake',      length: 6, color: 'blue',   arch: -18 },

  // California & Desert Southwest
  { id: 'r_sf_slc_1',    from: 'sanfrancisco',  to: 'saltlake',      length: 5, color: 'orange', doubleGroup: 'sf_slc', curveOffset: -7 },
  { id: 'r_sf_slc_2',    from: 'sanfrancisco',  to: 'saltlake',      length: 5, color: 'white',  doubleGroup: 'sf_slc', curveOffset: 7 },
  { id: 'r_sf_la_1',     from: 'sanfrancisco',  to: 'losangeles',    length: 3, color: 'yellow', doubleGroup: 'sf_la', curveOffset: -7, arch: 10 },
  { id: 'r_sf_la_2',     from: 'sanfrancisco',  to: 'losangeles',    length: 3, color: 'pink',   doubleGroup: 'sf_la', curveOffset: 7,  arch: 10 },
  { id: 'r_la_lv',       from: 'losangeles',    to: 'lasvegas',      length: 2, color: 'gray' },
  { id: 'r_la_phx',      from: 'losangeles',    to: 'phoenix',       length: 3, color: 'gray' },
  { id: 'r_la_elp',      from: 'losangeles',    to: 'elpaso',        length: 6, color: 'black',  arch: 26 },
  { id: 'r_lv_slc',      from: 'lasvegas',      to: 'saltlake',      length: 3, color: 'orange', arch: 12 },
  { id: 'r_phx_den',     from: 'phoenix',       to: 'denver',        length: 5, color: 'white',  arch: -14 },
  { id: 'r_phx_sf',      from: 'phoenix',       to: 'santafe',       length: 3, color: 'gray' },
  { id: 'r_phx_elp',     from: 'phoenix',       to: 'elpaso',        length: 3, color: 'gray' },

  // Rockies & High Plains
  { id: 'r_hel_slc',     from: 'helena',        to: 'saltlake',      length: 3, color: 'pink' },
  { id: 'r_hel_den',     from: 'helena',        to: 'denver',        length: 4, color: 'green' },
  { id: 'r_hel_oma',     from: 'helena',        to: 'omaha',         length: 5, color: 'red' },
  { id: 'r_hel_dul',     from: 'helena',        to: 'duluth',        length: 6, color: 'orange' },
  { id: 'r_slc_den_1',   from: 'saltlake',      to: 'denver',        length: 3, color: 'red',    doubleGroup: 'slc_den', curveOffset: -7, arch: -10 },
  { id: 'r_slc_den_2',   from: 'saltlake',      to: 'denver',        length: 3, color: 'yellow', doubleGroup: 'slc_den', curveOffset: 7,  arch: -10 },
  { id: 'r_den_sf',      from: 'denver',        to: 'santafe',       length: 2, color: 'gray' },
  { id: 'r_den_oma',     from: 'denver',        to: 'omaha',         length: 4, color: 'pink',   arch: -12 },
  { id: 'r_den_kc_1',    from: 'denver',        to: 'kansascity',    length: 4, color: 'black',  doubleGroup: 'den_kc', curveOffset: -7, arch: 8 },
  { id: 'r_den_kc_2',    from: 'denver',        to: 'kansascity',    length: 4, color: 'orange', doubleGroup: 'den_kc', curveOffset: 7,  arch: 8 },
  { id: 'r_den_okc',     from: 'denver',        to: 'oklahomacity',  length: 4, color: 'red',    arch: 12 },
  { id: 'r_sf_elp',      from: 'santafe',       to: 'elpaso',        length: 2, color: 'gray' },
  { id: 'r_sf_okc',      from: 'santafe',       to: 'oklahomacity',  length: 3, color: 'blue' },
  { id: 'r_elp_dal',     from: 'elpaso',        to: 'dallas',        length: 4, color: 'red',    arch: 4 },
  { id: 'r_elp_hou',     from: 'elpaso',        to: 'houston',       length: 6, color: 'green',  arch: 14 },
  { id: 'r_elp_okc',     from: 'elpaso',        to: 'oklahomacity',  length: 5, color: 'yellow' },

  // Plains, Midwest & Texas
  { id: 'r_dul_oma_1',   from: 'duluth',        to: 'omaha',         length: 2, color: 'gray',   doubleGroup: 'dul_oma', curveOffset: -7 },
  { id: 'r_dul_oma_2',   from: 'duluth',        to: 'omaha',         length: 2, color: 'gray',   doubleGroup: 'dul_oma', curveOffset: 7 },
  { id: 'r_dul_chi',     from: 'duluth',        to: 'chicago',       length: 3, color: 'red' },
  { id: 'r_oma_chi',     from: 'omaha',         to: 'chicago',       length: 4, color: 'blue' },
  { id: 'r_oma_kc_1',    from: 'omaha',         to: 'kansascity',    length: 1, color: 'gray',   doubleGroup: 'oma_kc', curveOffset: -7 },
  { id: 'r_oma_kc_2',    from: 'omaha',         to: 'kansascity',    length: 1, color: 'gray',   doubleGroup: 'oma_kc', curveOffset: 7 },
  { id: 'r_kc_okc_1',    from: 'kansascity',    to: 'oklahomacity',  length: 2, color: 'gray',   doubleGroup: 'kc_okc', curveOffset: -7 },
  { id: 'r_kc_okc_2',    from: 'kansascity',    to: 'oklahomacity',  length: 2, color: 'gray',   doubleGroup: 'kc_okc', curveOffset: 7 },
  { id: 'r_kc_stl_1',    from: 'kansascity',    to: 'saintlouis',    length: 2, color: 'blue',   doubleGroup: 'kc_stl', curveOffset: -7 },
  { id: 'r_kc_stl_2',    from: 'kansascity',    to: 'saintlouis',    length: 2, color: 'pink',   doubleGroup: 'kc_stl', curveOffset: 7 },
  { id: 'r_okc_dal_1',   from: 'oklahomacity',  to: 'dallas',        length: 2, color: 'gray',   doubleGroup: 'okc_dal', curveOffset: -7 },
  { id: 'r_okc_dal_2',   from: 'oklahomacity',  to: 'dallas',        length: 2, color: 'gray',   doubleGroup: 'okc_dal', curveOffset: 7 },
  { id: 'r_okc_lr',      from: 'oklahomacity',  to: 'littlerock',    length: 2, color: 'gray' },
  { id: 'r_dal_lr',      from: 'dallas',        to: 'littlerock',    length: 2, color: 'gray' },
  { id: 'r_dal_hou_1',   from: 'dallas',        to: 'houston',       length: 1, color: 'gray',   doubleGroup: 'dal_hou', curveOffset: -7 },
  { id: 'r_dal_hou_2',   from: 'dallas',        to: 'houston',       length: 1, color: 'gray',   doubleGroup: 'dal_hou', curveOffset: 7 },
  { id: 'r_hou_no',      from: 'houston',       to: 'neworleans',    length: 2, color: 'gray' },
  { id: 'r_lr_stl',      from: 'littlerock',    to: 'saintlouis',    length: 2, color: 'gray' },
  { id: 'r_lr_nas',      from: 'littlerock',    to: 'nashville',     length: 3, color: 'white' },
  { id: 'r_lr_no',       from: 'littlerock',    to: 'neworleans',    length: 3, color: 'green' },

  // Midwest & South
  { id: 'r_chi_stl_1',   from: 'chicago',       to: 'saintlouis',    length: 2, color: 'green',  doubleGroup: 'chi_stl', curveOffset: -7 },
  { id: 'r_chi_stl_2',   from: 'chicago',       to: 'saintlouis',    length: 2, color: 'white',  doubleGroup: 'chi_stl', curveOffset: 7 },
  { id: 'r_chi_pit_1',   from: 'chicago',       to: 'pittsburgh',    length: 3, color: 'orange', doubleGroup: 'chi_pit', curveOffset: -7, arch: -10 },
  { id: 'r_chi_pit_2',   from: 'chicago',       to: 'pittsburgh',    length: 3, color: 'black',  doubleGroup: 'chi_pit', curveOffset: 7,  arch: -10 },
  { id: 'r_stl_nas',     from: 'saintlouis',    to: 'nashville',     length: 2, color: 'gray' },
  { id: 'r_stl_pit',     from: 'saintlouis',    to: 'pittsburgh',    length: 5, color: 'green',  arch: 2 },
  { id: 'r_nas_pit',     from: 'nashville',     to: 'pittsburgh',    length: 4, color: 'yellow', arch: 10 },
  { id: 'r_nas_ral',     from: 'nashville',     to: 'raleigh',       length: 3, color: 'black' },
  { id: 'r_nas_atl',     from: 'nashville',     to: 'atlanta',       length: 1, color: 'gray' },
  { id: 'r_no_atl_1',    from: 'neworleans',    to: 'atlanta',       length: 4, color: 'yellow', doubleGroup: 'no_atl', curveOffset: -7, arch: -12 },
  { id: 'r_no_atl_2',    from: 'neworleans',    to: 'atlanta',       length: 4, color: 'orange', doubleGroup: 'no_atl', curveOffset: 7,  arch: -12 },
  { id: 'r_no_mia',      from: 'neworleans',    to: 'miami',         length: 6, color: 'red',    arch: -18 },
  { id: 'r_atl_ral_1',   from: 'atlanta',       to: 'raleigh',       length: 2, color: 'gray',   doubleGroup: 'atl_ral', curveOffset: -7 },
  { id: 'r_atl_ral_2',   from: 'atlanta',       to: 'raleigh',       length: 2, color: 'gray',   doubleGroup: 'atl_ral', curveOffset: 7 },
  { id: 'r_atl_cha',     from: 'atlanta',       to: 'charleston',    length: 2, color: 'gray' },
  { id: 'r_atl_mia',     from: 'atlanta',       to: 'miami',         length: 5, color: 'blue' },
  { id: 'r_ral_cha',     from: 'raleigh',       to: 'charleston',    length: 2, color: 'gray' },
  { id: 'r_cha_mia',     from: 'charleston',    to: 'miami',         length: 4, color: 'pink',   arch: -12 },

  // Northeast & Mid-Atlantic
  { id: 'r_pit_ny_1',    from: 'pittsburgh',    to: 'newyork',       length: 2, color: 'white',  doubleGroup: 'pit_ny', curveOffset: -7 },
  { id: 'r_pit_ny_2',    from: 'pittsburgh',    to: 'newyork',       length: 2, color: 'green',  doubleGroup: 'pit_ny', curveOffset: 7 },
  { id: 'r_pit_was',     from: 'pittsburgh',    to: 'washington',    length: 2, color: 'gray' },
  { id: 'r_pit_ral',     from: 'pittsburgh',    to: 'raleigh',       length: 2, color: 'gray' },
  { id: 'r_bos_ny_1',    from: 'boston',        to: 'newyork',       length: 2, color: 'yellow', doubleGroup: 'bos_ny', curveOffset: -7 },
  { id: 'r_bos_ny_2',    from: 'boston',        to: 'newyork',       length: 2, color: 'red',    doubleGroup: 'bos_ny', curveOffset: 7 },
  { id: 'r_ny_was_1',    from: 'newyork',       to: 'washington',    length: 2, color: 'orange', doubleGroup: 'ny_was', curveOffset: -7 },
  { id: 'r_ny_was_2',    from: 'newyork',       to: 'washington',    length: 2, color: 'black',  doubleGroup: 'ny_was', curveOffset: 7 },
  { id: 'r_was_ral_1',   from: 'washington',    to: 'raleigh',       length: 2, color: 'gray',   doubleGroup: 'was_ral', curveOffset: -7 },
  { id: 'r_was_ral_2',   from: 'washington',    to: 'raleigh',       length: 2, color: 'gray',   doubleGroup: 'was_ral', curveOffset: 7 },
];

export const ROUTE_BY_ID = Object.fromEntries(ROUTES.map((r) => [r.id, r]));

export const BIG_CITIES_IDS = ['chicago', 'dallas', 'houston', 'losangeles', 'miami', 'newyork', 'seattle'];
const BIG_CITY_SET = new Set(BIG_CITIES_IDS);

export const DESTINATION_TICKETS = [
  // Classic 30 North America tickets (4–22 pts)
  { id: 't_den_elp',  from: 'denver',        to: 'elpaso',        points: 4  },
  { id: 't_kc_hou',   from: 'kansascity',    to: 'houston',       points: 5  },
  { id: 't_ny_atl',   from: 'newyork',       to: 'atlanta',       points: 6  },
  { id: 't_chi_no',   from: 'chicago',       to: 'neworleans',    points: 7  },
  { id: 't_cal_slc',  from: 'calgary',       to: 'saltlake',      points: 7  },
  { id: 't_hel_la',   from: 'helena',        to: 'losangeles',    points: 8  },
  { id: 't_dul_hou',  from: 'duluth',        to: 'houston',       points: 8  },
  { id: 't_ssm_nas',  from: 'saultstemarie', to: 'nashville',     points: 8  },
  { id: 't_mon_atl',  from: 'montreal',      to: 'atlanta',       points: 9  },
  { id: 't_chi_sf',   from: 'chicago',       to: 'santafe',       points: 9  },
  { id: 't_tor_mia',  from: 'toronto',       to: 'miami',         points: 10 },
  { id: 't_dul_elp',  from: 'duluth',        to: 'elpaso',        points: 10 },
  { id: 't_por_phx',  from: 'portland',      to: 'phoenix',       points: 11 },
  { id: 't_dal_ny',   from: 'dallas',        to: 'newyork',       points: 11 },
  { id: 't_win_lr',   from: 'winnipeg',      to: 'littlerock',    points: 11 },
  { id: 't_den_pit',  from: 'denver',        to: 'pittsburgh',    points: 11 },
  { id: 't_win_hou',  from: 'winnipeg',      to: 'houston',       points: 12 },
  { id: 't_bos_mia',  from: 'boston',        to: 'miami',         points: 12 },
  { id: 't_van_sf',   from: 'vancouver',     to: 'santafe',       points: 13 },
  { id: 't_cal_phx',  from: 'calgary',       to: 'phoenix',       points: 13 },
  { id: 't_mon_no',   from: 'montreal',      to: 'neworleans',    points: 13 },
  { id: 't_la_chi',   from: 'losangeles',    to: 'chicago',       points: 16 },
  { id: 't_sf_atl',   from: 'sanfrancisco',  to: 'atlanta',       points: 17 },
  { id: 't_por_nas',  from: 'portland',      to: 'nashville',     points: 17 },
  { id: 't_van_mon',  from: 'vancouver',     to: 'montreal',      points: 20 },
  { id: 't_la_mia',   from: 'losangeles',    to: 'miami',         points: 20 },
  { id: 't_la_ny',    from: 'losangeles',    to: 'newyork',       points: 21 },
  { id: 't_sea_ny',   from: 'seattle',       to: 'newyork',       points: 22 },
  { id: 't_sea_la',   from: 'seattle',       to: 'losangeles',    points: 9  },
  { id: 't_ssm_okc',  from: 'saultstemarie', to: 'oklahomacity',  points: 9  },
];

// 35 original expansion tickets for the 1910 Rail Pack (exact Dijkstra shortest-path lengths)
export const PACK_1910_TICKETS = [
  { id: 't_ex_chicago_atlanta',            from: 'chicago',       to: 'atlanta',       points: 5  },
  { id: 't_ex_losangeles_saltlake',        from: 'losangeles',    to: 'saltlake',      points: 5  },
  { id: 't_ex_chicago_dallas',             from: 'chicago',       to: 'dallas',        points: 6  },
  { id: 't_ex_newyork_nashville',          from: 'newyork',       to: 'nashville',     points: 6  },
  { id: 't_ex_denver_saintlouis',          from: 'denver',        to: 'saintlouis',    points: 6  },
  { id: 't_ex_chicago_boston',             from: 'chicago',       to: 'boston',        points: 7  },
  { id: 't_ex_losangeles_denver',          from: 'losangeles',    to: 'denver',        points: 8  },
  { id: 't_ex_omaha_neworleans',           from: 'omaha',         to: 'neworleans',    points: 8  },
  { id: 't_ex_chicago_helena',             from: 'chicago',       to: 'helena',        points: 9  },
  { id: 't_ex_newyork_kansascity',         from: 'newyork',       to: 'kansascity',    points: 9  },
  { id: 't_ex_seattle_denver',             from: 'seattle',       to: 'denver',        points: 10 },
  { id: 't_ex_losangeles_dallas',          from: 'losangeles',    to: 'dallas',        points: 10 },
  { id: 't_ex_chicago_miami',              from: 'chicago',       to: 'miami',         points: 10 },
  { id: 't_ex_newyork_miami',              from: 'newyork',       to: 'miami',         points: 10 },
  { id: 't_ex_newyork_neworleans',         from: 'newyork',       to: 'neworleans',    points: 10 },
  { id: 't_ex_houston_pittsburgh',         from: 'houston',       to: 'pittsburgh',    points: 10 },
  { id: 't_ex_houston_toronto',            from: 'houston',       to: 'toronto',       points: 11 },
  { id: 't_ex_vancouver_denver',           from: 'vancouver',     to: 'denver',        points: 11 },
  { id: 't_ex_kansascity_boston',          from: 'kansascity',    to: 'boston',        points: 11 },
  { id: 't_ex_littlerock_montreal',        from: 'littlerock',    to: 'montreal',      points: 11 },
  { id: 't_ex_losangeles_calgary',         from: 'losangeles',    to: 'calgary',       points: 12 },
  { id: 't_ex_vancouver_duluth',           from: 'vancouver',     to: 'duluth',        points: 13 },
  { id: 't_ex_helena_neworleans',          from: 'helena',        to: 'neworleans',    points: 13 },
  { id: 't_ex_washington_santafe',         from: 'washington',    to: 'santafe',       points: 13 },
  { id: 't_ex_seattle_oklahomacity',       from: 'seattle',       to: 'oklahomacity',  points: 14 },
  { id: 't_ex_miami_denver',               from: 'miami',         to: 'denver',        points: 14 },
  { id: 't_ex_calgary_nashville',          from: 'calgary',       to: 'nashville',     points: 14 },
  { id: 't_ex_seattle_chicago',            from: 'seattle',       to: 'chicago',       points: 15 },
  { id: 't_ex_losangeles_atlanta',         from: 'losangeles',    to: 'atlanta',       points: 15 },
  { id: 't_ex_portland_houston',           from: 'portland',      to: 'houston',       points: 16 },
  { id: 't_ex_seattle_houston',            from: 'seattle',       to: 'houston',       points: 17 },
  { id: 't_ex_miami_winnipeg',             from: 'miami',         to: 'winnipeg',      points: 17 },
  { id: 't_ex_sanfrancisco_saultstemarie', from: 'sanfrancisco', to: 'saultstemarie', points: 17 },
  { id: 't_ex_lasvegas_newyork',           from: 'lasvegas',      to: 'newyork',       points: 19 },
  { id: 't_ex_phoenix_boston',             from: 'phoenix',       to: 'boston',        points: 19 },
];

// 4 extra tickets to complete the 69-card Mega Rail deck
export const MEGA_EXTRA_TICKETS = [
  { id: 't_ex_nashville_montreal',   from: 'nashville',  to: 'montreal', points: 9  },
  { id: 't_ex_atlanta_duluth',       from: 'atlanta',    to: 'duluth',   points: 8  },
  { id: 't_ex_seattle_miami',        from: 'seattle',    to: 'miami',    points: 22 },
  { id: 't_ex_losangeles_montreal',  from: 'losangeles', to: 'montreal', points: 22 },
];

export const MEGA_TICKETS = [
  ...DESTINATION_TICKETS,
  ...PACK_1910_TICKETS,
  ...MEGA_EXTRA_TICKETS,
];

// 35 hub-focused tickets where at least one endpoint is in BIG_CITIES_IDS
export const BIG_CITIES_TICKETS = MEGA_TICKETS.filter(
  (t) => BIG_CITY_SET.has(t.from) || BIG_CITY_SET.has(t.to)
).slice(0, 35);

export const NORTH_AMERICA_MAP = {
  id: 'north_america',
  name: 'North America',
  shortName: 'N. America',
  subtitle: 'Build iconic railways across North America',
  icon: '🚂',
  viewBox: MAP_VIEWBOX,
  compassPos: { x: 72, y: 540 },
  legendPos: { x: 618, y: 544 },
  showLength8Legend: false,
  startingTrains: 45,
  stationsEnabled: false,
  maxStations: 0,
  stationUnusedPoints: 0,
  bulletEnabled: false,
  bulletPool: 0,
  landmassPaths: LANDMASS_PATHS,
  cities: CITIES,
  cityById: CITY_BY_ID,
  routes: ROUTES,
  routeById: ROUTE_BY_ID,
  defaultExpansionId: 'classic',
  expansions: [
    {
      id: 'classic',
      name: 'Classic',
      badge: '30 Tickets',
      summary: '30 tickets · Deal 3 (keep ≥2) · Draw 3 (keep ≥1) · +10 Longest Path',
      ticketDeckMode: 'single',
      initialDraw: 3,
      initialMinKeep: 2,
      drawCount: 3,
      drawMinKeep: 1,
      unkeptInitialToBottom: true,
      bonuses: { longestPath: 10 },
      tickets: DESTINATION_TICKETS,
    },
    {
      id: 'pack_1910',
      name: '1910 Rail Pack',
      badge: '35 New · +15 Bonus',
      summary: '35 new tickets · Deal 3 (keep ≥2), draw 3 (keep ≥1) · +15 Most Completed Tickets bonus (replaces Longest Path).',
      ticketDeckMode: 'single',
      initialDraw: 3,
      initialMinKeep: 2,
      drawCount: 3,
      drawMinKeep: 1,
      unkeptInitialToBottom: true,
      bonuses: { mostTickets: 15 },
      tickets: PACK_1910_TICKETS,
    },
    {
      id: 'mega',
      name: 'Mega Rail',
      badge: '69 Tickets · Both Bonuses',
      summary: 'All 69 tickets · Deal 5 (keep ≥3) · Draw 4 (keep ≥1) · +10 Longest & +15 Most Tickets',
      ticketDeckMode: 'single',
      initialDraw: 5,
      initialMinKeep: 3,
      drawCount: 4,
      drawMinKeep: 1,
      unkeptInitialToBottom: true,
      bonuses: { longestPath: 10, mostTickets: 15 },
      tickets: MEGA_TICKETS,
    },
    {
      id: 'big_cities',
      name: 'Big Cities',
      badge: '35 Hub Tickets',
      summary: '35 major-hub tickets · Deal 4 (keep ≥2) · Draw 4 (keep ≥1) · No bonus cards',
      ticketDeckMode: 'single',
      initialDraw: 4,
      initialMinKeep: 2,
      drawCount: 4,
      drawMinKeep: 1,
      unkeptInitialToBottom: true,
      bonuses: {},
      bigCityIds: BIG_CITIES_IDS,
      tickets: BIG_CITIES_TICKETS,
    },
  ],
};
