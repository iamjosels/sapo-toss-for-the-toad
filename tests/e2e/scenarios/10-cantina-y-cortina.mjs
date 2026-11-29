import { ARTIFACTS, newPage } from '../harness.mjs';
import { checkOverflow, settle, shoot, skipTutorial, waitFor, waitScreen } from '../flow.mjs';

/**
 * Tamaños de pantalla reales: monitores de escritorio y laptops con la escala de Windows al 125 % y al 150 %.
 * 1536 × 864 y 1440 × 900 quedaban entre los dos niveles compactos y las cartas perdían el botón de compra.
 */
const SIZES = [
  [1920, 1080],
  [1680, 1050],
  [1600, 1000],
  [1536, 864],
  [1440, 900],
  [1280, 800],
  [1366, 650],
  [1280, 720],
  [1024, 768],
];
const CAPTURED = new Set(['1600x1000', '1536x864']);

/**
 * Alto de cada carta y cuánto se sale su pie (precio y botón) del área visible. Se mide el layout (offset*), no la
 * caja en pantalla, porque la inclinación de la carta al pasar el mouse cambia la caja sin cambiar el layout.
 */
const measureCards = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('.offer-card')].map((card) => {
      const inner = card.querySelector('.offer-card__inner');
      const foot = card.querySelector('.offer-card__foot');
      const padding = parseFloat(getComputedStyle(inner).paddingBottom);
      return {
        name: card.querySelector('.offer-card__name')?.textContent ?? card.dataset.kind,
        height: inner.offsetHeight,
        overflow: foot.offsetTop + foot.offsetHeight - (inner.clientHeight - padding),
      };
    }),
  );

const expectCardsFit = (cards, label) => {
  const cut = cards.filter((card) => card.overflow > 0.5);
  if (cut.length) {
    throw new Error(
      `${label}: el precio y el botón no entran en ${cut.map((c) => `${c.name} (+${Math.round(c.overflow)} px)`).join(', ')}`,
    );
  }
};

const cantinaAt = async (browser, url, width, height) => {
  const tag = `${width}x${height}`;
  const { page, errors } = await newPage(browser, { width, height });
  await skipTutorial(page);
  await page.goto(`${url}?seed=3`, { waitUntil: 'networkidle' });
  await waitFor(page, () => window.__SAPO_TEST__?.ready === true);
  await page.evaluate(() => window.__SAPO_TEST__.play(3));
  await waitScreen(page, 'table');
  await shoot(page, 'throwAtCell', 0, 1, 0);
  await waitScreen(page, 'tableResult');
  await page.locator('.receipt__continue').click();
  await waitScreen(page, 'cantina');
  await settle(page);
  await page.mouse.move(2, 2);
  await page.waitForTimeout(700);

  const before = await measureCards(page);
  expectCardsFit(before, `La Cantina (${tag})`);
  await checkOverflow(page, `La Cantina (${tag})`);

  // Elegir una pieza para colocar no puede achicar las cartas: antes la ayuda de abajo crecía y el botón se cortaba.
  const piece = page.locator('.offer-card--piece:not(.is-sold) .offer-card__foot .btn').first();
  if (!(await piece.count())) throw new Error(`No hay pieza en La Cantina con seed 3 (${tag})`);
  await piece.click();
  await waitFor(page, () => document.querySelector('.cantina__board.is-active') !== null);
  await page.mouse.move(2, 2);
  await page.waitForTimeout(400);
  const placing = await measureCards(page);
  expectCardsFit(placing, `La Cantina colocando (${tag})`);
  const moved = placing.filter((card, i) => Math.abs(card.height - before[i].height) > 0.5);
  if (moved.length) {
    throw new Error(
      `Al elegir dónde colocar, las cartas cambiaron de alto (${tag}): ${moved.map((c, i) => `${c.name} ${Math.round(before[i].height)} → ${Math.round(c.height)}`).join(', ')}`,
    );
  }
  await checkOverflow(page, `La Cantina colocando (${tag})`);
  if (CAPTURED.has(tag)) await page.screenshot({ path: `${ARTIFACTS}10-${tag}-cantina-colocando.png` });
  if (errors.length) throw new Error(`Errores de consola (${tag}):\n${errors.join('\n')}`);
  await page.close();
};

