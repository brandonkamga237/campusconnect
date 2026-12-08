// Dessine tous les diagrammes et les exporte en PNG dans images/.
// Usage : npm run diagrammes   (nécessite Google Chrome ou Chromium ; CHROME=/chemin pour le préciser)
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import puppeteer from 'puppeteer-core';
import modeles from './modeles.mjs';
import schemas from './schemas.mjs';
import { icone, texte, toile, rect, carte, C } from './dessin.mjs';

const require = createRequire(import.meta.url);
mkdirSync('images/icones', { recursive: true });
mkdirSync('public/icones', { recursive: true });

// Icônes Lucide utilisées dans les pages Markdown.
for (const nom of ['shield-check', 'landmark', 'library', 'clipboard-check', 'credit-card', 'trophy', 'calendar-days', 'bell', 'chart-column', 'download', 'blocks', 'database', 'plug', 'play', 'flask-conical', 'git-pull-request', 'book-open', 'star']) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">${icone(nom, 4, 4, 24, '#14917a')}</svg>\n`;
  writeFileSync(`images/icones/${nom}.svg`, svg);
  writeFileSync(`public/icones/${nom}.svg`, svg);
}
writeFileSync('public/logo.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="12" fill="${C.vert}"/>${icone('graduation-cap', 10, 10, 28, '#fff')}</svg>\n`);

const banniere = { largeur: 1600, hauteur: 480, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="480">
<defs><linearGradient id="f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#07332a"/><stop offset="1" stop-color="#14917a"/></linearGradient>
<pattern id="p" width="30" height="30" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.5" fill="#fff" opacity=".13"/></pattern></defs>
<rect width="1600" height="480" rx="32" fill="url(#f)"/><rect width="1600" height="480" rx="32" fill="url(#p)"/>
<circle cx="1400" cy="60" r="300" fill="#fff" opacity=".05"/>
${rect(100, 80, 92, 92, { fond: '#fff', bord: 'none', rayon: 24 })}${icone('graduation-cap', 118, 98, 56, C.vert)}
${texte(100, 290, 'CampusConnect', { taille: 92, poids: 800, couleur: '#fff' })}
${texte(104, 354, 'Toute la vie du campus au même endroit.', { taille: 34, couleur: '#e3f4ef' })}
${texte(104, 410, 'S’inscrire · Payer · Suivre ses cours · Consulter ses résultats', { taille: 23, couleur: '#a9d9cc' })}
${[['library', 'Cours', 1090, 90], ['credit-card', 'Paiements', 1280, 176], ['trophy', 'Résultats', 1100, 284], ['bell', 'Notifications', 1300, 364]].map(([n, l, x, y]) =>
  `<g>${rect(x, y, 220, 68, { fond: '#ffffff', bord: 'none', rayon: 18 })}${icone(n, x + 20, y + 19, 30, C.vert)}${texte(x + 66, y + 41, l, { taille: 20, poids: 700 })}</g>`).join('')}
</svg>` };

const dessins = { banniere, ...schemas };
for (const [nom, d] of Object.entries(modeles)) dessins[nom] = d;

const navigateur = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await navigateur.newPage();
for (const [nom, { largeur, hauteur, svg }] of Object.entries(dessins)) {
  await page.setViewport({ width: largeur, height: hauteur, deviceScaleFactor: 1.5 });
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block}</style>${svg}`);
  await page.screenshot({ path: `images/${nom}.png`, omitBackground: true });
}
await navigateur.close();
console.log(`${Object.keys(dessins).length} images dans images/`);
