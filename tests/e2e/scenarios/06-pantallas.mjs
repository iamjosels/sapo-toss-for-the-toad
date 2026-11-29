import { ARTIFACTS, newPage } from '../harness.mjs';
import {
  checkHoverTargets,
  checkOverflow,
  collectReceipt,
  settle,
  shoot,
  skipTutorial,
  waitFor,
  waitScreen,
} from '../flow.mjs';

const visit = async (browser, url, width, height) => {
  const tag = `${width}x${height}`;
  const { page, errors } = await newPage(browser, { width, height });
  await skipTutorial(page);
  const snap = async (name) => {
    await settle(page);
    await page.waitForTimeout(450);
    await checkOverflow(page, `${name} (${tag})`);
    await page.screenshot({ path: `${ARTIFACTS}06-${tag}-${name}.png` });
  };
  await page.goto(`${url}?seed=3`, { waitUntil: 'networkidle' });
  await waitFor(page, () => window.__SAPO_TEST__?.ready === true);
  await waitScreen(page, 'title');
  await snap('titulo');
  await page.getByRole('button', { name: 'Cómo se juega' }).click();
  await waitScreen(page, 'howto');
  for (const [tab, name] of [
    ['basics', 'manual-basico'],
    ['table', 'manual-mesa'],
    ['coins', 'manual-fichas'],
    ['shop', 'manual-cantina'],
    ['bosses', 'manual-noche'],
    ['controls', 'manual-controles'],
  ]) {
    await page.locator(`[data-tab="${tab}"]`).click();
    await snap(name);
  }
  await page.getByRole('button', { name: 'Volver' }).click();
  await waitScreen(page, 'title');
  await page.getByRole('button', { name: 'Opciones' }).click();
  await waitScreen(page, 'options');
  await snap('opciones');
  await page.getByRole('button', { name: 'Volver' }).click();
  await waitScreen(page, 'title');

  await page.getByRole('button', { name: 'Jugar' }).click();
  await waitScreen(page, 'table');
  await page.mouse.move(width / 2, height * 0.5);
  await snap('hud');

  // Esc de verdad: pausa, opciones desde la pausa, volver y continuar.
  await page.keyboard.press('Escape');
  await waitScreen(page, 'pause');
  await snap('pausa');
  await page.getByRole('button', { name: 'Opciones' }).click();
  await waitScreen(page, 'options');
  await page.keyboard.press('Escape');
  await waitScreen(page, 'pause');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await waitScreen(page, 'table');

  await shoot(page, 'throwAtCell', 0, 1, 0);
  await waitScreen(page, 'tableResult');
  await snap('cuenta');
  await page.locator('.receipt__continue').click();
  await waitScreen(page, 'cantina');
  await snap('cantina');
  // Las cartas se inclinan hacia el mouse: los botones de compra tienen que seguir bajo el cursor.
  await checkHoverTargets(page, '.offer-card:not(.is-sold) .offer-card__foot .btn', `Cantina (${tag})`);
  const piece = await page.locator('.offer-card--piece button').first();
  if (await piece.count()) {
    await piece.click();
    await snap('cantina-colocando');
    await page.keyboard.press('Escape');
  }
  await page.locator('.btn--next').click();
  await waitScreen(page, 'table');
  await shoot(page, 'throwAtMouth', 0);
  await collectReceipt(page);
  await waitScreen(page, 'cantina');
  await settle(page);
  await page.locator('.btn--next').click();
  await waitScreen(page, 'bossIntro');
  await snap('jefe');
  await page.getByRole('button', { name: '¡Que venga!' }).click();
  await waitScreen(page, 'table');
  await snap('hud-jefe');
  // Derrota contra La Cobradora: cada fallo cobra doble.
  for (let i = 0; i < 12; i++) {
    const screen = await page.evaluate(() => window.__SAPO_TEST__.screen());
    const phase = await page.evaluate(() => window.__SAPO_TEST__.state()?.phase);
    if (screen !== 'table' || phase !== 'playing') break;
    await shoot(page, 'throwAtCell', 3, 0, 0, 0.05, 0.05);
  }
  await waitScreen(page, 'defeat');
  await snap('derrota');
  if (errors.length) throw new Error(`Errores de consola (${tag}):\n${errors.join('\n')}`);
  await page.close();
};

/** Opciones persistentes: un cambio sobrevive a la recarga y se aplica al render. */
const persistence = async (browser, url) => {
  const { page, errors } = await newPage(browser, { width: 1280, height: 800 });
  await page.goto(url, { waitUntil: 'networkidle' });
  await waitFor(page, () => window.__SAPO_TEST__?.ready === true);
  await page.getByRole('button', { name: 'Opciones' }).click();
  await page.getByRole('button', { name: '×4' }).click();
  await page.getByRole('button', { name: 'Reducida' }).click();
  await page.reload({ waitUntil: 'networkidle' });
  await waitFor(page, () => window.__SAPO_TEST__?.ready === true);
  const state = await page.evaluate(() => ({
    settings: window.__SAPO_TEST__.settings(),
    info: window.__SAPO_TEST__.info(),
  }));
  if (state.settings.pixelScale !== 4 || state.settings.shake !== 'reduced') {
    throw new Error(`Las opciones no se guardaron: ${JSON.stringify(state.settings)}`);
  }
  if (state.info.pixelScale !== 4) throw new Error('El pixelado guardado no se aplicó al render');
  await page.evaluate(() => localStorage.clear());
  if (errors.length) throw new Error(`Errores de consola:\n${errors.join('\n')}`);
  await page.close();
};

export default async ({ browser, url }) => {
  await visit(browser, url, 1920, 1080);
  await visit(browser, url, 1280, 800);
  // Laptop de 14" con escala de Windows al 150 %: lo que queda dentro de Chrome.
  await visit(browser, url, 1366, 650);
  await persistence(browser, url);
};
