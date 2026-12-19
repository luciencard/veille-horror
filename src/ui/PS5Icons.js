/**
 * 100% Authentic PlayStation 5 DualSense Monochrome Crystal SVG Button Glyphs.
 * Uses the genuine PS5 DualSense aesthetic: frosted/smoked crystal button caps
 * with pure crisp monochrome white/silver symbols (NO PS4 colored shapes!).
 */

const ICONS = {
  cross: `
    <svg class="ps5-icon" viewBox="0 0 32 32" fill="none" aria-label="PS5 Croix">
      <circle cx="16" cy="16" r="14" fill="#17181c" fill-opacity="0.92" stroke="#f0ede8" stroke-opacity="0.82" stroke-width="1.45"/>
      <circle cx="16" cy="16" r="11.6" stroke="#ffffff" stroke-opacity="0.16" stroke-width="0.9"/>
      <path d="M10.7 10.7L21.3 21.3M21.3 10.7L10.7 21.3" stroke="#f7f5f0" stroke-width="2.4" stroke-linecap="round"/>
    </svg>`,

  circle: `
    <svg class="ps5-icon" viewBox="0 0 32 32" fill="none" aria-label="PS5 Rond">
      <circle cx="16" cy="16" r="14" fill="#17181c" fill-opacity="0.92" stroke="#f0ede8" stroke-opacity="0.82" stroke-width="1.45"/>
      <circle cx="16" cy="16" r="11.6" stroke="#ffffff" stroke-opacity="0.16" stroke-width="0.9"/>
      <circle cx="16" cy="16" r="6.3" stroke="#f7f5f0" stroke-width="2.35"/>
    </svg>`,

  square: `
    <svg class="ps5-icon" viewBox="0 0 32 32" fill="none" aria-label="PS5 Carré">
      <circle cx="16" cy="16" r="14" fill="#17181c" fill-opacity="0.92" stroke="#f0ede8" stroke-opacity="0.82" stroke-width="1.45"/>
      <circle cx="16" cy="16" r="11.6" stroke="#ffffff" stroke-opacity="0.16" stroke-width="0.9"/>
      <rect x="10.2" y="10.2" width="11.6" height="11.6" rx="1.1" stroke="#f7f5f0" stroke-width="2.3"/>
    </svg>`,

  triangle: `
    <svg class="ps5-icon" viewBox="0 0 32 32" fill="none" aria-label="PS5 Triangle">
      <circle cx="16" cy="16" r="14" fill="#17181c" fill-opacity="0.92" stroke="#f0ede8" stroke-opacity="0.82" stroke-width="1.45"/>
      <circle cx="16" cy="16" r="11.6" stroke="#ffffff" stroke-opacity="0.16" stroke-width="0.9"/>
      <path d="M16 9.5L22.6 20.6H9.4L16 9.5Z" stroke="#f7f5f0" stroke-width="2.25" stroke-linejoin="round"/>
    </svg>`,

  l1: `
    <svg class="ps5-icon wide" viewBox="0 0 44 26" fill="none" aria-label="PS5 L1">
      <path d="M4 17.5C4 9.2 10 4.5 19.5 4.5H36C38.5 4.5 40.5 6.5 40.5 9V17.5C40.5 19.7 38.7 21.5 36.5 21.5H7.5C5.6 21.5 4 19.8 4 17.5Z" fill="#17181c" fill-opacity="0.94" stroke="#f0ede8" stroke-opacity="0.82" stroke-width="1.45"/>
      <text x="22.5" y="17.2" text-anchor="middle" fill="#f7f5f0" font-family="Barlow Condensed, sans-serif" font-size="12.5" font-weight="600" letter-spacing="0.6">L1</text>
    </svg>`,

  r1: `
    <svg class="ps5-icon wide" viewBox="0 0 44 26" fill="none" aria-label="PS5 R1">
      <path d="M40 17.5C40 9.2 34 4.5 24.5 4.5H8C5.5 4.5 3.5 6.5 3.5 9V17.5C3.5 19.7 5.3 21.5 7.5 21.5H36.5C38.4 21.5 40 19.8 40 17.5Z" fill="#17181c" fill-opacity="0.94" stroke="#f0ede8" stroke-opacity="0.82" stroke-width="1.45"/>
      <text x="21.5" y="17.2" text-anchor="middle" fill="#f7f5f0" font-family="Barlow Condensed, sans-serif" font-size="12.5" font-weight="600" letter-spacing="0.6">R1</text>
    </svg>`,

  l2: `
    <svg class="ps5-icon wide" viewBox="0 0 42 28" fill="none" aria-label="PS5 L2">
      <path d="M8.5 5.2C8.8 3.6 10.2 2.5 11.8 2.5H30.2C31.8 2.5 33.2 3.6 33.5 5.2L36.8 20.6C37.3 23 35.5 25.3 33 25.3H9C6.5 25.3 4.7 23 5.2 20.6L8.5 5.2Z" fill="#17181c" fill-opacity="0.94" stroke="#f0ede8" stroke-opacity="0.86" stroke-width="1.45"/>
      <path d="M10.5 6.2H31.5" stroke="#ffffff" stroke-opacity="0.22" stroke-width="1"/>
      <text x="21" y="18.5" text-anchor="middle" fill="#f7f5f0" font-family="Barlow Condensed, sans-serif" font-size="12.8" font-weight="600" letter-spacing="0.6">L2</text>
    </svg>`,

  r2: `
    <svg class="ps5-icon wide" viewBox="0 0 42 28" fill="none" aria-label="PS5 R2">
      <path d="M8.5 5.2C8.8 3.6 10.2 2.5 11.8 2.5H30.2C31.8 2.5 33.2 3.6 33.5 5.2L36.8 20.6C37.3 23 35.5 25.3 33 25.3H9C6.5 25.3 4.7 23 5.2 20.6L8.5 5.2Z" fill="#17181c" fill-opacity="0.94" stroke="#f0ede8" stroke-opacity="0.86" stroke-width="1.45"/>
      <path d="M10.5 6.2H31.5" stroke="#ffffff" stroke-opacity="0.22" stroke-width="1"/>
      <text x="21" y="18.5" text-anchor="middle" fill="#f7f5f0" font-family="Barlow Condensed, sans-serif" font-size="12.8" font-weight="600" letter-spacing="0.6">R2</text>
    </svg>`,

  lstick: `
    <svg class="ps5-icon" viewBox="0 0 32 32" fill="none" aria-label="PS5 Stick Gauche">
      <circle cx="16" cy="16" r="13.8" fill="#17181c" fill-opacity="0.94" stroke="#f0ede8" stroke-opacity="0.82" stroke-width="1.4"/>
      <circle cx="16" cy="16" r="9.6" stroke="#f0ede8" stroke-opacity="0.45" stroke-width="1.15"/>
      <path d="M16 3.5V5.2M16 26.8V28.5M3.5 16H5.2M26.8 16H28.5" stroke="#ffffff" stroke-opacity="0.38" stroke-width="1.1" stroke-linecap="round"/>
      <text x="16" y="20.2" text-anchor="middle" fill="#f7f5f0" font-family="Barlow Condensed, sans-serif" font-size="13" font-weight="600">L</text>
    </svg>`,

  rstick: `
    <svg class="ps5-icon" viewBox="0 0 32 32" fill="none" aria-label="PS5 Stick Droit">
      <circle cx="16" cy="16" r="13.8" fill="#17181c" fill-opacity="0.94" stroke="#f0ede8" stroke-opacity="0.82" stroke-width="1.4"/>
      <circle cx="16" cy="16" r="9.6" stroke="#f0ede8" stroke-opacity="0.45" stroke-width="1.15"/>
      <path d="M16 3.5V5.2M16 26.8V28.5M3.5 16H5.2M26.8 16H28.5" stroke="#ffffff" stroke-opacity="0.38" stroke-width="1.1" stroke-linecap="round"/>
      <text x="16" y="20.2" text-anchor="middle" fill="#f7f5f0" font-family="Barlow Condensed, sans-serif" font-size="13" font-weight="600">R</text>
    </svg>`,

  l3: `
    <svg class="ps5-icon" viewBox="0 0 32 32" fill="none" aria-label="PS5 L3">
      <circle cx="16" cy="16" r="13.8" fill="#17181c" fill-opacity="0.94" stroke="#f0ede8" stroke-opacity="0.84" stroke-width="1.45"/>
      <circle cx="16" cy="16" r="9.8" stroke="#f7f5f0" stroke-opacity="0.52" stroke-width="1.1" stroke-dasharray="2.2 2"/>
      <text x="16" y="20" text-anchor="middle" fill="#f7f5f0" font-family="Barlow Condensed, sans-serif" font-size="12" font-weight="600">L3</text>
    </svg>`,

  dpad: `
    <svg class="ps5-icon" viewBox="0 0 32 32" fill="none" aria-label="PS5 Touches directionnelles">
      <path d="M12.6 4.2H19.4V10.6L16 13.8L12.6 10.6V4.2Z" fill="#1a1b20" stroke="#f0ede8" stroke-opacity="0.85" stroke-width="1.35" stroke-linejoin="round"/>
      <path d="M12.6 27.8H19.4V21.4L16 18.2L12.6 21.4V27.8Z" fill="#1a1b20" stroke="#f0ede8" stroke-opacity="0.85" stroke-width="1.35" stroke-linejoin="round"/>
      <path d="M4.2 12.6V19.4H10.6L13.8 16L10.6 12.6H4.2Z" fill="#1a1b20" stroke="#f0ede8" stroke-opacity="0.85" stroke-width="1.35" stroke-linejoin="round"/>
      <path d="M27.8 12.6V19.4H21.4L18.2 16L21.4 12.6H27.8Z" fill="#1a1b20" stroke="#f0ede8" stroke-opacity="0.85" stroke-width="1.35" stroke-linejoin="round"/>
    </svg>`,

  dpad_up: `
    <svg class="ps5-icon" viewBox="0 0 32 32" fill="none" aria-label="PS5 Haut">
      <path d="M12.6 4.2H19.4V10.6L16 13.8L12.6 10.6V4.2Z" fill="#f5f2ec" stroke="#ffffff" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M12.6 27.8H19.4V21.4L16 18.2L12.6 21.4V27.8Z" fill="#1a1b20" stroke="#f0ede8" stroke-opacity="0.38" stroke-width="1.2"/>
      <path d="M4.2 12.6V19.4H10.6L13.8 16L10.6 12.6H4.2Z" fill="#1a1b20" stroke="#f0ede8" stroke-opacity="0.38" stroke-width="1.2"/>
      <path d="M27.8 12.6V19.4H21.4L18.2 16L21.4 12.6H27.8Z" fill="#1a1b20" stroke="#f0ede8" stroke-opacity="0.38" stroke-width="1.2"/>
    </svg>`,

  dpad_down: `
    <svg class="ps5-icon" viewBox="0 0 32 32" fill="none" aria-label="PS5 Bas">
      <path d="M12.6 4.2H19.4V10.6L16 13.8L12.6 10.6V4.2Z" fill="#1a1b20" stroke="#f0ede8" stroke-opacity="0.38" stroke-width="1.2"/>
      <path d="M12.6 27.8H19.4V21.4L16 18.2L12.6 21.4V27.8Z" fill="#f5f2ec" stroke="#ffffff" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M4.2 12.6V19.4H10.6L13.8 16L10.6 12.6H4.2Z" fill="#1a1b20" stroke="#f0ede8" stroke-opacity="0.38" stroke-width="1.2"/>
      <path d="M27.8 12.6V19.4H21.4L18.2 16L21.4 12.6H27.8Z" fill="#1a1b20" stroke="#f0ede8" stroke-opacity="0.38" stroke-width="1.2"/>
    </svg>`,

  options: `
    <svg class="ps5-icon" viewBox="0 0 32 32" fill="none" aria-label="PS5 Options">
      <line x1="11.5" y1="6" x2="20.5" y2="6" stroke="#f7f5f0" stroke-width="1.5" stroke-linecap="round"/>
      <line x1="11.5" y1="9.2" x2="20.5" y2="9.2" stroke="#f7f5f0" stroke-width="1.5" stroke-linecap="round"/>
      <line x1="11.5" y1="12.4" x2="20.5" y2="12.4" stroke="#f7f5f0" stroke-width="1.5" stroke-linecap="round"/>
      <rect x="12.2" y="15.8" width="7.6" height="12.6" rx="3.8" fill="#17181c" fill-opacity="0.95" stroke="#f0ede8" stroke-opacity="0.88" stroke-width="1.45"/>
    </svg>`,

  touchpad: `
    <svg class="ps5-icon wide" viewBox="0 0 44 26" fill="none" aria-label="PS5 Pavé tactile">
      <path d="M4 5.5C4 4 5.2 2.8 6.7 2.8H37.3C38.8 2.8 40 4 40 5.5L37.6 20.4C37.4 22 36 23.2 34.4 23.2H9.6C8 23.2 6.6 22 6.4 20.4L4 5.5Z" fill="#17181c" fill-opacity="0.94" stroke="#f0ede8" stroke-opacity="0.86" stroke-width="1.45"/>
      <line x1="10" y1="5.8" x2="34" y2="5.8" stroke="#ffffff" stroke-opacity="0.45" stroke-width="1.2" stroke-linecap="round"/>
    </svg>`,
};

export function ps5Icon(name, extraClass = '') {
  const svg = ICONS[name] || ICONS.cross;
  if (!extraClass) return svg;
  return svg.replace('class="ps5-icon', `class="ps5-icon ${extraClass}`);
}

export function hydratePS5Icons(root = document) {
  root.querySelectorAll('[data-ps5]').forEach((el) => {
    const key = el.getAttribute('data-ps5');
    if (key && ICONS[key]) {
      el.innerHTML = ICONS[key];
    }
  });
}
