// Fabrique le guide de l'équipe en PDF : docs/outils/guide/guide.md -> docs/guide-equipe.pdf
// Usage : npm run guide   (Chrome requis, CHROME=/chemin/vers/chrome si besoin)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createMarkdownRenderer } from 'vitepress';
import puppeteer from 'puppeteer-core';

const ici = dirname(fileURLToPath(import.meta.url));
const docs = resolve(ici, '..');
const source = resolve(ici, 'guide/guide.md');
const sortie = resolve(docs, 'guide-equipe.pdf');
const travail = resolve(ici, 'guide/.build');
mkdirSync(travail, { recursive: true });

const md = await createMarkdownRenderer(docs, { lineNumbers: false, theme: 'github-light' }, '/', undefined);
const texte = readFileSync(source, 'utf8');
let html = await md.render(texte, { relativePath: 'guide.md' });
// vitepress ajoute des boutons et des ancres propres à son thème : inutiles à l'impression.
html = html.replace(/<button[^>]*class="copy"[^>]*><\/button>/g, '').replace(/<span class="lang">[^<]*<\/span>/g, '');

// Les images sont lues sur le disque : adresses absolues (un <base> casserait les liens internes du sommaire).
html = html.replaceAll('src="./images/', `src="${pathToFileURL(resolve(docs, 'images')).href}/`);

// Table des matières : titres de niveau 2 et 3, numérotés par le Markdown lui-même.
const titres = [...html.matchAll(/<h([23]) id="([^"]+)"[^>]*>(.*?)<\/h\1>/gs)]
  .map(([, niveau, id, contenu]) => ({ niveau: Number(niveau), id, texte: contenu.replace(/<a [^>]*class="header-anchor"[^>]*>.*?<\/a>/s, '').replace(/<[^>]+>/g, '').trim() }));
const sommaire = titres.filter((t) => t.niveau === 2)
  .map((t) => `<li><a href="#${t.id}">${t.texte}</a></li>`).join('\n');

const style = readFileSync(resolve(ici, 'guide/guide.css'), 'utf8');
const page = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>CampusConnect, guide de l'équipe</title><style>${style}</style></head><body>
<section class="couverture">
  <div class="marque">CampusConnect</div>
  <h1>Guide de l'équipe</h1>
  <p class="sous-titre">Comprendre, expliquer et défendre l'architecture du projet : rôle de chaque service, Spring Cloud, Eureka, RabbitMQ, authentification, tests.</p>
  <p class="meta">Préparation de la présentation · à relire à plusieurs avant le jour J</p>
</section>
<section class="sommaire"><h2 class="sans-numero">Sommaire</h2><ol>${sommaire}</ol></section>
<main>${html}</main></body></html>`;
const fichier = resolve(travail, 'guide.html');
writeFileSync(fichier, page);

const navigateur = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const onglet = await navigateur.newPage();
await onglet.goto(pathToFileURL(fichier).href, { waitUntil: 'networkidle0', timeout: 120000 });
await onglet.pdf({
  path: sortie, format: 'A4', printBackground: true, displayHeaderFooter: true,
  margin: { top: '20mm', bottom: '20mm', left: '18mm', right: '18mm' },
  headerTemplate: '<span></span>',
  footerTemplate: '<div style="width:100%;font:8px Helvetica,Arial,sans-serif;color:#6b7a75;padding:0 18mm;display:flex;justify-content:space-between"><span>CampusConnect · guide de l\'équipe</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
});
await navigateur.close();
console.log(`Guide écrit : ${sortie}`);
