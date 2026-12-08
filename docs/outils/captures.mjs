// Photographie l'application en marche : les écrans de la documentation (encadrés dans une fenêtre)
// et les visuels de la page d'accueil (téléphone et détails).
// Usage : npm run captures   (pile démarrée et remplie avec scripts/demo-data.py)
import { copyFileSync, mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const navigateur = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });

const BUREAU = { width: 1280, height: 820, deviceScaleFactor: 1.25 };
const TELEPHONE = { width: 390, height: 800, deviceScaleFactor: 2 };

async function ouvrir(compte, taille = BUREAU) {
  const contexte = await navigateur.createBrowserContext();
  const page = await contexte.newPage();
  await page.setViewport(taille);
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

// Navigation par le menu : la session reste ouverte sans recharger l'application.
async function aller(page, route) {
  const lien = await page.$(`.sidebar a[href="${route}"]`);
  if (lien) await lien.evaluate((a) => a.click());
  await attendre(3000);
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
const menu = (route) => (page) => aller(page, route);
// Dans les écrans de l'enseignant, on suit les boutons comme lui.
const cliquer = (selecteur, texte) => async (page) => {
  await page.$$eval(selecteur, (els, t) => els.find((e) => e.textContent.includes(t))?.click(), texte);
  await attendre(3000);
};
const ecrans = [
  [null, [['vitrine', menu('/')]]],
  ['junior.tchamba', [['espace-visiteur', menu('/')]]],
  ['awa.ndiaye', [['espace-etudiant', menu('/')], ['matieres', menu('/courses')], ['emploi-du-temps', menu('/timetable')],
    ['resultats', menu('/results')], ['frais', menu('/payments')]]],
  ['paul.mbarga', [['espace-enseignant', menu('/')], ['appel', cliquer('a', 'Faire l’appel')],
    ['classe', async (page) => { await aller(page, '/'); await cliquer('a', 'Architecture des systèmes')(page); }]]],
  ['admin', [['espace-administration', menu('/')], ['dossiers', menu('/enrollments')]]],
];
for (const [compte, pages] of ecrans) {
  const { contexte, page } = await ouvrir(compte);
  for (const [nom, preparer] of pages) {
    await preparer(page);
    if (!compte) await attendre(2000);
    await encadrer(await page.screenshot({ encoding: 'base64' }), `images/ecrans/${nom}.png`);
  }
  await contexte.close();
}

// Visuels de la page d'accueil : un téléphone, puis des détails de l'interface (pas des écrans entiers).
const ACCUEIL = '../frontend/public/apercu';
const { contexte, page } = await ouvrir('awa.ndiaye', TELEPHONE);
await attendre(3000);
await page.screenshot({ path: `${ACCUEIL}/mobile.webp`, quality: 88 });
for (const [nom, route, selecteur] of [['seance', '/', '.ticket'], ['paiements', '/payments', '.fees'], ['note', '/results', '.results li']]) {
  await aller(page, route);
  await (await page.$(selecteur)).screenshot({ path: `${ACCUEIL}/${nom}.webp`, quality: 90 });
}
await contexte.close();

await navigateur.close();
copyFileSync('images/ecrans/espace-etudiant.png', 'public/apercu.png');
console.log('Captures dans images/ecrans/ et frontend/public/apercu/');
