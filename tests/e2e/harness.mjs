// Utilidades para las pruebas end to end: servidor de preview de Vite y Chrome con WebGL por software.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

export const ARTIFACTS = new URL('./artifacts/', import.meta.url).pathname;
const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].filter(Boolean);

export const startPreview = async (port = 4179) => {
  const viteBin = new URL('../../node_modules/vite/bin/vite.js', import.meta.url).pathname;
  const proc = spawn(process.execPath, [viteBin, 'preview', '--port', String(port), '--strictPort'], {
    stdio: 'pipe',
    env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('vite preview no arrancó')), 20000);
    proc.stdout.on('data', (d) => {
      // Vite colorea la salida: se quitan los códigos ANSI antes de buscar el puerto.
      if (String(d).replace(ANSI, '').includes(`:${port}`)) {
        clearTimeout(timer);
        resolve();
      }
    });
    proc.on('exit', (code) => reject(new Error(`vite preview terminó con código ${code}`)));
  });
  return { url: `http://localhost:${port}/`, stop: () => proc.kill() };
};

export const launchBrowser = async () => {
  const executablePath = CHROME_CANDIDATES.find((p) => existsSync(p));
  if (!executablePath) throw new Error('No se encontró Chrome. Define CHROME_PATH.');
  return chromium.launch({
    executablePath,
    headless: true,
    args: [
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--autoplay-policy=no-user-gesture-required',
    ],
  });
};

export const newPage = async (browser, { width = 1920, height = 1080 } = {}) => {
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(String(err)));
  return { page, errors };
};

export const ensureArtifacts = () => {
  if (!existsSync(ARTIFACTS)) mkdirSync(ARTIFACTS, { recursive: true });
};
