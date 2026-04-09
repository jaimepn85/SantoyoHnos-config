// assets.js - Definitions of SVGs and Available Colors

// Define standard colors with HEX values
const AVAILABLE_COLORS = [
  { id: 'negro', name: 'Negro', hex: '#1a1a1a' },
  { id: 'vino', name: 'Vino', hex: '#4a0e17' },
  { id: 'azul_marino', name: 'Azul Marino', hex: '#1e2b4d' },
  { id: 'verde_botella', name: 'Verde Botella', hex: '#133524' },
  { id: 'cafe', name: 'Café', hex: '#4e342e' },
  { id: 'blanco', name: 'Blanco', hex: '#f0f0f0' } // Slightly off-white for leather texture illusion
];

const FOIL_COLORS = [
  { id: 'dorado', name: 'Dorado', hex: '#d4af37' },
  { id: 'plata', name: 'Plata', hex: '#e0e0e0' }
];

// Definition of designs and their required color slots
const DESIGNS_CONFIG = {
  'Lisa': {
    slots: [{ id: 'base', name: 'Color de la carpeta' }],
    renderSVG: (colors) => `
      <svg viewBox="0 0 100 130" preserveAspectRatio="none" style="z-index: 1;">
        <rect width="100" height="130" rx="3" fill="${colors.base || '#1a1a1a'}" />
      </svg>
    `
  },
  'Tradicional': {
    slots: [{ id: 'base', name: 'Parte del grabado' }, { id: 'lomo', name: 'Lomo' }],
    renderSVG: (colors) => `
      <svg viewBox="0 0 100 130" preserveAspectRatio="none" style="z-index: 1;">
        <rect width="100" height="130" rx="3" fill="${colors.base || '#1a1a1a'}" />
        <rect x="0" y="0" width="25" height="130" fill="${colors.lomo || '#4a0e17'}" />
      </svg>
    `
  },
  'Recta': {
    slots: [{ id: 'superior', name: 'Parte Superior' }, { id: 'inferior', name: 'Parte Inferior' }],
    renderSVG: (colors) => `
      <svg viewBox="0 0 100 130" preserveAspectRatio="none" style="z-index: 1;">
        <rect width="100" height="130" rx="3" fill="${colors.superior || '#1a1a1a'}" />
        <rect x="0" y="90" width="100" height="40" fill="${colors.inferior || '#4a0e17'}" />
      </svg>
    `
  },
  'Con tira': {
    slots: [{ id: 'base', name: 'Parte del grabado' }, { id: 'lomo', name: 'Lomo' }, { id: 'tira', name: 'Tirita de en medio', source: 'FOIL_COLORS' }],
    renderSVG: (colors) => `
      <svg viewBox="0 0 100 130" preserveAspectRatio="none" style="z-index: 1;">
        <rect width="100" height="130" rx="3" fill="${colors.base || '#1a1a1a'}" />
        <rect x="0" y="0" width="25" height="130" fill="${colors.lomo || '#4a0e17'}" />
        <rect x="25" y="0" width="3" height="130" fill="${colors.tira || '#d4af37'}" />
      </svg>
    `
  }
};

const CORNERS_CONFIG = {
  renderSVG: (count, colorValue) => {
    if (count === "0") return '';
    let fill = colorValue === 'dorado' ? 'url(#grad-gold)' : 'url(#grad-silver)';
    
    // Corner path standard shape
    const cornerPath = "M 0 0 L 15 0 L 0 15 Z";

    // Defs for gradients
    let defs = `
      <defs>
        <linearGradient id="grad-gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color:#f3e5ab;stop-opacity:1" />
          <stop offset="50%" style="stop-color:#d4af37;stop-opacity:1" />
          <stop offset="100%" style="stop-color:#aa7c11;stop-opacity:1" />
        </linearGradient>
        <linearGradient id="grad-silver" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color:#f5f5f5;stop-opacity:1" />
          <stop offset="50%" style="stop-color:#e0e0e0;stop-opacity:1" />
          <stop offset="100%" style="stop-color:#999999;stop-opacity:1" />
        </linearGradient>
      </defs>
    `;

    // Coordinates mapping
    let cornersHTML = '';
    
    if (count === "2") {
      cornersHTML += `
        <!-- Bottom right -->
        <g transform="translate(100, 130) scale(-1, -1)">
          <path d="${cornerPath}" fill="${fill}" />
        </g>
        <!-- Top right -->
        <g transform="translate(100, 0) scale(-1, 1)">
          <path d="${cornerPath}" fill="${fill}" />
        </g>
      `;
    } else if (count === "4") {
      cornersHTML += `
        <!-- Bottom left -->
        <g transform="translate(0, 130) scale(1, -1)">
          <path d="${cornerPath}" fill="${fill}" />
        </g>
        <!-- Bottom right -->
        <g transform="translate(100, 130) scale(-1, -1)">
          <path d="${cornerPath}" fill="${fill}" />
        </g>
        <!-- Top left -->
        <g transform="translate(0, 0) scale(1, 1)">
          <path d="${cornerPath}" fill="${fill}" />
        </g>
        <!-- Top right -->
        <g transform="translate(100, 0) scale(-1, 1)">
          <path d="${cornerPath}" fill="${fill}" />
        </g>
      `;
    }

    return `
      <svg viewBox="0 0 100 130" preserveAspectRatio="none" style="z-index: 2; position: absolute; top:0; left:0; width:100%; height:100%; pointer-events:none;">
        ${defs}
        ${cornersHTML}
      </svg>
    `;
  }
};
