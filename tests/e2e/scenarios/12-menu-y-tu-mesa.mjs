import { ARTIFACTS, newPage } from '../harness.mjs';
import { checkNoInnerScroll, checkOverflow, skipTutorial, waitFor, waitScreen } from '../flow.mjs';

/** Progreso de un jugador que ya ganó todo: tres jefes, una noche, una Noche brava y 31 "¡SAPO!". */
const VETERAN = {
  bestScore: 18250,
  bestTable: 9,
  bestThrow: 2000,
  runsPlayed: 6,
  runsWon: 1,
  bossesBeaten: ['cobradora', 'tiaRebaja', 'donCerrojo'],
  saposTotal: 31,
  bravaWon: 1,
};

const open = async (browser, url, { width, height, records }) => {
  const { page, errors } = await newPage(browser, { width, height });
  await skipTutorial(page);
  if (records) {
    await page.addInitScript((data) => localStorage.setItem('sapo.records.v1', JSON.stringify(data)), records);
  }
  await page.goto(`${url}?seed=3`, { waitUntil: 'networkidle' });
  await waitFor(page, () => window.__SAPO_TEST__?.ready === true);
  await waitScreen(page, 'title');
  await page.mouse.move(width * 0.72, height * 0.3);
  await page.waitForTimeout(1500);
  return { page, errors };
};

const customizeState = (page) =>
  page.$$eval('.cosmetic', (cards) =>
    cards.map((card) => ({
      key: card.dataset.cosmetic,
      locked: card.classList.contains('is-locked'),
      selected: card.classList.contains('is-selected'),
      fresh: card.classList.contains('is-fresh') && !card.classList.contains('is-seen'),
    })),
  );

const savedSettings = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('sapo.settings.v1') ?? '{}'));

/** Marca un elemento para saber después si es el mismo nodo (si la pantalla se redibujó, ya no está). */
const tag = (page, selector, name) => page.$eval(selector, (element, key) => (window[`__tag_${key}`] = element), name);
const stillThere = (page, name) => page.evaluate((key) => window[`__tag_${key}`]?.isConnected === true, name);

/**
 * El menú principal, Desbloqueables y Tu mesa.
 * Primera vez: "Jugar" es lo primero y la Noche brava cerrada va al final con candado; al tocarla explica cómo se abre
 * y lleva a su ficha en Desbloqueables. Las tarjetas solo tienen dibujo, nombre y estado; la ficha cuenta el resto.
 * Nada tiene barra de desplazamiento. Con todo ganado: la Noche brava sube junto a "Jugar", elegir en Tu mesa cambia la
 * mesa al instante y sin redibujar la pantalla, lo nuevo pierde su marca al mirarlo y todo se guarda.
 */
