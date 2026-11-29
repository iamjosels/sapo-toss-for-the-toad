// Utilidades compartidas de los escenarios: esperar pantallas, lanzar con el gancho y recorrer la noche.

export const waitFor = (page, fn, arg, timeout = 30000) => page.waitForFunction(fn, arg, { timeout, polling: 100 });
export const waitScreen = (page, name, timeout = 30000) =>
  waitFor(page, (n) => window.__SAPO_TEST__.screen() === n, name, timeout);
export const state = (page) => page.evaluate(() => window.__SAPO_TEST__.state());
/** Termina cortinas y animaciones en curso (la cuenta, La Cantina, el resumen). */
export const settle = (page) => page.evaluate(() => window.__SAPO_TEST__.settle());

/** Marca el tutorial como visto antes de cargar, para los escenarios que no lo prueban. */
export const skipTutorial = (page) =>
  page.addInitScript(() => {
    if (!localStorage.getItem('sapo.settings.v1')) {
      localStorage.setItem('sapo.settings.v1', JSON.stringify({ tutorialDone: true, shopTutorialDone: true }));
    }
  });

/** Lanza con el gancho y espera a que la moneda se resuelva. */
export const shoot = async (page, fn, ...args) => {
  const ok = await page.evaluate(({ fn, args }) => window.__SAPO_TEST__[fn](...args), { fn, args });
  if (!ok) throw new Error(`No se pudo lanzar: ${fn}(${args.join(', ')})`);
  await waitFor(page, () => !window.__SAPO_TEST__.busy());
  return state(page);
};

/** Tiro perfecto a la boca; si Don Cerrojo la va a cerrar, al agujero de 300. */
export const smartThrow = async (page) => {
  const run = await state(page);
  return run.table.boss?.mouthClosedNext ? shoot(page, 'throwAtCell', 0, 1, 0) : shoot(page, 'throwAtMouth', 0);
};

/** Lanza hasta que la mesa termine. */
export const clearTable = async (page, afterThrow) => {
  let run = await state(page);
  let guard = 0;
  while (run.phase === 'playing' && guard++ < 12) {
    run = await smartThrow(page);
    if (afterThrow) await afterThrow(run);
  }
  if (run.phase !== 'tableCleared') throw new Error(`La mesa ${run.table.number} no se ganó: ${run.table.score}`);
  return run;
};

/** Espera la cuenta, la termina y la cobra. */
export const collectReceipt = async (page) => {
  await waitScreen(page, 'tableResult');
  await settle(page);
  await page.locator('.receipt__continue').click();
};

/** Revisa que nada de la interfaz visible se salga de la pantalla ni genere scroll. */
export const checkOverflow = async (page, label) => {
  const problems = await page.evaluate(() => {
    const out = [];
    const width = window.innerWidth;
    const height = window.innerHeight;
    if (document.documentElement.scrollWidth > width + 1 || document.documentElement.scrollHeight > height + 1) {
      out.push(`scroll ${document.documentElement.scrollWidth}x${document.documentElement.scrollHeight}`);
    }
    const nodes = document.querySelectorAll(
      [
        '.screen.is-visible .panel',
        '.screen.is-visible .poster',
        '.screen.is-visible .btn',
        '.screen.is-visible .offer-card',
        '.screen.is-visible .mini-board',
        '.screen.is-visible .cantina__panel',
        '.screen.is-visible .wallet',
        '.screen.is-visible .receipt',
        '.screen.is-visible .summary__left',
        '.screen.is-visible .summary__right',
        '.screen.is-visible .codex__tabs',
        '.screen.is-visible .title-tile',
        '.screen.is-visible .title__brava',
        '.screen.is-visible .customize',
        '.screen.is-visible .unlock-tile',
        '.screen.is-visible .unlock-detail',
        '.hud:not([hidden]) .hud__panel',
        '.hud:not([hidden]) .pulse',
      ].join(', '),
    );
    for (const node of nodes) {
      if (node.closest('[hidden]')) continue;
      const rect = node.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.left < -1 || rect.top < -1 || rect.right > width + 1 || rect.bottom > height + 1) {
        out.push(
          `${node.className} → ${Math.round(rect.left)},${Math.round(rect.top)},${Math.round(rect.right)},${Math.round(rect.bottom)}`,
        );
      }
    }
    // Botones recortados por su contenedor o tapados por otro elemento: el centro tiene que ser clicable.
    for (const button of document.querySelectorAll(
      '.screen.is-visible .btn, .screen.is-visible .title-tile, .screen.is-visible .unlock-tile, .screen.is-visible .cosmetic, .hud:not([hidden]) .btn',
    )) {
      if (button.closest('[hidden]')) continue;
      const rect = button.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      if (!hit || !(hit === button || button.contains(hit))) {
        out.push(`botón tapado o recortado: "${button.textContent?.trim()}" bajo ${hit?.className ?? 'nada'}`);
      }
    }
    // Paneles del HUD que se pisan entre sí.
    const panels = [...document.querySelectorAll('.hud:not([hidden]) .hud__panel')].map((n) =>
      n.getBoundingClientRect(),
    );
    for (let i = 0; i < panels.length; i++) {
      for (let j = i + 1; j < panels.length; j++) {
        const a = panels[i];
        const b = panels[j];
        if (a.width && b.width && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) {
          out.push(`paneles del HUD superpuestos ${i} y ${j}`);
        }
      }
    }
    return out;
  });
  if (problems.length) throw new Error(`Desborde en ${label}:\n${problems.join('\n')}`);
};

