/**
 * Farm Manager — Minimalist Vector SVG Icons
 * Replaces playful emojis with clean, high-precision SVG icons (Balance UI style).
 */

const createSvg = (paths, size = 20, color = 'currentColor', strokeWidth = 2) => `
  <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" class="svg-icon">
    ${paths}
  </svg>
`.trim();

export const Icons = {
  // Navigation & Core
  home: (s = 18, c = 'currentColor') =>
    createSvg('<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>', s, c),
  
  harvest: (s = 18, c = 'currentColor') =>
    createSvg('<path d="M2 20h20"/><path d="m5 20 2-8h10l2 8"/><path d="M12 12V4"/><path d="M9 7l3-3 3 3"/>', s, c),

  schedule: (s = 18, c = 'currentColor') =>
    createSvg('<rect width="18" height="18" x="3" y="4" rx="3"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/><path d="M8 14h.01"/><path d="M12 14h.01"/><path d="M16 14h.01"/><path d="M8 18h.01"/><path d="M12 18h.01"/>', s, c),

  tasks: (s = 18, c = 'currentColor') =>
    createSvg('<rect width="18" height="18" x="3" y="3" rx="3"/><path d="m9 12 2 2 4-4"/>', s, c),

  analytics: (s = 18, c = 'currentColor') =>
    createSvg('<line x1="18" x2="18" y1="20" y2="10"/><line x1="12" x2="12" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="14"/><line x1="2" x2="22" y1="20" y2="20"/>', s, c),

  settings: (s = 18, c = 'currentColor') =>
    createSvg('<line x1="4" x2="20" y1="21" y2="21"/><line x1="4" x2="20" y1="14" y2="14"/><line x1="4" x2="20" y1="7" y2="7"/><circle cx="14" cy="7" r="2"/><circle cx="8" cy="14" r="2"/><circle cx="16" cy="21" r="2"/>', s, c),

  plus: (s = 20, c = 'currentColor') =>
    createSvg('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>', s, c, 2.5),

  sprout: (s = 22, c = 'currentColor') =>
    createSvg('<path d="M7 20h10"/><path d="M12 20v-8"/><path d="M12 12c-2.5-3-6-3-8 0 0-4.5 4.5-8 8-8s8 3.5 8 8c-2-3-5.5-3-8 0z"/>', s, c),

  moon: (s = 18, c = 'currentColor') =>
    createSvg('<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>', s, c),

  sun: (s = 18, c = 'currentColor') =>
    createSvg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>', s, c),

  sparkle: (s = 16, c = 'currentColor') =>
    createSvg('<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>', s, c),

  close: (s = 18, c = 'currentColor') =>
    createSvg('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>', s, c),

  trash: (s = 16, c = 'currentColor') =>
    createSvg('<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>', s, c),

  arrowUpRight: (s = 14, c = 'currentColor') =>
    createSvg('<line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/>', s, c),

  chevronLeft: (s = 16, c = 'currentColor') =>
    createSvg('<polyline points="15 18 9 12 15 6"/>', s, c),

  chevronRight: (s = 16, c = 'currentColor') =>
    createSvg('<polyline points="9 18 15 12 9 6"/>', s, c),

  check: (s = 16, c = 'currentColor') =>
    createSvg('<polyline points="20 6 9 17 4 12"/>', s, c),

  // Crop Vector Glyphs
  cropPalak: (s = 20, c = 'currentColor') =>
    createSvg('<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>', s, c),

  cropTomato: (s = 20, c = 'currentColor') =>
    createSvg('<circle cx="12" cy="13" r="8"/><path d="M12 5V2"/><path d="M9 5c1-1.5 2-2 3-2s2 .5 3 2"/>', s, c),

  cropRadish: (s = 20, c = 'currentColor') =>
    createSvg('<path d="M12 21C8 14 7 10 7 8a5 5 0 0 1 10 0c0 2-1 6-5 13z"/><path d="M12 3v-2M9 4 7 2M15 4l2-2"/>', s, c),

  cropGourd: (s = 20, c = 'currentColor') =>
    createSvg('<path d="M9 2a3 3 0 0 1 3 3v2a3 3 0 0 1-3 3 5 5 0 0 0-5 5c0 3.5 3 6 7 6s7-2.5 7-6a5 5 0 0 0-5-5 3 3 0 0 1-3-3V5a3 3 0 0 1 3-3"/><path d="M12 2v-1"/>', s, c),

  cropDefault: (s = 20, c = 'currentColor') =>
    createSvg('<path d="M7 20h10"/><path d="M12 20v-8"/><path d="M12 12c-2-2-5-2-7 0 0-4 4-7 7-7s7 3 7 7c-2-2-5-2-7 0z"/>', s, c),

  // Expense & Farm Operation Glyphs
  sale: (s = 20, c = 'currentColor') =>
    createSvg('<line x1="6" y1="4" x2="18" y2="4"/><line x1="6" y1="9" x2="18" y2="9"/><path d="M6 14h6a4 4 0 0 0 0-8"/><path d="m11 14 6 7"/>', s, c),

  seed: (s = 20, c = 'currentColor') =>
    createSvg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>', s, c),

  manure: (s = 20, c = 'currentColor') =>
    createSvg('<path d="M12 22a8 8 0 0 0 8-8c0-5-8-12-8-12s-8 7-8 12a8 8 0 0 0 8 8z"/><path d="M12 11v6"/>', s, c),

  labour: (s = 20, c = 'currentColor') =>
    createSvg('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>', s, c),

  water: (s = 20, c = 'currentColor') =>
    createSvg('<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>', s, c),

  pesticide: (s = 20, c = 'currentColor') =>
    createSvg('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>', s, c),

  transport: (s = 20, c = 'currentColor') =>
    createSvg('<rect width="14" height="12" x="1" y="4" rx="2"/><polygon points="15 8 19 8 22 11 22 16 15 16"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>', s, c),

  equipment: (s = 20, c = 'currentColor') =>
    createSvg('<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>', s, c),

  box: (s = 20, c = 'currentColor') =>
    createSvg('<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>', s, c)
};

export const CROP_ICON_MAP = {
  Palak: Icons.cropPalak,
  Tomato: Icons.cropTomato,
  Radish: Icons.cropRadish,
  'Snake gourd': Icons.cropGourd
};

export const EXP_ICON_MAP = {
  Seed: Icons.seed,
  Manure: Icons.manure,
  Labour: Icons.labour,
  Water: Icons.water,
  Pesticide: Icons.pesticide,
  Transport: Icons.transport,
  Equipment: Icons.equipment,
  Other: Icons.box
};
