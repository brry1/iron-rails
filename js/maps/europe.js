/**
 * Iron Rails — Europe Railway Map & Expansion Packs (pure ESM, no DOM)
 * 34 cities, 82 routes including Ferries, Mountain Tunnels, and a Length-8 Northern Express.
 * Supports Classic Europe (6 Long + 40 Regular) and Grand Europe (6 Long + 56 Regular).
 */

export const EUROPE_VIEWBOX = { width: 1000, height: 620 };

export const EUROPE_LANDMASS_PATHS = {
  // Main European mainland (full-bleed eastern edge)
  continent: [
    // Northern Norway/Sweden -> Finland -> Northern Russia
    'M 426 60 L 448 34 L 492 14 L 542 0 L 1000 0',
    // Eastern full-bleed border
    'L 1000 620 L 964 620 L 948 564 L 916 526 L 866 492',
    // Anatolia / Istanbul -> Aegean
    'L 818 476 L 802 496 L 788 524 L 760 518 L 742 492',
    // Greece & Peloponnese
    'L 716 496 L 702 528 L 710 562 L 682 574 L 664 550 L 642 524',
    // Adriatic coast -> Italy
    'L 616 488 L 584 446 L 544 416 L 516 392 L 502 414',
    'L 522 456 L 548 504 L 566 532 L 546 544 L 514 516 L 478 486 L 456 446 L 434 418',
    // French Riviera -> Spain -> Portugal
    'L 402 414 L 368 408 L 328 408 L 294 428 L 266 456 L 236 498 L 194 518',
    'L 144 514 L 96 496 L 72 464 L 78 422 L 96 384 L 144 374 L 192 384',
    // Bay of Biscay -> Brittany -> English Channel
    'L 202 350 L 184 316 L 136 290 L 140 264 L 186 254 L 240 248 L 288 228',
    // Low Countries -> Jutland
    'L 318 194 L 358 172 L 404 166 L 424 134 L 432 106 L 456 102',
    // Baltic & Scandinavia cutout
    'L 462 146 L 504 156 L 552 158 L 598 156 L 634 140 L 660 106 L 688 86',
    'L 744 82 L 758 64 L 710 56 L 642 66 L 610 108 L 568 124 L 538 110 L 508 74 L 468 78 L 432 94 Z',
  ].join(' '),

  // Great Lakes slot reused for Black Sea & Caspian edge accent inside clipped frame
  greatLakes: [
    // Black Sea
    'M 758 430 C 788 398, 868 386, 922 406 C 950 432, 926 468, 868 474 C 814 480, 766 466, 758 430 Z',
    // Lake Ladoga near St. Petersburg
    'M 806 38 C 824 28, 846 34, 848 52 C 836 66, 812 64, 806 38 Z',
  ],

  // British Isles, Ireland, Denmark island, Sicily, Sardinia, Corsica, Crete
  islands: [
    // Great Britain
    'M 192 86 L 222 80 L 234 114 L 258 152 L 268 192 L 262 216 L 218 228 L 178 226 L 182 194 L 198 172 L 180 144 L 182 110 Z',
    // Ireland
    'M 122 146 L 154 142 L 166 174 L 154 206 L 116 208 L 112 174 Z',
    // Zealand (Copenhagen)
    'M 454 96 L 478 94 L 486 116 L 464 128 L 448 114 Z',
    // Corsica & Sardinia
    'M 398 446 L 414 446 L 418 472 L 402 478 Z',
    'M 396 488 L 418 486 L 422 522 L 398 528 Z',
    // Sicily
    'M 498 538 L 538 536 L 528 564 L 494 556 Z',
    // Crete
    'M 692 588 L 748 584 L 746 598 L 694 598 Z',
  ],

  // Soft watercolor mountain terrain washes clipped to continent
  terrainWashes: [
    // Alps
    { d: 'M 336 320 C 386 286, 468 286, 514 334 C 524 378, 468 408, 396 394 C 344 384, 320 350, 336 320 Z', fill: '#aebc94', opacity: 0.42 },
    // Pyrenees
    { d: 'M 192 368 C 232 356, 286 364, 306 396 C 288 420, 224 416, 190 398 Z', fill: '#aebc94', opacity: 0.34 },
    // Carpathians & Balkans
    { d: 'M 610 318 C 668 298, 742 322, 748 396 C 742 462, 694 492, 636 462 C 594 426, 584 358, 610 318 Z', fill: '#aebc94', opacity: 0.34 },
    // Iberian plateau warm ochre
    { d: 'M 102 390 C 166 376, 250 388, 256 446 C 244 498, 166 510, 108 486 Z', fill: '#dfc796', opacity: 0.30 },
  ],

  mountains: [
    // Alps ticks
    'M 362 344 l 8 -14 l 8 14 M 392 338 l 9 -16 l 9 16 M 426 336 l 9 -16 l 9 16 M 458 342 l 8 -14 l 8 14',
    // Pyrenees ticks
    'M 224 388 l 7 -12 l 7 12 M 248 392 l 7 -12 l 7 12',
    // Carpathian / Balkan ticks
    'M 656 352 l 8 -13 l 8 13 M 684 374 l 8 -13 l 8 13 M 672 426 l 8 -13 l 8 13 M 716 442 l 8 -13 l 8 13',
  ],

  internationalBorders: [
    'M 232 248 L 288 348 L 352 384',
    'M 342 184 L 356 268 L 372 340',
    'M 498 156 L 548 258 L 602 356',
    'M 692 140 L 704 282 L 730 398',
  ],

  subtleRegions: [
    'M 164 380 L 154 510',
    'M 426 240 L 538 240',
    'M 548 320 L 664 320',
    'M 730 220 L 948 220',
  ],
};

