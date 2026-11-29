import { ARTIFACTS, newPage } from '../harness.mjs';
import {
  checkOverflow,
  clearTable,
  collectReceipt,
  humanClick,
  settle,
  shoot,
  skipTutorial,
  state,
  waitFor,
  waitScreen,
} from '../flow.mjs';

/**
 * La noche completa con semilla fija: nueve mesas en tres barrios, la cuenta animada entre mesas, La Cantina con
 * compra, colocación, compra sin fondos y volver a sacar, los tres jefes con su afiche y el resumen final.
 */
export default async ({ browser, url }) => {
  const { page, errors } = await newPage(browser, { width: 1920, height: 1080 });
  await skipTutorial(page);
  await page.goto(`${url}?seed=3`, { waitUntil: 'networkidle' });
  await waitFor(page, () => window.__SAPO_TEST__?.ready === true);
  await waitScreen(page, 'title');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${ARTIFACTS}03-titulo.png` });

  await page.getByRole('button', { name: 'Jugar' }).click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${ARTIFACTS}03-tarjeta-barrio-1.png` });
  await waitScreen(page, 'table');
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${ARTIFACTS}03-barrio-1.png` });
  let run = await state(page);
  if (run.seed !== 3 || run.table.target !== 300 || run.table.throwsAllowed !== 8) {
    throw new Error('La partida no empezó con la semilla 3, objetivo 300 y 8 tiros');
  }

  // Mesa 1: un tiro al agujero de 300. La cuenta se imprime; la captura queda a mitad y al final.
  run = await shoot(page, 'throwAtCell', 0, 1, 0);
  if (run.phase !== 'tableCleared') throw new Error(`Mesa 1 sin superar: ${run.table.score}`);
  await waitScreen(page, 'tableResult');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${ARTIFACTS}03-cuenta-imprimiendo.png` });
  await settle(page);
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${ARTIFACTS}03-cuenta.png` });
  const copperBefore = run.bag.copper;
  const payout = run.pendingPayout.total;
  await page.locator('.receipt__continue').click();
  await waitScreen(page, 'cantina');
  await page.waitForTimeout(1300);
  await page.screenshot({ path: `${ARTIFACTS}03-cantina.png` });
  run = await state(page);
  if (run.bag.copper !== copperBefore + payout) throw new Error('La cuenta no se cobró en la bolsa');

  // Comprar la pieza más barata con clics reales y colocarla.
  const piece = run.offers.filter((o) => o.item.kind === 'piece').sort((a, b) => a.price - b.price)[0];
  if (!piece) throw new Error('La Cantina no ofreció piezas');
  const cell = piece.item.pieceId === 'goldRing' ? { row: 0, col: 3 } : { row: 3, col: 3 };
  // Clic como una persona: pasa el mouse, la carta se inclina y recién ahí hace clic cerca de la esquina del botón.
  await humanClick(page, `button[data-offer="${piece.id}"]`);
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${ARTIFACTS}03-cantina-colocando.png` });
  await page.locator(`.mini-cell[data-row="${cell.row}"][data-col="${cell.col}"]`).click();
  await page.waitForTimeout(380);
  await page.screenshot({ path: `${ARTIFACTS}03-cantina-pagando.png` });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${ARTIFACTS}03-cantina-sello.png` });
  await settle(page);
  run = await state(page);
  const placed = run.board.targets.find((t) => t.cell.row === cell.row && t.cell.col === cell.col);
  if (!placed || !(placed.purchased || placed.golden)) throw new Error('La pieza no quedó en su celda');
  if (!(await page.locator(`.offer-card[data-offer="${piece.id}"].is-sold`).count())) {
    throw new Error('La carta comprada no quedó sellada');
  }

  // Comprar algo que no alcanza muestra un mensaje y no cambia el cobre.
  const before = await state(page);
  const expensive = before.offers.find((offer) => !offer.sold && offer.price > before.bag.copper);
  if (expensive) {
    const ok = await page.evaluate((id) => window.__SAPO_TEST__.buy(id, 3, 1), expensive.id);
    if (ok) throw new Error('Se pudo comprar sin fondos');
    const after = await state(page);
    if (after.bag.copper !== before.bag.copper) throw new Error('El cobre cambió tras una compra fallida');
  }

  // Volver a sacar: cobra 1 y cambia las cartas no vendidas.
  const unsoldBefore = before.offers.filter((o) => !o.sold).map((o) => o.id);
  await page.locator('.btn--reroll').click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${ARTIFACTS}03-cantina-volver-a-sacar.png` });
  await settle(page);
  run = await state(page);
  if (run.bag.copper !== before.bag.copper - 1) throw new Error('Volver a sacar no cobró 1');
  if (run.offers.filter((o) => !o.sold).some((o) => unsoldBefore.includes(o.id))) {
    throw new Error('Volver a sacar no cambió las ofertas');
  }

  await page.locator('.btn--next').click();
  await waitScreen(page, 'table');

  // Mesas 2 a 9.
  for (let table = 2; table <= 9; table++) {
    run = await state(page);
    if (run.table.number !== table) throw new Error(`Se esperaba la mesa ${table} y está la ${run.table.number}`);
    // Cada barrio tiene su ambiente: se fotografía la primera mesa de cada uno.
    if (table === 4 || table === 7) {
      await page.waitForTimeout(700);
      const barrio = await page.evaluate(() => document.body.dataset.barrio);
      if (barrio !== String(run.table.barrio)) throw new Error(`La interfaz no cambió al barrio ${run.table.barrio}`);
      await page.screenshot({ path: `${ARTIFACTS}03-barrio-${run.table.barrio}.png` });
    }
    if (run.table.boss) {
      const bossText = await page.locator('.hud__boss').textContent();
      const names = { cobradora: 'Cobradora', tiaRebaja: 'Rebaja', donCerrojo: 'Cerrojo' };
      if (!bossText?.includes(names[run.table.boss.id])) {
        throw new Error(`El HUD no muestra al jefe: ${bossText}`);
      }
    }
    // Con Don Cerrojo se fotografía el aviso del tiro en que cierra la boca.
    let warned = false;
    const cleared = await clearTable(page, async (now) => {
      if (warned || now.phase !== 'playing' || !now.table.boss?.mouthClosedNext) return;
      warned = true;
      await page.waitForTimeout(400);
      const banner = await page.locator('.hud__banner').textContent();
      if (!banner?.trim()) throw new Error('Don Cerrojo cierra la boca en el próximo tiro y no hay aviso');
      await page.screenshot({ path: `${ARTIFACTS}03-aviso-jefe.png` });
    });
    if (cleared.table.number !== table)
      throw new Error(`Se ganó la mesa ${cleared.table.number} en vez de la ${table}`);
    if (table === 9) break;
    await collectReceipt(page);
    await waitScreen(page, 'cantina');
    await settle(page);
    await page.locator('.btn--next').click();
    // La primera mesa de cada barrio se anuncia con su tarjeta en la cortina.
    if (table === 3 || table === 6) {
      await page.waitForTimeout(900);
      const card = await page.locator('.curtain.has-card .curtain__name').textContent();
      const expected = table === 3 ? 'Barrios Altos' : 'La Victoria';
      if (card !== expected) throw new Error(`La tarjeta del barrio dice "${card}" y debía decir "${expected}"`);
      await page.screenshot({ path: `${ARTIFACTS}03-tarjeta-barrio-${table === 3 ? 2 : 3}.png` });
    }
    await waitFor(page, () => ['table', 'bossIntro'].includes(window.__SAPO_TEST__.screen()));
    if ((await page.evaluate(() => window.__SAPO_TEST__.screen())) === 'bossIntro') {
      const boss = (await state(page)).table.boss.id;
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${ARTIFACTS}03-jefe-${boss}.png` });
      await page.getByRole('button', { name: '¡Que venga!' }).click();
      await waitScreen(page, 'table');
    }
  }

  // Final: la cuenta de la última mesa y la noche completa.
  await collectReceipt(page);
  await waitScreen(page, 'victory');
  await page.waitForTimeout(2200);
  await page.screenshot({ path: `${ARTIFACTS}03-victoria-contando.png` });
  await settle(page);
  await page.waitForTimeout(600);
  // Ganar la noche desbloquea la cábala de cada jefe, la Noche brava y la mesa chicha: se anuncia al final del
  // resumen.
  const unlocked = await page.$$eval('.unlock-pop .unlock-card', (cards) => cards.map((c) => c.dataset.unlock));
  for (const id of ['cobradoraPurse', 'tiaScissors', 'cerrojoKey', 'nocheBrava', 'chichaTable']) {
    if (!unlocked.includes(id)) throw new Error(`Falta anunciar el desbloqueo ${id}: ${unlocked.join(', ')}`);
  }
  await page.screenshot({ path: `${ARTIFACTS}03-desbloqueos.png` });
  // En una laptop con escala 150 % el anuncio tiene que entrar completo y el botón seguir siendo clicable.
  await page.setViewportSize({ width: 1366, height: 650 });
  await page.waitForTimeout(400);
  const popProblems = await page.evaluate(() => {
    const out = [];
    for (const node of document.querySelectorAll('.unlock-pop .unlock-card, .unlock-pop .btn')) {
      const r = node.getBoundingClientRect();
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) {
        out.push(`${node.className} fuera: ${Math.round(r.top)}..${Math.round(r.bottom)}`);
      }
    }
    const button = document.querySelector('.unlock-pop .btn');
    const r = button?.getBoundingClientRect();
    const hit = r && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!button || !hit || !(hit === button || button.contains(hit))) out.push('botón ¡Bacán! tapado');
    return out;
  });
  if (popProblems.length) throw new Error(`Anuncio de desbloqueos (1366x650):\n${popProblems.join('\n')}`);
  await page.screenshot({ path: `${ARTIFACTS}03-desbloqueos-1366x650.png` });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: '¡Bacán!' }).click();
  await page.waitForTimeout(300);
  await checkOverflow(page, 'victoria (1920x1080)');
  await page.screenshot({ path: `${ARTIFACTS}03-victoria.png` });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(400);
  await checkOverflow(page, 'victoria (1280x800)');
  await page.screenshot({ path: `${ARTIFACTS}03-victoria-1280x800.png` });
  await page.setViewportSize({ width: 1366, height: 650 });
  await page.waitForTimeout(400);
  await checkOverflow(page, 'victoria (1366x650)');
  await page.screenshot({ path: `${ARTIFACTS}03-victoria-1366x650.png` });
  await page.setViewportSize({ width: 1920, height: 1080 });
  run = await state(page);
  if (run.phase !== 'won' || run.history.length !== 9) throw new Error('La partida no terminó en victoria con 9 mesas');
  const stops = await page.locator('.route__stop--cleared').count();
  if (stops !== 9) throw new Error(`La ruta muestra ${stops} mesas ganadas`);
  if (!(await page.locator('[data-medal="cerrojoBroken"]').count())) throw new Error('Falta la medalla Cerrojo roto');

  // Jugar otra vez vuelve a la mesa 1.
  await page.getByRole('button', { name: 'Jugar otra vez' }).click();
  await waitScreen(page, 'table');
  run = await state(page);
  if (run.table.number !== 1 || run.table.score !== 0) throw new Error('Jugar otra vez no reinició la partida');

  // El progreso quedó guardado: el título ofrece la Noche brava junto a Jugar y Desbloqueables marca lo ganado.
  await page.evaluate(() => window.__SAPO_TEST__.goTitle());
  await waitScreen(page, 'title');
  await page.waitForTimeout(500);
  const counter = await page.locator('.title-tile--unlocks .title-tile__sub').textContent();
  const [owned, total] = (counter ?? '').split(' de ').map((part) => Number(part.trim()));
  if (!(owned >= 5) || total !== 10) throw new Error(`El título no cuenta los desbloqueables: ${counter}`);
  if (await page.locator('.title-tile--brava').isVisible()) throw new Error('La Noche brava sigue con candado');
  if (!(await page.locator('.title__brava').isVisible())) throw new Error('La Noche brava no subió junto a Jugar');
  await page.screenshot({ path: `${ARTIFACTS}03-titulo-brava.png` });
  await page.locator('.title-tile--unlocks').click();
  await waitScreen(page, 'unlocks');
  await page.waitForTimeout(500);
  if ((await page.locator('.unlock-tile.is-unlocked').count()) < 5) {
    throw new Error('Desbloqueables no marca lo ganado');
  }
  await page.screenshot({ path: `${ARTIFACTS}03-desbloqueables.png` });
  await page.getByRole('button', { name: 'Volver' }).click();
  await waitScreen(page, 'title');
  await page.getByRole('button', { name: 'Noche brava' }).click();
  await waitScreen(page, 'table');
  run = await state(page);
  if (run.stakes !== 'brava' || run.table.target !== 600) {
    throw new Error(`La Noche brava no duplicó el objetivo: ${run.stakes} ${run.table.target}`);
  }
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${ARTIFACTS}03-noche-brava.png` });
  if (errors.length) throw new Error(`Errores de consola:\n${errors.join('\n')}`);
};
