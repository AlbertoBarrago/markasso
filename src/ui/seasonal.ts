/**
 * Festive decoration of the empty board: a hand-drawn hat on the logo and a
 * light snowfall behind the hints. It belongs to the hints, so it goes away
 * with them as soon as something is drawn; it never touches the canvas, the
 * exports or the theme. It turns itself on and off by date, every year.
 * After New Year the Befana takes over: the Italian old lady who brings sweets
 * on the night of 5 January lends her hat and flies by on her broom.
 * Styles live in `styles/seasonal.css`.
 */

const FLAKES = 28;

const SANTA_HAT = `
  <svg class="festive-hat" viewBox="0 0 64 52" aria-hidden="true">
    <path class="festive-hat-cloth" d="M10 40C13 22 23 8 37 7c9-1 15 6 18 17-5-4-9-5-13-4 4 6 7 12 8 20Z"/>
    <path class="festive-hat-fur" d="M8 38c14-3 30-3 45 0 5 1 5 10 0 10-15 2-31 2-45 0-5-1-5-9 0-10Z"/>
    <circle class="festive-hat-fur" cx="56" cy="27" r="5.5"/>
  </svg>`;

const BEFANA_HAT = `
  <svg class="festive-hat" viewBox="0 0 64 52" aria-hidden="true">
    <path class="festive-hat-cloth" d="M15 41C20 29 23 17 27 9c4-7 15-8 22 0-6-1-9 1-9 5 1 10 4 18 9 27Z"/>
    <path class="festive-hat-fur" d="M17 35c10 3 20 3 29 0l3 7H14Z"/>
    <path class="festive-hat-cloth" d="M4 42c8-4 48-4 56 0 3 2 1 5-3 6-14 3-36 3-50 0-4-1-6-4-3-6Z"/>
    <path class="festive-hat-fur" d="m27 19 8-1 1 8-8 1Z"/>
  </svg>`;

/** The Befana on her broom, sack on her back, flying to the right. */
const BEFANA = `
  <svg class="festive-befana" viewBox="0 0 120 80" aria-hidden="true">
    <path class="festive-befana-sack" d="M44 50C26 52 16 40 21 28c3-7 9-9 14-9l-2-6 8 4 5-4v8c9 5 11 20 6 29Z"/>
    <path class="festive-befana-line" d="M24 58 114 46"/>
    <path class="festive-befana-sack" d="M30 53 5 52c-4 6-3 13 1 18l26-9Z"/>
    <path class="festive-befana-line" d="m7 58 20-1M8 64l20-5M64 52l12 13 8-2"/>
    <path class="festive-befana-cloak" d="M40 57c3-15 9-27 24-29 9 2 14 11 15 24Z"/>
    <path class="festive-befana-line" d="m66 36 11 8 12 4"/>
    <path class="festive-befana-face" d="M64 17c-2 8 2 14 9 14 4 0 7-2 8-5l8-1-7-5-1-6Z"/>
    <path class="festive-befana-cloak" d="M62 17C58 11 54 7 46 5c9-4 22-2 32 7Z"/>
    <path class="festive-befana-line" d="m57 20 29-10"/>
  </svg>`;

/** From 8 December to 10 January, both included, in the visitor's local time. */
export function isFestiveSeason(date: Date): boolean {
  const month = date.getMonth();
  const day = date.getDate();
  return (month === 11 && day >= 8) || (month === 0 && day <= 10);
}

/** The Befana's part of the season: from 2 to 10 January, both included. */
export function isBefanaSeason(date: Date): boolean {
  const day = date.getDate();
  return date.getMonth() === 0 && day >= 2 && day <= 10;
}

/**
 * Snowflakes scattered over the layer. Each starts partway through its fall
 * (negative delay), so the snow is already spread out on the first frame and
 * stays so when reduced motion pauses it.
 */
function createSnow(): HTMLElement {
  const snow = document.createElement('div');
  snow.className = 'festive-snow';
  snow.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < FLAKES; i++) {
    const flake = document.createElement('span');
    const size = 3 + Math.random() * 4;
    const fall = 14 + Math.random() * 12;
    // Even columns with some jitter: pure random leaves clumps and gaps.
    flake.style.left = `${((i + Math.random()) / FLAKES) * 100}%`;
    flake.style.width = `${size}px`;
    flake.style.height = `${size}px`;
    flake.style.animationDuration = `${fall}s`;
    flake.style.animationDelay = `${-Math.random() * fall}s`;
    snow.appendChild(flake);
  }
  return snow;
}

/** Adds the decoration to the hints layer, only while in season. */
export function decorateForSeason(
  layer: HTMLElement,
  brand: HTMLElement,
  now = new Date(),
): void {
  if (!isFestiveSeason(now)) return;
  const befana = isBefanaSeason(now);
  if (befana) layer.insertAdjacentHTML('afterbegin', BEFANA);
  layer.prepend(createSnow());
  brand.insertAdjacentHTML('beforeend', befana ? BEFANA_HAT : SANTA_HAT);
}
