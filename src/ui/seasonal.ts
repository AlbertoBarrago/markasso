/**
 * Festive decoration of the empty board: a hand-drawn hat on the logo and a
 * light snowfall behind the hints. It belongs to the hints, so it goes away
 * with them as soon as something is drawn; it never touches the canvas, the
 * exports or the theme. It turns itself on and off by date, every year.
 * Styles live in `styles/seasonal.css`.
 */

const FLAKES = 28;

const HAT = `
  <svg class="festive-hat" viewBox="0 0 64 52" aria-hidden="true">
    <path class="festive-hat-cloth" d="M10 40C13 22 23 8 37 7c9-1 15 6 18 17-5-4-9-5-13-4 4 6 7 12 8 20Z"/>
    <path class="festive-hat-fur" d="M8 38c14-3 30-3 45 0 5 1 5 10 0 10-15 2-31 2-45 0-5-1-5-9 0-10Z"/>
    <circle class="festive-hat-fur" cx="56" cy="27" r="5.5"/>
  </svg>`;

/** From 8 December to 10 January, both included, in the visitor's local time. */
export function isFestiveSeason(date: Date): boolean {
  const month = date.getMonth();
  const day = date.getDate();
  return (month === 11 && day >= 8) || (month === 0 && day <= 10);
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
  layer.prepend(createSnow());
  brand.insertAdjacentHTML('beforeend', HAT);
}