export const EUROPE_CITIES = [
  // British Isles
  { id: 'edinburgh',    name: 'Edinburgh',     x: 204, y: 122, labelDx: -6,  labelDy: -14 },
  { id: 'london',       name: 'London',        x: 238, y: 208, labelDx: -28, labelDy: 2   },
  // Western Europe
  { id: 'brest',        name: 'Brest',         x: 156, y: 274, labelDx: -22, labelDy: 14  },
  { id: 'paris',        name: 'Paris',         x: 268, y: 288, labelDx: -18, labelDy: -13 },
  { id: 'amsterdam',    name: 'Amsterdam',     x: 332, y: 186, labelDx: -6,  labelDy: -14 },
  { id: 'brussels',     name: 'Brussels',      x: 316, y: 234, labelDx: -16, labelDy: -13 },
  // Iberia
  { id: 'lisbon',       name: 'Lisbon',        x: 92,  y: 446, labelDx: 0,   labelDy: 19  },
  { id: 'madrid',       name: 'Madrid',        x: 168, y: 422, labelDx: -4,  labelDy: -14 },
  { id: 'barcelona',    name: 'Barcelona',     x: 268, y: 428, labelDx: 0,   labelDy: 19  },
  { id: 'marseille',    name: 'Marseille',     x: 338, y: 392, labelDx: 2,   labelDy: 19  },
  // Central Europe
  { id: 'frankfurt',    name: 'Frankfurt',     x: 404, y: 238, labelDx: 0,   labelDy: -14 },
  { id: 'zurich',       name: 'Zurich',        x: 382, y: 326, labelDx: -18, labelDy: 15  },
  { id: 'munich',       name: 'Munich',        x: 454, y: 300, labelDx: 10,  labelDy: -14 },
  { id: 'berlin',       name: 'Berlin',        x: 500, y: 198, labelDx: 0,   labelDy: -14 },
  { id: 'prague',       name: 'Prague',        x: 528, y: 268, labelDx: 16,  labelDy: -13 },
  { id: 'vienna',       name: 'Vienna',        x: 572, y: 324, labelDx: 18,  labelDy: -13 },
  // Scandinavia
  { id: 'copenhagen',   name: 'Copenhagen',    x: 468, y: 112, labelDx: -10, labelDy: -14 },
  { id: 'stockholm',    name: 'Stockholm',     x: 586, y: 74,  labelDx: 0,   labelDy: -14 },
  // Italy
  { id: 'milan',        name: 'Milan',         x: 422, y: 384, labelDx: -18, labelDy: 17  },
  { id: 'venice',       name: 'Venice',        x: 492, y: 378, labelDx: 4,   labelDy: -14 },
  { id: 'rome',         name: 'Rome',          x: 486, y: 472, labelDx: -22, labelDy: 16  },
  // Eastern & Baltic
  { id: 'warsaw',       name: 'Warsaw',        x: 626, y: 212, labelDx: 0,   labelDy: -14 },
  { id: 'riga',         name: 'Riga',          x: 668, y: 122, labelDx: 0,   labelDy: -14 },
  { id: 'stpetersburg', name: 'St. Petersburg',x: 786, y: 78,  labelDx: 0,   labelDy: -14 },
  { id: 'smolensk',     name: 'Smolensk',      x: 794, y: 184, labelDx: 0,   labelDy: -14 },
  { id: 'moscow',       name: 'Moscow',        x: 912, y: 158, labelDx: 0,   labelDy: -14 },
  { id: 'kyiv',         name: 'Kyiv',          x: 768, y: 274, labelDx: 14,  labelDy: -13 },
  // Balkans & Southeast
  { id: 'budapest',     name: 'Budapest',      x: 626, y: 348, labelDx: 6,   labelDy: 19  },
  { id: 'zagreb',       name: 'Zagreb',        x: 556, y: 404, labelDx: -8,  labelDy: 19  },
  { id: 'bucharest',    name: 'Bucharest',     x: 742, y: 392, labelDx: 10,  labelDy: -13 },
  { id: 'sofia',        name: 'Sofia',         x: 682, y: 452, labelDx: -4,  labelDy: 19  },
  { id: 'athens',       name: 'Athens',        x: 678, y: 546, labelDx: 0,   labelDy: 19  },
  { id: 'sevastopol',   name: 'Sevastopol',    x: 866, y: 368, labelDx: 28,  labelDy: -13 },
  { id: 'istanbul',     name: 'Istanbul',      x: 818, y: 486, labelDx: 24,  labelDy: 17  },
];

