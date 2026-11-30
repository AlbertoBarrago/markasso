/**
 * The README "drawing by hand" demo: a title, three colored shapes, elbow
 * arrows bound to them that reroute when a shape moves, and the theme switch
 * from the menu. Real mouse and keyboard input recorded by Playwright; its
 * video has no pointer, so a drawn cursor follows the mouse. Run through
 * scripts/record-demos.mjs.
 *
 * Coordinates assume the 1280x800 viewport with the style panel on the left.
 */
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from '@playwright/test';

const W = 1280;
const H = 800;

/**
 * Records the demo and returns the path of the raw WebM.
 *
 * @param {{ base: string, outDir: string, log?: (line: string) => void }} options
 */
export async function recordHandDemo({ base, outDir, log = console.log }) {
  // Signals are handled by record-demos.mjs, which cleans up after the
  // recorder unwinds; Playwright's own handler would exit the process first.
  const browser = await chromium.launch({
    handleSIGINT: false,
    handleSIGTERM: false,
  });
  const context = await browser.newContext({
    viewport: { width: W, height: H },
    colorScheme: 'dark',
    locale: 'en-US',
    recordVideo: { dir: outDir, size: { width: W, height: H } },
  });
  await context.addInitScript(() => {
    localStorage.setItem('markasso-mac-banner-dismissed', '1');
    addEventListener('DOMContentLoaded', () => {
      const cursor = document.createElement('div');
      cursor.style.cssText =
        'position:fixed;left:0;top:0;width:22px;height:22px;z-index:2147483647;pointer-events:none;transform:translate(-100px,-100px)';
      cursor.innerHTML =
        '<svg width="22" height="22" viewBox="0 0 24 24"><path d="M4 2l15 11-6.5 1 3.8 7.2-2.6 1.3-3.8-7.3L4 20z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>';
      document.body.appendChild(cursor);
      addEventListener(
        'mousemove',
        (e) => {
          cursor.style.transform = `translate(${e.clientX - 3}px,${e.clientY - 2}px)`;
        },
        true,
      );
    });
  });
  const page = await context.newPage();
  let mx = W / 2;
  let my = H / 2;

  /** Moves in steps, so the pointer glides instead of jumping. */
  const moveTo = async (x, y) => {
    const distance = Math.hypot(x - mx, y - my);
    await page.mouse.move(x, y, {
      steps: Math.max(6, Math.round(distance / 14)),
    });
    mx = x;
    my = y;
  };
  const click = async (x, y, clickCount = 1) => {
    await moveTo(x, y);
    await page.mouse.click(x, y, { clickCount });
    await sleep(150);
  };
  const drag = async (x1, y1, x2, y2) => {
    await moveTo(x1, y1);
    await page.mouse.down();
    await sleep(60);
    await moveTo(x2, y2);
    await sleep(60);
    await page.mouse.up();
    await sleep(250);
  };
  /** Clicks the first visible match: the panels keep hidden copies around. */
  const clickEl = async (selector) => {
    const box = await page
      .locator(selector)
      .filter({ visible: true })
      .first()
      .boundingBox();
    if (!box) throw new Error(`not visible: ${selector}`);
    await click(box.x + box.width / 2, box.y + box.height / 2);
  };
  const type = (value) => page.keyboard.type(value, { delay: 42 });

  const text = async (x, y, size, value) => {
    await page.keyboard.press('7');
    await sleep(250);
    await click(x, y);
    await type(value);
    await page.keyboard.press('Escape');
    await sleep(300);
    const sizeField = page
      .locator('.cp-font-size-input')
      .filter({ visible: true });
    if (!(await sizeField.count())) {
      await page.keyboard.press('1');
      await click(x + 30, y + 8);
    }
    await clickEl('.cp-font-size-input');
    await page.keyboard.press('ControlOrMeta+a');
    await type(size);
    await page.keyboard.press('Enter');
    await sleep(300);
    await page.keyboard.press('Escape');
    await sleep(300);
  };
  const shape = async (tool, x1, y1, x2, y2, color, label) => {
    await page.keyboard.press(tool);
    await sleep(250);
    await drag(x1, y1, x2, y2);
    await clickEl(`.cp-color-swatch[data-color="${color}"]`);
    await sleep(200);
    await click((x1 + x2) / 2, (y1 + y2) / 2, 2);
    await type(label);
    await page.keyboard.press('Escape');
    await sleep(350);
  };
  // An empty spot to click: clear of shapes, panels and the minimap.
  const blank = () => click(1050, 230);

  try {
    await page.goto(`${base}/`);
    await page.waitForSelector('#main');
    await page.evaluate(() => document.querySelector('.wl-cta')?.click());
    await page.mouse.move(mx, my);
    await sleep(900);

    await text(330, 120, '44', 'Ideas, connected.');
    await text(332, 196, '22', 'Sketch it. Shape it. Share it.');

    await shape('r', 330, 330, 490, 410, '#4d96ff', 'Sketch');
    await shape('r', 580, 480, 740, 560, '#c77dff', 'Connect');
    await shape('4', 830, 330, 1000, 410, '#6bcb77', 'Share');

    // Elbow arrows, bound to the shapes.
    await page.keyboard.press('5');
    await sleep(300);
    await clickEl('.cp-routing-btn[data-value="elbow"]');
    await sleep(200);
    await drag(492, 370, 578, 520);
    await page.keyboard.press('5');
    await sleep(200);
    await drag(742, 520, 828, 370);
    await sleep(500);

    // Move Connect: the arrows follow and reroute.
    await page.keyboard.press('Escape');
    await page.keyboard.press('1');
    await sleep(200);
    await drag(610, 500, 610, 610);
    await sleep(300);
    await drag(610, 610, 610, 545);
    await blank();
    await sleep(700);

    await clickEl('#menu-btn');
    await sleep(500);
    await clickEl('.menu-theme-btn[data-mode="light"]');
    await sleep(1400);
    await page.keyboard.press('Escape');
    await blank();
    await sleep(1800);
  } finally {
    // Closing the context is what writes the video file.
    await context.close();
    await browser.close();
  }
  const path = await page.video().path();
  log(`hand demo recorded: ${path}`);
  return path;
}
