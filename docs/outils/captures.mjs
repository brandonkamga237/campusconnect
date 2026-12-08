// Photographie l'application en marche et encadre chaque écran dans une fenêtre.
// Usage : npm run captures   (pile démarrée et remplie avec scripts/demo-data.py)
import { copyFileSync, mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const navigateur = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });

async function ouvrir(compte) {
  const contexte = await navigateur.createBrowserContext();
  const page = await contexte.newPage();
  await page.setViewport({ width: 1280, height: 820, deviceScaleFactor: 1.25 });
  if (!compte) {
    await page.goto(BASE, { waitUntil: 'networkidle0', timeout: 60000 });
    return { contexte, page };
  }
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle0', timeout: 60000 });
  await page.type('input[type=email]', `${compte}@campusconnect.dev`);
  await page.type('input[type=password]', compte === 'admin' ? 'Admin123!' : 'Demo-Passw0rd!');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.sidebar', { timeout: 30000 });
  return { contexte, page };
}

async function encadrer(image, chemin) {
  const cadre = await navigateur.newPage();
  await cadre.setViewport({ width: 1344, height: 920, deviceScaleFactor: 1.25 });
  await cadre.setContent(`<style>
    html,body{margin:0;background:transparent}
    .fenetre{margin:20px 32px 44px;border-radius:16px;overflow:hidden;border:1px solid #d3dedb;background:#fff;box-shadow:0 18px 36px rgba(11,43,35,.18)}
    .barre{display:flex;align-items:center;gap:8px;height:34px;padding:0 16px;background:#eef3f1;border-bottom:1px solid #d3dedb}
    i{width:11px;height:11px;border-radius:50%;background:#c3d0cc}
    img{display:block;width:100%}
  </style><div class="fenetre"><div class="barre"><i></i><i></i><i></i></div><img src="data:image/png;base64,${image}"></div>`);
  await (await cadre.$('img')).evaluate((i) => i.decode());
  await cadre.screenshot({ path: chemin, omitBackground: true });
  await cadre.close();
}

mkdirSync('images/ecrans', { recursive: true });
const ecrans = [
  [null, [['/', 'vitrine']]],
  ['junior.tchamba', [['/', 'espace-candidat']]],
  ['awa.ndiaye', [['/', 'espace-etudiant'], ['/courses', 'catalogue'], ['/timetable', 'emploi-du-temps'], ['/results', 'resultats']]],
  ['paul.mbarga', [['/', 'espace-enseignant']]],
  ['admin', [['/', 'espace-administration']]],
];
for (const [compte, pages] of ecrans) {
  const { contexte, page } = await ouvrir(compte);
  for (const [route, nom] of pages) {
    // Navigation par le menu : la session reste ouverte sans recharger l'application.
    const lien = compte && (await page.$(`.sidebar a[href="${route}"]`));
    if (lien) await lien.evaluate((a) => a.click());
    await attendre(3000);
    await encadrer(await page.screenshot({ encoding: 'base64' }), `images/ecrans/${nom}.png`);
  }
  await contexte.close();
}
await navigateur.close();
copyFileSync('images/ecrans/espace-etudiant.png', 'public/apercu.png');
console.log('Captures dans images/ecrans/');