export const EUROPE_CITY_BY_ID = Object.fromEntries(EUROPE_CITIES.map((c) => [c.id, c]));

export const EUROPE_ROUTES = [
  // British Isles & North Sea / Channel Ferries
  { id: 'eu_edi_lon_1',  from: 'edinburgh',    to: 'london',       length: 4, color: 'black',  doubleGroup: 'eu_edi_lon', curveOffset: -7 },
  { id: 'eu_edi_lon_2',  from: 'edinburgh',    to: 'london',       length: 4, color: 'orange', doubleGroup: 'eu_edi_lon', curveOffset: 7 },
  { id: 'eu_lon_ams',    from: 'london',       to: 'amsterdam',    length: 2, color: 'gray',   ferryLocos: 2 },
  { id: 'eu_lon_bru',    from: 'london',       to: 'brussels',     length: 2, color: 'gray',   ferryLocos: 1 },
  { id: 'eu_lon_par_1',  from: 'london',       to: 'paris',        length: 2, color: 'gray',   ferryLocos: 1, doubleGroup: 'eu_lon_par', curveOffset: -7 },
  { id: 'eu_lon_par_2',  from: 'london',       to: 'paris',        length: 2, color: 'gray',   ferryLocos: 1, doubleGroup: 'eu_lon_par', curveOffset: 7 },

  // Western Europe
  { id: 'eu_bre_par',    from: 'brest',        to: 'paris',        length: 3, color: 'black' },
  { id: 'eu_bre_mad',    from: 'brest',        to: 'madrid',       length: 5, color: 'pink',   arch: 12 },
  { id: 'eu_par_bru_1',  from: 'paris',        to: 'brussels',     length: 2, color: 'yellow', doubleGroup: 'eu_par_bru', curveOffset: -7 },
  { id: 'eu_par_bru_2',  from: 'paris',        to: 'brussels',     length: 2, color: 'red',    doubleGroup: 'eu_par_bru', curveOffset: 7 },
  { id: 'eu_par_fra_1',  from: 'paris',        to: 'frankfurt',    length: 3, color: 'white',  doubleGroup: 'eu_par_fra', curveOffset: -7, arch: 14 },
  { id: 'eu_par_fra_2',  from: 'paris',        to: 'frankfurt',    length: 3, color: 'orange', doubleGroup: 'eu_par_fra', curveOffset: 7,  arch: 14 },
  { id: 'eu_par_zur',    from: 'paris',        to: 'zurich',       length: 3, color: 'gray',   isTunnel: true, arch: 8 },
  { id: 'eu_par_mar',    from: 'paris',        to: 'marseille',    length: 4, color: 'blue' },
  { id: 'eu_ams_bru',    from: 'amsterdam',    to: 'brussels',     length: 1, color: 'black' },
  { id: 'eu_ams_fra',    from: 'amsterdam',    to: 'frankfurt',    length: 2, color: 'white' },
  { id: 'eu_ams_ber',    from: 'amsterdam',    to: 'berlin',       length: 4, color: 'yellow', arch: -10 },
  { id: 'eu_bru_fra',    from: 'brussels',     to: 'frankfurt',    length: 2, color: 'blue' },

  // Iberia & Western Mediterranean
  { id: 'eu_lis_mad',    from: 'lisbon',       to: 'madrid',       length: 3, color: 'pink' },
  { id: 'eu_lis_bar',    from: 'lisbon',       to: 'barcelona',    length: 5, color: 'green',  arch: 26 },
  { id: 'eu_mad_bar_1',  from: 'madrid',       to: 'barcelona',    length: 2, color: 'yellow', isTunnel: true, doubleGroup: 'eu_mad_bar', curveOffset: -7 },
  { id: 'eu_mad_bar_2',  from: 'madrid',       to: 'barcelona',    length: 2, color: 'red',    isTunnel: true, doubleGroup: 'eu_mad_bar', curveOffset: 7 },
  { id: 'eu_bar_mar',    from: 'barcelona',    to: 'marseille',    length: 3, color: 'gray',   isTunnel: true },
  { id: 'eu_mar_zur',    from: 'marseille',    to: 'zurich',       length: 2, color: 'pink',   isTunnel: true },
  { id: 'eu_mar_mil',    from: 'marseille',    to: 'milan',        length: 2, color: 'orange' },
  { id: 'eu_mar_rom',    from: 'marseille',    to: 'rome',         length: 4, color: 'gray',   ferryLocos: 1, arch: 12 },

  // Central Europe & Alps (Tunnels)
  { id: 'eu_fra_ber_1',  from: 'frankfurt',    to: 'berlin',       length: 3, color: 'black',  doubleGroup: 'eu_fra_ber', curveOffset: -7 },
  { id: 'eu_fra_ber_2',  from: 'frankfurt',    to: 'berlin',       length: 3, color: 'red',    doubleGroup: 'eu_fra_ber', curveOffset: 7 },
  { id: 'eu_fra_mun',    from: 'frankfurt',    to: 'munich',       length: 2, color: 'pink' },
  { id: 'eu_fra_zur',    from: 'frankfurt',    to: 'zurich',       length: 2, color: 'green' },
  { id: 'eu_zur_mun',    from: 'zurich',       to: 'munich',       length: 2, color: 'yellow', isTunnel: true },
  { id: 'eu_zur_mil',    from: 'zurich',       to: 'milan',        length: 2, color: 'green',  isTunnel: true },
  { id: 'eu_mun_ber',    from: 'munich',       to: 'berlin',       length: 3, color: 'blue' },
  { id: 'eu_mun_pra',    from: 'munich',       to: 'prague',       length: 2, color: 'gray' },
  { id: 'eu_mun_vie',    from: 'munich',       to: 'vienna',       length: 3, color: 'orange', isTunnel: true },
  { id: 'eu_mun_ven',    from: 'munich',       to: 'venice',       length: 2, color: 'blue',   isTunnel: true },
  { id: 'eu_ber_cop_1',  from: 'berlin',       to: 'copenhagen',   length: 3, color: 'gray',   ferryLocos: 1, doubleGroup: 'eu_ber_cop', curveOffset: -7 },
  { id: 'eu_ber_cop_2',  from: 'berlin',       to: 'copenhagen',   length: 3, color: 'gray',   ferryLocos: 1, doubleGroup: 'eu_ber_cop', curveOffset: 7 },
  { id: 'eu_ber_pra',    from: 'berlin',       to: 'prague',       length: 2, color: 'green' },
  { id: 'eu_ber_war_1',  from: 'berlin',       to: 'warsaw',       length: 4, color: 'pink',   doubleGroup: 'eu_ber_war', curveOffset: -7, arch: -8 },
  { id: 'eu_ber_war_2',  from: 'berlin',       to: 'warsaw',       length: 4, color: 'yellow', doubleGroup: 'eu_ber_war', curveOffset: 7,  arch: -8 },
  { id: 'eu_pra_war',    from: 'prague',       to: 'warsaw',       length: 3, color: 'red' },
  { id: 'eu_pra_vie',    from: 'prague',       to: 'vienna',       length: 2, color: 'white' },
  { id: 'eu_vie_war',    from: 'vienna',       to: 'warsaw',       length: 4, color: 'blue' },
  { id: 'eu_vie_bud_1',  from: 'vienna',       to: 'budapest',     length: 1, color: 'red',    doubleGroup: 'eu_vie_bud', curveOffset: -7 },
  { id: 'eu_vie_bud_2',  from: 'vienna',       to: 'budapest',     length: 1, color: 'white',  doubleGroup: 'eu_vie_bud', curveOffset: 7 },
  { id: 'eu_vie_zag',    from: 'vienna',       to: 'zagreb',       length: 2, color: 'gray' },
  { id: 'eu_vie_ven',    from: 'vienna',       to: 'venice',       length: 2, color: 'black' },

  // Scandinavia & Length-8 Northern Express
  { id: 'eu_cop_sto',    from: 'copenhagen',   to: 'stockholm',    length: 3, color: 'yellow', doubleGroup: 'eu_cop_sto', curveOffset: -7 },
  { id: 'eu_cop_sto_2',  from: 'copenhagen',   to: 'stockholm',    length: 3, color: 'white',  doubleGroup: 'eu_cop_sto', curveOffset: 7 },
  { id: 'eu_sto_rig',    from: 'stockholm',    to: 'riga',         length: 3, color: 'gray',   ferryLocos: 1 },
  { id: 'eu_sto_pet',    from: 'stockholm',    to: 'stpetersburg', length: 8, color: 'gray',   isTunnel: true, arch: -16 },

  // Italy
  { id: 'eu_mil_ven',    from: 'milan',        to: 'venice',       length: 2, color: 'black',  isTunnel: true },
  { id: 'eu_mil_rom',    from: 'milan',        to: 'rome',         length: 3, color: 'red' },
  { id: 'eu_ven_rom',    from: 'venice',       to: 'rome',         length: 3, color: 'yellow' },
  { id: 'eu_ven_zag',    from: 'venice',       to: 'zagreb',       length: 2, color: 'gray' },
  { id: 'eu_rom_ath',    from: 'rome',         to: 'athens',       length: 5, color: 'gray',   ferryLocos: 2, arch: 14 },

  // Eastern Europe & Baltic
  { id: 'eu_war_rig',    from: 'warsaw',       to: 'riga',         length: 3, color: 'black' },
  { id: 'eu_war_smo',    from: 'warsaw',       to: 'smolensk',     length: 4, color: 'orange' },
  { id: 'eu_war_kyi',    from: 'warsaw',       to: 'kyiv',         length: 4, color: 'green' },
  { id: 'eu_rig_pet',    from: 'riga',         to: 'stpetersburg', length: 4, color: 'blue' },
  { id: 'eu_rig_smo',    from: 'riga',         to: 'smolensk',     length: 4, color: 'yellow' },
  { id: 'eu_pet_mos',    from: 'stpetersburg', to: 'moscow',       length: 4, color: 'white' },
  { id: 'eu_pet_smo',    from: 'stpetersburg', to: 'smolensk',     length: 3, color: 'green' },
  { id: 'eu_smo_mos',    from: 'smolensk',     to: 'moscow',       length: 3, color: 'red' },
  { id: 'eu_smo_kyi',    from: 'smolensk',     to: 'kyiv',         length: 3, color: 'pink' },
  { id: 'eu_mos_kyi',    from: 'moscow',       to: 'kyiv',         length: 4, color: 'orange', arch: -14 },
  { id: 'eu_kyi_bud',    from: 'kyiv',         to: 'budapest',     length: 4, color: 'gray',   isTunnel: true },
  { id: 'eu_kyi_buc',    from: 'kyiv',         to: 'bucharest',    length: 4, color: 'red' },
  { id: 'eu_kyi_sev',    from: 'kyiv',         to: 'sevastopol',   length: 4, color: 'yellow' },

  // Balkans, Greece & Black Sea
  { id: 'eu_bud_zag',    from: 'budapest',     to: 'zagreb',       length: 2, color: 'orange' },
  { id: 'eu_bud_buc',    from: 'budapest',     to: 'bucharest',    length: 4, color: 'gray',   isTunnel: true },
  { id: 'eu_bud_sof',    from: 'budapest',     to: 'sofia',        length: 3, color: 'pink',   isTunnel: true },
  { id: 'eu_zag_sof',    from: 'zagreb',       to: 'sofia',        length: 4, color: 'green',  isTunnel: true },
  { id: 'eu_zag_ath',    from: 'zagreb',       to: 'athens',       length: 5, color: 'blue',   arch: 10 },
  { id: 'eu_buc_sof',    from: 'bucharest',    to: 'sofia',        length: 2, color: 'gray',   isTunnel: true },
  { id: 'eu_buc_sev',    from: 'bucharest',    to: 'sevastopol',   length: 4, color: 'white',  arch: -8 },
  { id: 'eu_buc_ist',    from: 'bucharest',    to: 'istanbul',     length: 3, color: 'yellow' },
  { id: 'eu_sof_ath',    from: 'sofia',        to: 'athens',       length: 3, color: 'pink',   isTunnel: true },
  { id: 'eu_sof_ist',    from: 'sofia',        to: 'istanbul',     length: 3, color: 'blue',   isTunnel: true },
  { id: 'eu_ath_ist',    from: 'athens',       to: 'istanbul',     length: 4, color: 'gray',   ferryLocos: 1 },
  { id: 'eu_sev_ist',    from: 'sevastopol',   to: 'istanbul',     length: 4, color: 'gray',   ferryLocos: 2 },
];