/** La cortina cubre todo el ancho con franjas de color vivo y la tarjeta del barrio espera a que termine de bajar. */
const curtain = async (browser, url) => {
  const { page, errors } = await newPage(browser, { width: 1280, height: 720 });
  await skipTutorial(page);
  await page.goto(`${url}?seed=3`, { waitUntil: 'networkidle' });
  await waitFor(page, () => window.__SAPO_TEST__?.ready === true);
  await waitScreen(page, 'title');
  await page.evaluate(() => window.__SAPO_TEST__.play(3));
  await waitFor(page, () => document.querySelector('.curtain.has-card.is-in') !== null);

  // A mitad de la bajada (150 ms) la tarjeta todavía no se ve.
  const halfway = await page.evaluate(() => {
    const animations = document
      .getAnimations()
      .filter((a) => a.animationName?.startsWith('curtain') || a.animationName === 'fade-in');
    for (const a of animations) {
      a.pause();
      a.currentTime = 150;
    }
    return Number(getComputedStyle(document.querySelector('.curtain__card')).opacity);
  });
  if (halfway > 0.05)
    throw new Error(`La tarjeta del barrio aparece con la cortina a medio bajar (opacidad ${halfway})`);

  // Cerrada: las franjas cubren de borde a borde y ninguna es oscura.
  const closed = await page.evaluate(() => {
    // Luminancia relativa (WCAG) de un color rgb().
    const luminance = (css) => {
      const [r, g, b] = css
        .match(/[\d.]+/g)
        .slice(0, 3)
        .map((v) => {
          const c = Number(v) / 255;
          return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    for (const a of document.getAnimations()) if (a.animationName?.startsWith('curtain')) a.finish();
    const bands = [...document.querySelectorAll('.curtain__band')].map((band) => {
      const r = band.getBoundingClientRect();
      const color = getComputedStyle(band).backgroundColor;
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, color, luminance: luminance(color) };
    });
    return { bands, width: innerWidth, height: innerHeight };
  });
  const { bands, width, height } = closed;
  const dark = bands.filter((band) => band.luminance < 0.15);
  if (dark.length) throw new Error(`Franja oscura en la cortina: ${dark.map((b) => b.color).join(', ')}`);
  const sorted = [...bands].sort((a, b) => a.left - b.left);
  const gaps = sorted.some((band, i) => i > 0 && band.left - sorted[i - 1].right > 0.5);
  if (sorted[0].left > 0.5 || sorted.at(-1).right < width - 0.5 || gaps) {
    throw new Error('La cortina cerrada no cubre todo el ancho');
  }
  if (bands.some((band) => band.top > 0.5 || band.bottom < height - 0.5)) {
    throw new Error('La cortina cerrada no cubre todo el alto');
  }
  // Captura con la tarjeta del barrio ya entera, como la ve el jugador.
  await page.evaluate(() => {
    // Solo las que terminan: el título tiene animaciones infinitas (brillo del logo, marquesina).
    for (const a of document.getAnimations()) {
      if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
    }
  });
  await page.screenshot({ path: `${ARTIFACTS}10-cortina-cerrada.png` });
  if (errors.length) throw new Error(`Errores de consola (cortina):\n${errors.join('\n')}`);
  await page.close();
};

/**
 * La Cantina en nueve tamaños de pantalla, antes y durante la colocación de una pieza, y la cortina entre pantallas.
 */
export default async ({ browser, url }) => {
  for (const [width, height] of SIZES) await cantinaAt(browser, url, width, height);
  await curtain(browser, url);
};