/**
 * Clic como una persona: el mouse llega, se queda lo que dura la animación de hover y recién ahí hace clic, en el
 * punto pedido del elemento (por defecto, cerca de la esquina de abajo a la derecha, donde fallan los botones que se
 * mueven al pasar el mouse). Falla si en ese momento el punto ya no cae sobre el elemento.
 */
export const humanClick = async (page, selector, { fx = 0.85, fy = 0.8, dwell = 320 } = {}) => {
  const box = await page.locator(selector).first().boundingBox();
  if (!box) throw new Error(`No se ve ${selector}`);
  const x = box.x + box.width * fx;
  const y = box.y + box.height * fy;
  await page.mouse.move(x - 30, y + 20);
  await page.mouse.move(x, y, { steps: 6 });
  await page.waitForTimeout(dwell);
  const hit = await page.evaluate(
    ([sel, x, y]) => {
      const target = document.querySelector(sel);
      const el = document.elementFromPoint(x, y);
      return target && el && (el === target || target.contains(el)) ? null : (el?.className ?? 'nada');
    },
    [selector, x, y],
  );
  if (hit !== null) throw new Error(`Con el mouse encima, ${selector} no recibe el clic: cae en "${hit}"`);
  await page.mouse.down();
  await page.mouse.up();
};

/**
 * Pasa el mouse por varios puntos de cada elemento y espera la animación de hover: el elemento tiene que seguir
 * debajo del cursor. Detecta botones que se corren o quedan tapados al inclinarse la carta.
 */
export const checkHoverTargets = async (page, selector, label) => {
  const boxes = await page.$$eval(selector, (els) =>
    els
      .filter((el) => !el.closest('[hidden]') && !el.disabled)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left, y: r.top, w: r.width, h: r.height };
      }),
  );
  const misses = [];
  for (const [index, box] of boxes.entries()) {
    for (const [fx, fy] of [
      [0.12, 0.2],
      [0.88, 0.2],
      [0.5, 0.5],
      [0.12, 0.82],
      [0.88, 0.82],
    ]) {
      const x = box.x + box.w * fx;
      const y = box.y + box.h * fy;
      await page.mouse.move(x, y, { steps: 3 });
      await page.waitForTimeout(260);
      const ok = await page.evaluate(
        ([sel, i, x, y]) => {
          const target = [...document.querySelectorAll(sel)].filter((el) => !el.closest('[hidden]') && !el.disabled)[i];
          const el = document.elementFromPoint(x, y);
          return !!target && !!el && (el === target || target.contains(el));
        },
        [selector, index, x, y],
      );
      if (!ok) misses.push(`#${index} en ${Math.round(fx * 100)}%,${Math.round(fy * 100)}%`);
    }
  }
  await page.mouse.move(2, 2);
  if (misses.length)
    throw new Error(`${label}: con el mouse encima el clic no llega a ${selector} (${misses.join(', ')})`);
};

/**
 * Revisa que la pantalla visible no tenga partes con barra de desplazamiento propia (la barra gris que aparece cuando
 * algo no entra). Devuelve qué se desplaza.
 */
export const checkNoInnerScroll = async (page, label) => {
  const scrolling = await page.evaluate(() =>
    [...document.querySelectorAll('.screen.is-visible, .screen.is-visible *')]
      .filter((element) => {
        const style = getComputedStyle(element);
        return /(auto|scroll)/.test(style.overflowY) && element.scrollHeight > element.clientHeight + 1;
      })
      .map((element) => element.className),
  );
  if (scrolling.length) throw new Error(`Barra de desplazamiento en ${label}: ${scrolling.join(' | ')}`);
};