export const EUROPE_ROUTE_BY_ID = Object.fromEntries(EUROPE_ROUTES.map((r) => [r.id, r]));

// 6 Long Tickets (exact Dijkstra shortest-path lengths: 20–21 pts)
export const EUROPE_LONG_TICKETS = [
  { id: 'eul_edi_ist', from: 'edinburgh', to: 'istanbul',     points: 20 },
  { id: 'eul_bre_pet', from: 'brest',     to: 'stpetersburg', points: 20 },
  { id: 'eul_bre_mos', from: 'brest',     to: 'moscow',       points: 20 },
  { id: 'eul_lis_ist', from: 'lisbon',    to: 'istanbul',     points: 21 },
  { id: 'eul_mad_sev', from: 'madrid',    to: 'sevastopol',   points: 20 },
  { id: 'eul_mad_mos', from: 'madrid',    to: 'moscow',       points: 20 },
];

// 40 Classic Europe Regular Tickets (exact Dijkstra shortest-path lengths)
export const EUROPE_REGULAR_40 = [
  { id: 'eur_ams_mun', from: 'amsterdam',  to: 'munich',       points: 4  },
  { id: 'eur_par_vie', from: 'paris',      to: 'vienna',       points: 8  },
  { id: 'eur_lon_ber', from: 'london',     to: 'berlin',       points: 6  },
  { id: 'eur_lon_vie', from: 'london',     to: 'vienna',       points: 9  },
  { id: 'eur_edi_par', from: 'edinburgh',  to: 'paris',        points: 6  },
  { id: 'eur_bre_mar', from: 'brest',      to: 'marseille',    points: 7  },
  { id: 'eur_bre_ven', from: 'brest',      to: 'venice',       points: 10 },
  { id: 'eur_mad_zur', from: 'madrid',     to: 'zurich',       points: 7  },
  { id: 'eur_mad_par', from: 'madrid',     to: 'paris',        points: 8  },
  { id: 'eur_lis_par', from: 'lisbon',     to: 'paris',        points: 11 },
  { id: 'eur_bar_mun', from: 'barcelona',  to: 'munich',       points: 7  },
  { id: 'eur_bar_bru', from: 'barcelona',  to: 'brussels',     points: 9  },
  { id: 'eur_mar_fra', from: 'marseille',  to: 'frankfurt',    points: 4  },
  { id: 'eur_mar_bud', from: 'marseille',  to: 'budapest',     points: 7  },
  { id: 'eur_zur_bud', from: 'zurich',     to: 'budapest',     points: 6  },
  { id: 'eur_zur_rom', from: 'zurich',     to: 'rome',         points: 5  },
  { id: 'eur_fra_cop', from: 'frankfurt',  to: 'copenhagen',   points: 6  },
  { id: 'eur_fra_smo', from: 'frankfurt',  to: 'smolensk',     points: 11 },
  { id: 'eur_ber_rom', from: 'berlin',     to: 'rome',         points: 8  },
  { id: 'eur_ber_buc', from: 'berlin',     to: 'bucharest',    points: 9  },
  { id: 'eur_ber_mos', from: 'berlin',     to: 'moscow',       points: 11 },
  { id: 'eur_cop_rig', from: 'copenhagen', to: 'riga',         points: 6  },
  { id: 'eur_sto_vie', from: 'stockholm',  to: 'vienna',       points: 10 },
  { id: 'eur_war_sof', from: 'warsaw',     to: 'sofia',        points: 8  },
  { id: 'eur_war_ist', from: 'warsaw',     to: 'istanbul',     points: 11 },
  { id: 'eur_rig_buc', from: 'riga',       to: 'bucharest',    points: 11 },
  { id: 'eur_ven_ist', from: 'venice',     to: 'istanbul',     points: 9  },
  { id: 'eur_rom_sof', from: 'rome',       to: 'sofia',        points: 8  },
  { id: 'eur_rom_ist', from: 'rome',       to: 'istanbul',     points: 9  },
  { id: 'eur_vienna_at', from: 'vienna',   to: 'athens',       points: 7  },
  { id: 'eur_bud_sev', from: 'budapest',   to: 'sevastopol',   points: 8  },
  { id: 'eur_zag_kyi', from: 'zagreb',     to: 'kyiv',         points: 6  },
  { id: 'eur_pra_ist', from: 'prague',     to: 'istanbul',     points: 9  },
  { id: 'eur_ams_war', from: 'amsterdam',  to: 'warsaw',       points: 8  },
  { id: 'eur_bru_pra', from: 'brussels',   to: 'prague',       points: 6  },
  { id: 'eur_mun_pet', from: 'munich',     to: 'stpetersburg', points: 12 },
  { id: 'eur_kyi_ist', from: 'kyiv',       to: 'istanbul',     points: 7  },
  { id: 'eur_smo_ath', from: 'smolensk',   to: 'athens',       points: 12 },
  { id: 'eur_mos_sev', from: 'moscow',     to: 'sevastopol',   points: 8  },
  { id: 'eur_lis_rom', from: 'lisbon',     to: 'rome',         points: 12 },
];

