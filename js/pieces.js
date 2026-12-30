/** Original Staunton-style chess piece drawings for Little Queens. */

const STYLE = {
  w: { fill: "#fff8ee", stroke: "#6b3a2a", accent: "#e0b14a" },
  b: { fill: "#5b3a55", stroke: "#2a1828", accent: "#f0c36a" },
};

function svg(inner, color) {
  const s = STYLE[color];
  return `<svg class="piece-svg" viewBox="0 0 45 45" aria-hidden="true">${inner
    .replaceAll("FILL", s.fill)
    .replaceAll("STROKE", s.stroke)
    .replaceAll("ACCENT", s.accent)}</svg>`;
}

const DRAWINGS = {
  p: `
    <circle cx="22.5" cy="12.5" r="5.2" fill="FILL" stroke="STROKE" stroke-width="1.6"/>
    <path d="M16 20.5c0-2.2 2.9-3.6 6.5-3.6s6.5 1.4 6.5 3.6c0 1.6-1.4 2.6-3.2 3.2 3.4 1.4 5.7 3.8 5.7 6.6H13.5c0-2.8 2.3-5.2 5.7-6.6-1.8-.6-3.2-1.6-3.2-3.2z" fill="FILL" stroke="STROKE" stroke-width="1.6" stroke-linejoin="round"/>
    <rect x="12.5" y="30.2" width="20" height="3.2" rx="1.2" fill="FILL" stroke="STROKE" stroke-width="1.5"/>
    <path d="M11 38.5h23c0-2.6-2.4-4.2-5.2-4.2H16.2c-2.8 0-5.2 1.6-5.2 4.2z" fill="FILL" stroke="STROKE" stroke-width="1.6"/>
  `,
  r: `
    <path d="M12 10.5h4.2v3.2h3.2V10.5h6.2v3.2h3.2V10.5H33v8.2H12z" fill="FILL" stroke="STROKE" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M14.2 18.7h16.6v12.6H14.2z" fill="FILL" stroke="STROKE" stroke-width="1.6"/>
    <rect x="12.2" y="31.2" width="20.6" height="3.2" rx="1" fill="FILL" stroke="STROKE" stroke-width="1.5"/>
    <path d="M11 38.6h23c0-2.5-2.3-4.1-5-4.1H16c-2.7 0-5 1.6-5 4.1z" fill="FILL" stroke="STROKE" stroke-width="1.6"/>
    <path d="M17 22.5h11" stroke="ACCENT" stroke-width="1.4" stroke-linecap="round"/>
  `,
  n: `
    <path d="M14 36.8c1.2-6.4 2.2-9.4 2.2-12.2 0-2.2-.8-3.6-.8-5.4 0-3.8 3.2-7.8 8.4-9.6 1.2-2.4 3.4-4.2 6.4-4.6.4 2.2-.2 3.8-1.4 5.2 3.6.4 6.4 2.8 7.4 6.2-2.2-.4-3.8.2-5 1.6 1.8 2.6 2.2 5.4 1.4 8.2H14z" fill="FILL" stroke="STROKE" stroke-width="1.6" stroke-linejoin="round"/>
    <circle cx="28.6" cy="16.4" r="1.15" fill="STROKE"/>
    <path d="M12.2 38.6h22.4c0-2.2-2-3.6-4.6-3.6H16.8c-2.6 0-4.6 1.4-4.6 3.6z" fill="FILL" stroke="STROKE" stroke-width="1.6"/>
    <path d="M24.2 12.2c.8-1.6 2.2-2.6 3.8-2.8" stroke="ACCENT" stroke-width="1.3" fill="none" stroke-linecap="round"/>
  `,
  b: `
    <circle cx="22.5" cy="8.6" r="2.1" fill="FILL" stroke="STROKE" stroke-width="1.4"/>
    <path d="M22.5 11.2c-5.4 3.4-8.2 8.2-8.2 12.4 0 3.2 2.2 5.4 4.4 6.6H26.3c2.2-1.2 4.4-3.4 4.4-6.6 0-4.2-2.8-9-8.2-12.4z" fill="FILL" stroke="STROKE" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M22.5 14.2v10.6" stroke="STROKE" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M19.4 18.6h6.2" stroke="STROKE" stroke-width="1.4" stroke-linecap="round"/>
    <rect x="14.2" y="30.4" width="16.6" height="3.1" rx="1" fill="FILL" stroke="STROKE" stroke-width="1.5"/>
    <path d="M11.2 38.6h22.6c0-2.5-2.3-4.1-5-4.1H16.2c-2.7 0-5 1.6-5 4.1z" fill="FILL" stroke="STROKE" stroke-width="1.6"/>
  `,
  q: `
    <circle cx="9.6" cy="12.2" r="1.7" fill="ACCENT" stroke="STROKE" stroke-width="1.1"/>
    <circle cx="16.2" cy="8.8" r="1.7" fill="ACCENT" stroke="STROKE" stroke-width="1.1"/>
    <circle cx="22.5" cy="7.6" r="1.8" fill="ACCENT" stroke="STROKE" stroke-width="1.1"/>
    <circle cx="28.8" cy="8.8" r="1.7" fill="ACCENT" stroke="STROKE" stroke-width="1.1"/>
    <circle cx="35.4" cy="12.2" r="1.7" fill="ACCENT" stroke="STROKE" stroke-width="1.1"/>
    <path d="M10.2 13.6 14 24.8h17L34.8 13.6 29.6 20 22.5 12.8 15.4 20z" fill="FILL" stroke="STROKE" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M14.4 24.8h16.2l1.4 5.6H13z" fill="FILL" stroke="STROKE" stroke-width="1.6" stroke-linejoin="round"/>
    <rect x="12.6" y="30.4" width="19.8" height="3.1" rx="1" fill="FILL" stroke="STROKE" stroke-width="1.5"/>
    <path d="M11 38.6h23c0-2.5-2.3-4.1-5-4.1H16c-2.7 0-5 1.6-5 4.1z" fill="FILL" stroke="STROKE" stroke-width="1.6"/>
  `,
  k: `
    <path d="M22.5 6.2v6.2M19.6 9.2h5.8" stroke="STROKE" stroke-width="1.7" stroke-linecap="round"/>
    <path d="M14.2 16.4c0-3.2 3.6-5.4 8.3-5.4s8.3 2.2 8.3 5.4c0 2.2-1.6 3.8-3.8 4.8 3.2 1.2 5.4 3.4 5.4 6.2H12.6c0-2.8 2.2-5 5.4-6.2-2.2-1-3.8-2.6-3.8-4.8z" fill="FILL" stroke="STROKE" stroke-width="1.6" stroke-linejoin="round"/>
    <rect x="12.8" y="30.4" width="19.4" height="3.1" rx="1" fill="FILL" stroke="STROKE" stroke-width="1.5"/>
    <path d="M11 38.6h23c0-2.5-2.3-4.1-5-4.1H16c-2.7 0-5 1.6-5 4.1z" fill="FILL" stroke="STROKE" stroke-width="1.6"/>
    <circle cx="22.5" cy="18.6" r="1.3" fill="ACCENT"/>
  `,
};

export function pieceSvg(type, color) {
  return svg(DRAWINGS[type], color);
}

export const PIECE_NAMES = {
  p: "pawn",
  r: "rook",
  n: "knight",
  b: "bishop",
  q: "queen",
  k: "king",
};
