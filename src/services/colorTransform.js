/**
 * Color Transform Utilities for Prepress Output Preview
 * Handles press-accurate subtractive CMYK / Spot color to sRGB conversions for web canvas rendering.
 */

// Common Pantone & Spot Color Fallback Database (Hex / CMYK)
const PANTONE_DATABASE = {
  'PANTONE 185 C': { hex: '#E4002B', cmyk: { c: 0.0, m: 0.93, y: 0.79, k: 0.0 } },
  'PANTONE 021 C': { hex: '#FE5000', cmyk: { c: 0.0, m: 0.65, y: 1.0, k: 0.0 } },
  'PANTONE 300 C': { hex: '#005BBB', cmyk: { c: 1.0, m: 0.56, y: 0.0, k: 0.0 } },
  'PANTONE 354 C': { hex: '#00B140', cmyk: { c: 0.82, m: 0.0, y: 1.0, k: 0.0 } },
  'PANTONE 286 C': { hex: '#0033A0', cmyk: { c: 1.0, m: 0.75, y: 0.0, k: 0.0 } },
  'PANTONE REFLEX BLUE C': { hex: '#0A1172', cmyk: { c: 1.0, m: 0.89, y: 0.0, k: 0.0 } },
  'PANTONE RUBINE RED C': { hex: '#CE0058', cmyk: { c: 0.0, m: 1.0, y: 0.15, k: 0.0 } },
  'PANTONE PROCESS YELLOW C': { hex: '#FBE122', cmyk: { c: 0.0, m: 0.0, y: 1.0, k: 0.0 } },
  'PANTONE COOL GRAY 9 C': { hex: '#75787B', cmyk: { c: 0.3, m: 0.22, y: 0.17, k: 0.57 } },
  'PANTONE GOLD 871 C': { hex: '#84754E', cmyk: { c: 0.2, m: 0.25, y: 0.6, k: 0.25 } },
  'PANTONE SILVER 877 C': { hex: '#8A99AD', cmyk: { c: 0.15, m: 0.1, y: 0.08, k: 0.35 } },
  'CUTCONTUR': { hex: '#FF007F', cmyk: { c: 0.0, m: 1.0, y: 0.0, k: 0.0 } },
  'DIE LINE': { hex: '#00FF00', cmyk: { c: 1.0, m: 0.0, y: 1.0, k: 0.0 } },
  'DIELINE': { hex: '#00FF00', cmyk: { c: 1.0, m: 0.0, y: 1.0, k: 0.0 } },
  'GLOSS VARNISH': { hex: '#E0F7FA', cmyk: { c: 0.05, m: 0.0, y: 0.0, k: 0.0 } },
  'FOIL STAMP': { hex: '#FFD700', cmyk: { c: 0.0, m: 0.2, y: 0.8, k: 0.0 } }
};

/**
 * Standard CMYK (0..1) to RGB (0..255) subtractive approximation
 */
export function cmykToRgb(c, m, y, k) {
  c = Math.min(Math.max(c, 0), 1);
  m = Math.min(Math.max(m, 0), 1);
  y = Math.min(Math.max(y, 0), 1);
  k = Math.min(Math.max(k, 0), 1);

  const r = Math.round(255 * (1 - c) * (1 - k));
  const g = Math.round(255 * (1 - m) * (1 - k));
  const b = Math.round(255 * (1 - y) * (1 - k));

  return { r, g, b };
}

export function cmykToHex(c, m, y, k) {
  const { r, g, b } = cmykToRgb(c, m, y, k);
  return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
}

/**
 * Get Press Plate Base Display Color
 */
export function getPlateDisplayColor(plateId, spotName = '') {
  switch (plateId.toUpperCase()) {
    case 'C':
    case 'CYAN':
      return { hex: '#00FFFF', name: 'Cyan', isProcess: true, cmyk: { c: 1, m: 0, y: 0, k: 0 } };
    case 'M':
    case 'MAGENTA':
      return { hex: '#FF00FF', name: 'Magenta', isProcess: true, cmyk: { c: 0, m: 1, y: 0, k: 0 } };
    case 'Y':
    case 'YELLOW':
      return { hex: '#FFFF00', name: 'Yellow', isProcess: true, cmyk: { c: 0, m: 0, y: 1, k: 0 } };
    case 'K':
    case 'BLACK':
    case 'KEY':
      return { hex: '#111111', name: 'Black (Key)', isProcess: true, cmyk: { c: 0, m: 0, y: 0, k: 1 } };
    default: {
      const cleanName = (spotName || plateId).trim().toUpperCase();
      if (PANTONE_DATABASE[cleanName]) {
        return {
          hex: PANTONE_DATABASE[cleanName].hex,
          name: spotName || plateId,
          isProcess: false,
          cmyk: PANTONE_DATABASE[cleanName].cmyk
        };
      }
      
      // Hash-generated consistent color for custom spots
      let hash = 0;
      for (let i = 0; i < cleanName.length; i++) {
        hash = cleanName.charCodeAt(i) + ((hash << 5) - hash);
      }
      const hue = Math.abs(hash) % 360;
      const hex = hslToHex(hue, 75, 50);
      return {
        hex,
        name: spotName || plateId,
        isProcess: false,
        cmyk: { c: 0.2, m: 0.8, y: 0.5, k: 0 }
      };
    }
  }
}

export function hslToHex(h, s, l) {
  l /= 100;
  const a = s * Math.min(l, 1 - l) / 100;
  const f = n => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/**
 * Converts Hex string to RGB object
 */
export function hexToRgb(hex) {
  hex = hex.replace('#', '');
  if (hex.length === 3) {
    hex = hex.split('').map(c => c + c).join('');
  }
  const num = parseInt(hex, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
}