// 16 extra tickets for Grand Europe (56 Regular + 6 Long)
export const EUROPE_EXTRA_16 = [
  { id: 'eue_lon_rom', from: 'london',     to: 'rome',         points: 10 },
  { id: 'eue_edi_ber', from: 'edinburgh',  to: 'berlin',       points: 10 },
  { id: 'eue_par_war', from: 'paris',      to: 'warsaw',       points: 10 },
  { id: 'eue_par_ath', from: 'paris',      to: 'athens',       points: 13 },
  { id: 'eue_mad_rom', from: 'madrid',     to: 'rome',         points: 9  },
  { id: 'eue_bar_vie', from: 'barcelona',  to: 'vienna',       points: 9  },
  { id: 'eue_ams_ven', from: 'amsterdam',  to: 'venice',       points: 6  },
  { id: 'eue_bru_sto', from: 'brussels',   to: 'stockholm',    points: 11 },
  { id: 'eue_fra_buc', from: 'frankfurt',  to: 'bucharest',    points: 10 },
  { id: 'eue_zur_pra', from: 'zurich',     to: 'prague',       points: 4  },
  { id: 'eue_mun_ath', from: 'munich',     to: 'athens',       points: 9  },
  { id: 'eue_cop_mos', from: 'copenhagen', to: 'moscow',       points: 13 },
  { id: 'eue_sto_bud', from: 'stockholm',  to: 'budapest',     points: 11 },
  { id: 'eue_mil_sof', from: 'milan',      to: 'sofia',        points: 8  },
  { id: 'eue_ven_kyi', from: 'venice',     to: 'kyiv',         points: 7  },
  { id: 'eue_rig_ist', from: 'riga',       to: 'istanbul',     points: 14 },
];

