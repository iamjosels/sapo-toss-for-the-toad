import { readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { RUN_CONFIG } from '../../src/config';
import { BRAVA_TARGET_FACTOR } from '../../src/config/unlocks';
import { withStakes } from '../../src/domain/config';
import { CHARM_IDS } from '../../src/domain/types';
import { PHYSICS } from '../../src/config/physics';
import { BARRIOS } from '../../src/config/tables';
import { hitProbability, SKILLS, type HitCurveFile } from './model';
import { HitTable, playRun, summarize, type CurveSummary } from './simulate';

const RUNS = Number(process.env.SAPO_RUNS ?? 3000);
const DIR = new URL('../../docs/balance/', import.meta.url);

it('simula la curva de dificultad con tres perfiles de jugador', () => {
  const file = JSON.parse(readFileSync(new URL('hit-curves.json', DIR), 'utf8')) as HitCurveFile;
  const tables = RUN_CONFIG.tables.length;
  const summaries: CurveSummary[] = SKILLS.map((skill) => {
    const hits = new HitTable(file, skill);
    const results = Array.from({ length: RUNS }, (_, i) => playRun(RUN_CONFIG, 10_000 + i, hits));
    return summarize(skill.label, results, tables);
  });

  const pct = (x: number): string => `${Math.round(x * 100)} %`;
  const header = `| Perfil | Gana | ${Array.from({ length: tables }, (_, i) => `M${i + 1}`).join(' | ')} | Tiros | Compras | Sapos |`;
  const divider = `|${' --- |'.repeat(tables + 5)}`;
  const rows = summaries.map(
    (s) =>
      `| ${s.skill} | ${pct(s.winRate)} | ${s.cleared.map(pct).join(' | ')} | ${s.averageThrows.toFixed(1)} | ${s.averagePurchases.toFixed(1)} | ${s.averageSapos.toFixed(1)} |`,
  );
  const table = [header, divider, ...rows].join('\n');
  writeFileSync(new URL('simulation.json', DIR), `${JSON.stringify({ runs: RUNS, summaries }, null, 1)}\n`);
  writeFileSync(new URL('simulation.md', DIR), `${table}\n`);
  process.stdout.write(`\n${table}\n`);
});

it('publica la tabla de acierto de los objetivos de la mesa base', () => {
  const file = JSON.parse(readFileSync(new URL('hit-curves.json', DIR), 'utf8')) as HitCurveFile;
  const base = file.curves.filter(
    (curve) => !RUN_CONFIG.board.targets.every((t) => t.cell.row !== curve.cell.row || t.cell.col !== curve.cell.col),
  );
  const names: Record<string, string> = {
    hole: 'Agujero',
    toad: 'Sapo',
    bridge: 'Puente',
    butterfly: 'Mariposa',
    seesaw: 'Balancín',
  };
  const lines = [
    `| Objetivo | ${BARRIOS.map((b) => SKILLS.map((s) => `${b.name} ${s.label.toLowerCase()}`).join(' | ')).join(' | ')} |`,
    `|${' --- |'.repeat(1 + BARRIOS.length * SKILLS.length)}`,
  ];
  for (const curve of base) {
    const cells = BARRIOS.flatMap((barrio) =>
      SKILLS.map((skill) => {
        const p = hitProbability(curve, { ...PHYSICS.pulse, frequency: barrio.pulseFrequency }, skill);
        return `${Math.round(p * 100)} %`;
      }),
    );
    lines.push(`| ${names[curve.kind] ?? curve.kind} ${curve.value} | ${cells.join(' | ')} |`);
  }
  writeFileSync(new URL('hit-table.md', DIR), `${lines.join('\n')}\n`);
});

/**
 * Respaldo de los desbloqueables: con todo desbloqueado la noche normal no se vuelve trivial, y la Noche brava
 * vuelve a ser un reto para quien ya ganó.
 */
it('simula la noche con todo desbloqueado y la Noche brava', () => {
  const file = JSON.parse(readFileSync(new URL('hit-curves.json', DIR), 'utf8')) as HitCurveFile;
  const allCharms = { ...RUN_CONFIG, shopCharms: [...CHARM_IDS] };
  const scenarios = [
    { label: 'Noche normal, sin desbloqueos', config: RUN_CONFIG },
    { label: 'Noche normal, todo desbloqueado', config: allCharms },
    { label: 'Noche brava, todo desbloqueado', config: withStakes(allCharms, 'brava', BRAVA_TARGET_FACTOR) },
  ];
  const pct = (x: number): string => `${Math.round(x * 100)} %`;
  const lines = [
    `| Escenario | ${SKILLS.map((s) => s.label).join(' | ')} | Compras (experto) |`,
    `|${' --- |'.repeat(SKILLS.length + 2)}`,
  ];
  const json: Record<string, Record<string, number>> = {};
  for (const scenario of scenarios) {
    const results = SKILLS.map((skill) => {
      const hits = new HitTable(file, skill);
      const runs = Array.from({ length: RUNS }, (_, i) => playRun(scenario.config, 20_000 + i, hits));
      return summarize(skill.label, runs, scenario.config.tables.length);
    });
    json[scenario.label] = Object.fromEntries(results.map((r) => [r.skill, r.winRate]));
    const expert = results[results.length - 1];
    lines.push(
      `| ${scenario.label} | ${results.map((r) => pct(r.winRate)).join(' | ')} | ${expert?.averagePurchases.toFixed(1)} |`,
    );
  }
  writeFileSync(new URL('unlocks.json', DIR), `${JSON.stringify({ runs: RUNS, winRates: json }, null, 1)}\n`);
  writeFileSync(new URL('unlocks.md', DIR), `${lines.join('\n')}\n`);
  process.stdout.write(`\n${lines.join('\n')}\n`);
});