export default async ({ browser, url }) => {
  for (const [width, height] of [
    [1920, 1080],
    [1366, 650],
  ]) {
    const size = `${width}x${height}`;
    const { page, errors } = await open(browser, url, { width, height });
    await checkOverflow(page, `título (${size})`);
    // Lo primero es Jugar; lo cerrado va al final de la fila.
    const tiles = await page.$$eval('.title__tiles > .title-tile', (nodes) =>
      nodes.filter((node) => !node.hidden).map((node) => node.dataset.tile),
    );
    if (tiles.join() !== 'customize,unlocks,howto,options,brava') throw new Error(`Orden del menú: ${tiles.join()}`);
    if (!(await page.locator('.title-tile--brava.is-locked').count()))
      throw new Error('La Noche brava no tiene candado');
    if (await page.locator('.title__brava').isVisible()) throw new Error('La Noche brava cerrada no va junto a Jugar');
    if (await page.locator('.title__chip').count()) throw new Error('La primera vez no debería haber estadísticas');
    await page.screenshot({ path: `${ARTIFACTS}12-${size}-titulo.png` });

    // Una persona puede tocarla aunque esté cerrada: tiembla, explica y no arranca nada.
    await page.locator('.title-tile--brava').click({ force: true });
    await page.waitForTimeout(350);
    const popover = await page.locator('.title__popover').textContent();
    if (!popover?.includes('Gana una noche completa')) throw new Error(`La Noche brava cerrada no explica: ${popover}`);
    if ((await page.evaluate(() => window.__SAPO_TEST__.screen())) !== 'title') {
      throw new Error('La Noche brava cerrada no debía arrancar una partida');
    }
    await checkOverflow(page, `Noche brava cerrada (${size})`);
    await page.screenshot({ path: `${ARTIFACTS}12-${size}-brava-cerrada.png` });

    // "Ver en Desbloqueables" abre la ficha de la Noche brava.
    await page.locator('.title__popover-link').click();
    await waitScreen(page, 'unlocks');
    await page.waitForTimeout(1100);
    if ((await page.locator('.unlock-tile').count()) !== 10)
      throw new Error('La vitrina no tiene los 10 desbloqueables');
    const detail = await page.locator('.unlock-detail__inner').getAttribute('data-detail');
    if (detail !== 'nocheBrava') throw new Error(`Desde el candado se abrió la ficha de ${detail}`);
    // La tarjeta es una vista previa: dibujo, nombre y estado, sin el texto de la ficha.
    const longest = await page.$$eval('.unlock-tile', (nodes) =>
      Math.max(...nodes.map((node) => node.textContent.trim().length)),
    );
    if (longest > 32) throw new Error(`Una tarjeta de la vitrina tiene ${longest} caracteres de texto`);
    if (await page.locator('.unlock-tile', { hasText: 'Vence' }).count()) {
      throw new Error('La condición se ve en la tarjeta: debería estar solo en la ficha');
    }
    await checkOverflow(page, `Desbloqueables (${size})`);
    await checkNoInnerScroll(page, `Desbloqueables (${size})`);
    await page.screenshot({ path: `${ARTIFACTS}12-${size}-desbloqueables.png` });

    // Entrar a otra tarjeta cambia la ficha sin redibujar la vitrina.
    await tag(page, '[data-unlock="goldenToad"]', 'gold');
    await page.locator('[data-unlock="goldenToad"]').click();
    await page.waitForTimeout(450);
    const ficha = await page.locator('.unlock-detail').textContent();
    if (!ficha?.includes('Mete 25') || !ficha.includes('0 de 25')) throw new Error(`Ficha del sapo de oro: ${ficha}`);
    if (!(await stillThere(page, 'gold'))) throw new Error('Abrir una ficha volvió a dibujar la vitrina');
    // Las flechas recorren la vitrina.
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(300);
    if ((await page.locator('.unlock-detail__inner').getAttribute('data-detail')) !== 'chichaTable') {
      throw new Error('La flecha a la derecha no pasó a la mesa chicha');
    }
    await page.screenshot({ path: `${ARTIFACTS}12-${size}-ficha.png` });
    // Esc vuelve al título.
    await page.keyboard.press('Escape');
    await waitScreen(page, 'title');

    await page.locator('.title-tile--customize').click();
    await waitScreen(page, 'customize');
    await page.waitForTimeout(1200);
    await checkOverflow(page, `Tu mesa (${size})`);
    await checkNoInnerScroll(page, `Tu mesa (${size})`);
    const cards = await customizeState(page);
    if (cards.length !== 9) throw new Error(`Tu mesa muestra ${cards.length} objetos`);
    const owned = cards.filter((c) => !c.locked).map((c) => c.key);
    if (owned.join() !== 'toad:bronze,table:classic,aim:cream') throw new Error(`Objetos de base: ${owned.join()}`);
    if (cards.filter((c) => c.selected).length !== 3) throw new Error('Cada lugar tiene que tener uno en uso');
    // Lo bloqueado no se elige: tiembla y la ficha dice cómo se gana.
    await page.locator('[data-cosmetic="toad:patina"]').click({ force: true });
    await page.waitForTimeout(250);
    const hint = await page.locator('.customize__ficha').textContent();
    if (!hint?.includes('Juega 3 noches')) throw new Error(`El objeto bloqueado no explica cómo se gana: ${hint}`);
    if ((await customizeState(page)).find((c) => c.key === 'toad:patina')?.selected) {
      throw new Error('Se pudo elegir un objeto bloqueado');
    }
    await page.screenshot({ path: `${ARTIFACTS}12-${size}-tu-mesa.png` });
    await page.getByRole('button', { name: 'Volver' }).click();
    await waitScreen(page, 'title');
    if (errors.length) throw new Error(`Errores de consola (${size}):\n${errors.join('\n')}`);
    await page.close();
  }

  // Con todo ganado.
  const { page, errors } = await open(browser, url, { width: 1920, height: 1080, records: VETERAN });
  if (await page.locator('.title-tile--brava').isVisible()) throw new Error('La Noche brava abierta sigue al final');
  if (!(await page.locator('.title__brava').isVisible()))
    throw new Error('La Noche brava abierta no está junto a Jugar');
  if ((await page.locator('.title__chip').count()) !== 4) throw new Error('Faltan las estadísticas del título');
  const badge = await page.locator('.title-tile__badge').textContent();
  if (badge !== '10 nuevos') throw new Error(`El acceso a Desbloqueables no avisa lo nuevo: ${badge}`);
  await checkOverflow(page, 'título con todo ganado');

  await page.locator('.title-tile--customize').click();
  await waitScreen(page, 'customize');
  await page.waitForTimeout(1200);
  const before = await customizeState(page);
  if (before.some((c) => c.locked)) throw new Error('Con todo ganado no debería haber candados');
  if (before.filter((c) => c.fresh).length !== 6)
    throw new Error('Los 6 objetos ganados deberían estar marcados "Nuevo"');
  // Elegir no redibuja la pantalla: la misma tarjeta pasa a "En uso" y la mesa cambia al instante.
  await tag(page, '.customize', 'panel');
  await tag(page, '[data-cosmetic="table:chicha"]', 'chicha');
  for (const key of ['table:chicha', 'toad:gold', 'aim:neon']) {
    await page.locator(`[data-cosmetic="${key}"]`).click();
    await page.waitForTimeout(250);
    const card = (await customizeState(page)).find((c) => c.key === key);
    if (!card?.selected) throw new Error(`${key} no quedó en uso`);
  }
  if (!(await stillThere(page, 'panel')) || !(await stillThere(page, 'chicha'))) {
    throw new Error('Elegir un objeto volvió a dibujar Tu mesa');
  }
  if ((await page.locator('.cosmetic.is-selected').count()) !== 3)
    throw new Error('Tiene que haber uno en uso por lugar');
  if ((await page.evaluate(() => window.__SAPO_TEST__.finish())) !== 'chicha') throw new Error('La mesa no es chicha');
  // Pasar el mouse prueba sin elegir; al salir vuelve lo elegido.
  await page.locator('[data-cosmetic="table:walnut"]').hover();
  await page.waitForTimeout(700);
  if ((await page.evaluate(() => window.__SAPO_TEST__.finish())) !== 'walnut') throw new Error('No se probó el nogal');
  await page.screenshot({ path: `${ARTIFACTS}12-tu-mesa-probando-nogal.png` });
  await page.mouse.move(1500, 160);
  await page.waitForTimeout(700);
  if ((await page.evaluate(() => window.__SAPO_TEST__.finish())) !== 'chicha') {
    throw new Error('Al dejar de probar no volvió la mesa elegida');
  }
  const saved = await savedSettings(page);
  if (saved.tableFinish !== 'chicha' || saved.toadSkin !== 'gold' || saved.aimTheme !== 'neon') {
    throw new Error(`No se guardó lo elegido: ${JSON.stringify(saved)}`);
  }
  for (const id of ['chichaTable', 'goldenToad', 'neonAim', 'walnutTable']) {
    if (!saved.seenUnlocks?.includes(id)) throw new Error(`${id} sigue como nuevo después de probarlo`);
  }

  // Al volver a abrir el juego, sigue puesto y lo ya visto no vuelve a ser nuevo.
  await page.reload({ waitUntil: 'networkidle' });
  await waitFor(page, () => window.__SAPO_TEST__?.ready === true);
  await waitScreen(page, 'title');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${ARTIFACTS}12-titulo-personalizado.png` });
  if ((await page.locator('.title-tile__badge').textContent()) !== '6 nuevos') {
    throw new Error('El aviso de nuevos no bajó después de probar cuatro objetos');
  }
  await page.locator('.title-tile--customize').click();
  await waitScreen(page, 'customize');
  await page.waitForTimeout(800);
  const selected = (await customizeState(page)).filter((c) => c.selected).map((c) => c.key);
  if (selected.sort().join() !== 'aim:neon,table:chicha,toad:gold') {
    throw new Error(`Después de recargar quedó puesto: ${selected.join()}`);
  }
  await page.screenshot({ path: `${ARTIFACTS}12-tu-mesa-completa.png` });
  await page.getByRole('button', { name: 'Volver' }).click();
  await waitScreen(page, 'title');

  // Desbloqueables: lo nuevo pierde la marca al abrir su ficha, y la ficha lleva a probarlo en Tu mesa.
  await page.locator('.title-tile--unlocks').click();
  await waitScreen(page, 'unlocks');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${ARTIFACTS}12-desbloqueables-completo.png` });
  await page.locator('[data-unlock="patinaToad"]').click();
  await page.waitForTimeout(500);
  if (!(await savedSettings(page)).seenUnlocks.includes('patinaToad')) throw new Error('El sapo de pátina sigue nuevo');
  await page.locator('.unlock-detail .btn', { hasText: 'Probar en Tu mesa' }).click();
  await waitScreen(page, 'customize');
  await page.waitForTimeout(900);
  if ((await page.locator('.ficha').getAttribute('data-ficha')) !== 'toad:patina') {
    throw new Error('Desde la ficha, Tu mesa no abrió el objeto pedido');
  }
  if ((await page.evaluate(() => window.__SAPO_TEST__.settings().toadSkin)) !== 'gold') {
    throw new Error('Probar desde la ficha no debía cambiar lo elegido');
  }
  // Volver regresa a la ficha de la que vino.
  await page.getByRole('button', { name: 'Volver' }).click();
  await waitScreen(page, 'unlocks');
  await page.waitForTimeout(600);
  if ((await page.locator('.unlock-detail__inner').getAttribute('data-detail')) !== 'patinaToad') {
    throw new Error('Al volver de Tu mesa no se abrió la misma ficha');
  }
  await page.keyboard.press('Escape');
  await waitScreen(page, 'title');

  // Desde el título, la Noche brava abierta arranca con objetivos al doble.
  await page.locator('.title__brava').click();
  await waitScreen(page, 'table');
  const run = await page.evaluate(() => window.__SAPO_TEST__.state());
  if (run.stakes !== 'brava') throw new Error('La Noche brava abierta no arrancó');
  if (errors.length) throw new Error(`Errores de consola:\n${errors.join('\n')}`);
  await page.close();
};