export const EUROPE_MAP = {
  id: 'europe',
  name: 'Europe',
  shortName: 'Europe',
  subtitle: 'Connect classic capitals with ferries, tunnels & stations',
  icon: '🌉',
  viewBox: EUROPE_VIEWBOX,
  compassPos: { x: 86, y: 204 },
  legendPos: { x: 38, y: 492 },
  showLength8Legend: true,
  startingTrains: 45,
  stationsEnabled: true,
  maxStations: 3,
  stationUnusedPoints: 4,
  bulletEnabled: false,
  bulletPool: 0,
  landmassPaths: EUROPE_LANDMASS_PATHS,
  cities: EUROPE_CITIES,
  cityById: EUROPE_CITY_BY_ID,
  routes: EUROPE_ROUTES,
  routeById: EUROPE_ROUTE_BY_ID,
  defaultExpansionId: 'classic_europe',
  expansions: [
    {
      id: 'classic_europe',
      name: 'Classic Europe',
      badge: 'Ferries · Tunnels · Stations',
      summary: '1 Long + 3 Regular start (keep ≥2) · Draw 3 (keep ≥1) · +10 Longest · +4/unused Station',
      ticketDeckMode: 'long_plus_regular',
      initialLongDraw: 1,
      initialRegularDraw: 3,
      initialMinKeep: 2,
      drawCount: 3,
      drawMinKeep: 1,
      unkeptInitialToBottom: false,
      bonuses: { longestPath: 10 },
      longTickets: EUROPE_LONG_TICKETS,
      regularTickets: EUROPE_REGULAR_40,
    },
    {
      id: 'europe_expanded',
      name: 'Grand Europe',
      badge: '56 Regular + 6 Long',
      summary: '1 Long + 3 Regular start (keep ≥2) · Draw 3 (keep ≥1) · +10 Longest & +15 Most Tickets',
      ticketDeckMode: 'long_plus_regular',
      initialLongDraw: 1,
      initialRegularDraw: 3,
      initialMinKeep: 2,
      drawCount: 3,
      drawMinKeep: 1,
      unkeptInitialToBottom: false,
      bonuses: { longestPath: 10, mostTickets: 15 },
      longTickets: EUROPE_LONG_TICKETS,
      regularTickets: [...EUROPE_REGULAR_40, ...EUROPE_EXTRA_16],
    },
  ],
};
