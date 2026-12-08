// Mini bibliothèque de dessin : chaque diagramme est un SVG composé à la main, puis exporté en PNG.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

export const C = { fond: '#f6f9f8', bord: '#dbe5e2', encre: '#10201c', doux: '#586b65', vert: '#0f6b57', blanc: '#ffffff', fil: '#8aa099', event: '#d97706' };
export const TONS = {
  vert: ['#e0f2ec', '#0f6b57'], bleu: ['#e5eeff', '#2457c5'], violet: ['#eee9fd', '#6240c9'],
  ambre: ['#fdf0d3', '#a45f06'], rose: ['#fde8ef', '#bd2556'], gris: ['#edf1f0', '#586b65'],
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function texte(x, y, contenu, { taille = 18, poids = 400, couleur = C.encre, ancre = 'start', mono = false } = {}) {
  const police = mono ? "'Ubuntu Mono','DejaVu Sans Mono',monospace" : "Inter,Ubuntu,'Noto Sans',sans-serif";
  return `<text x="${x}" y="${y}" font-family="${police}" font-size="${taille}" font-weight="${poids}" fill="${couleur}" text-anchor="${ancre}">${esc(contenu)}</text>`;
}

export function icone(nom, x, y, taille, couleur) {
  const interieur = readFileSync(require.resolve(`lucide-static/icons/${nom}.svg`), 'utf8')
    .replace(/^[\s\S]*?<svg[^>]*>/, '').replace('</svg>', '');
  return `<g transform="translate(${x} ${y}) scale(${taille / 24})" fill="none" stroke="${couleur}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${interieur}</g>`;
}

export const rect = (x, y, w, h, { fond = C.blanc, bord = C.bord, rayon = 16, ombre = false, tirets = false } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rayon}" fill="${fond}" stroke="${bord}" stroke-width="1.5"${tirets ? ' stroke-dasharray="7 6"' : ''}${ombre ? ' filter="url(#ombre)"' : ''}/>`;

// Carte avec pastille d'icône, titre et sous-titre.
export function carte(x, y, w, h, { titre, sous, nom, ton = 'vert', plein = false }) {
  const [clair, fort] = TONS[ton];
  const p = Math.min(48, h - 24);
  const tx = nom ? x + 18 + p + 14 : x + w / 2;
  const ancre = nom ? 'start' : 'middle';
  let s = rect(x, y, w, h, { fond: plein ? fort : C.blanc, bord: plein ? fort : C.bord, ombre: true });
  if (nom) {
    s += rect(x + 18, y + (h - p) / 2, p, p, { fond: plein ? '#ffffff22' : clair, bord: 'none', rayon: 12 });
    s += icone(nom, x + 18 + p * 0.23, y + (h - p) / 2 + p * 0.23, p * 0.54, plein ? C.blanc : fort);
  }
  s += texte(tx, y + h / 2 + (sous ? -4 : 7), titre, { taille: 19, poids: 700, couleur: plein ? C.blanc : C.encre, ancre });
  if (sous) s += texte(tx, y + h / 2 + 20, sous, { taille: 15, couleur: plein ? '#d5ece6' : C.doux, ancre });
  return s;
}

export function zone(x, y, w, h, titre, ton = 'vert') {
  const [clair, fort] = TONS[ton];
  return rect(x, y, w, h, { fond: clair, bord: 'none', rayon: 22 }) + texte(x + 22, y + 34, titre.toUpperCase(), { taille: 14, poids: 800, couleur: fort });
}

export function etiquette(x, y, contenu, { couleur = C.doux, mono = false, taille = 14 } = {}) {
  const w = contenu.length * taille * (mono ? 0.52 : 0.56) + 18;
  return rect(x - w / 2, y - 13, w, 26, { rayon: 13 }) + texte(x, y + 5, contenu, { taille, couleur, ancre: 'middle', mono });
}

// Ligne brisée à coins arrondis. type : 'appel' (plein) ou 'event' (pointillés orange).
export function fleche(points, { type = 'appel', double = false, sansPointe = false } = {}) {
  const couleur = type === 'event' ? C.event : C.fil;
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
    const vers = (p, q) => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const r = Math.min(12, l / 2);
      return [p[0] + ((q[0] - p[0]) * r) / l, p[1] + ((q[1] - p[1]) * r) / l];
    };
    const [e, f] = [vers(b, a), vers(b, c)];
    d += ` L ${e[0]} ${e[1]} Q ${b[0]} ${b[1]} ${f[0]} ${f[1]}`;
  }
  d += ` L ${points.at(-1)[0]} ${points.at(-1)[1]}`;
  const pointe = `url(#pointe-${type})`;
  return `<path d="${d}" fill="none" stroke="${couleur}" stroke-width="2.2"${type === 'event' ? ' stroke-dasharray="7 6"' : ''}${sansPointe ? '' : ` marker-end="${pointe}"`}${double ? ` marker-start="${pointe}"` : ''}/>`;
}

export function toile(largeur, hauteur, titre, sousTitre, corps) {
  const pointe = (id, couleur) => `<marker id="pointe-${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${couleur}"/></marker>`;
  return { largeur, hauteur, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${largeur}" height="${hauteur}" viewBox="0 0 ${largeur} ${hauteur}">
<defs>${pointe('appel', C.fil)}${pointe('event', C.event)}<filter id="ombre" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="6" stdDeviation="9" flood-color="#0b2b23" flood-opacity="0.09"/></filter></defs>
${rect(1, 1, largeur - 2, hauteur - 2, { fond: C.fond, rayon: 28 })}
${rect(48, 42, 8, 52, { fond: C.vert, bord: 'none', rayon: 4 })}
${texte(74, 66, titre, { taille: 32, poids: 800 })}
${texte(74, 92, sousTitre, { taille: 17, couleur: C.doux })}
${corps}</svg>` };
}

// Diagramme de séquence. messages : [de, vers, texte, type] ; de === vers : action interne.
export function sequence(titre, sousTitre, acteurs, messages) {
  const largeur = 1500;
  const pas = (largeur - 160) / acteurs.length;
  const x = (i) => 80 + pas * i + pas / 2;
  const hauteur = 260 + messages.length * 74 + 30;
  let s = '';
  acteurs.forEach((a, i) => {
    s += `<line x1="${x(i)}" y1="200" x2="${x(i)}" y2="${hauteur - 40}" stroke="${C.bord}" stroke-width="2" stroke-dasharray="4 7"/>`;
    s += carte(x(i) - Math.min(135, pas / 2 - 12), 124, Math.min(270, pas - 24), 76, { titre: a[0], nom: a[1], ton: a[2] });
  });
  messages.forEach(([de, vers, contenu, type], n) => {
    const y = 262 + n * 74;
    const numero = (cx) => `<circle cx="${cx}" cy="${y}" r="13" fill="${type === 'event' ? C.event : C.vert}"/>` + texte(cx, y + 5, n + 1, { taille: 13, poids: 700, couleur: C.blanc, ancre: 'middle' });
    if (de === vers) {
      const w = contenu.length * 8.2 + 62;
      const g = Math.min(Math.max(x(de) - w / 2, 30), largeur - w - 30);
      s += rect(g, y - 21, w, 42, { fond: TONS.gris[0], rayon: 21 }) + numero(g + 23) + texte(g + 46, y + 5, contenu, { taille: 15 });
    } else {
      const sens = x(vers) > x(de) ? 1 : -1;
      s += fleche([[x(de) + 14 * sens, y], [x(vers) - 4 * sens, y]], { type }) + numero(x(de));
      s += etiquette((x(de) + x(vers)) / 2, y - 18, contenu, { couleur: C.encre, mono: type === 'event', taille: 15 });
    }
  });
  return toile(largeur, hauteur, titre, sousTitre, s);
}

// Modèle de données. tables : { id, x, y, cols: [[nom, type, clé]], technique }
const LARGEUR_TABLE = 380;
export const hauteurTable = (t) => 52 + t.cols.length * 30 + 12;

function table(t) {
  const [clair, fort] = TONS[t.technique ? 'gris' : t.ton ?? 'vert'];
  const h = hauteurTable(t);
  let s = rect(t.x, t.y, LARGEUR_TABLE, h, { ombre: true, tirets: t.technique });
  s += `<path d="M${t.x} ${t.y + 46}V${t.y + 16}q0-16 16-16h${LARGEUR_TABLE - 32}q16 0 16 16v30z" fill="${clair}"/>`;
  s += icone('table-2', t.x + 16, t.y + 13, 20, fort) + texte(t.x + 46, t.y + 30, t.id, { taille: 18, poids: 700, couleur: fort, mono: true });
  t.cols.forEach(([nom, type, cle], i) => {
    const y = t.y + 74 + i * 30;
    if (cle) {
      const [c, f] = TONS[cle === 'PK' ? 'ambre' : cle === 'FK' ? 'bleu' : 'violet'];
      s += rect(t.x + 14, y - 15, 30, 20, { fond: c, bord: 'none', rayon: 6 }) + texte(t.x + 29, y - 1, cle, { taille: 11, poids: 800, couleur: f, ancre: 'middle' });
    }
    s += texte(t.x + 54, y, nom, { taille: 16, mono: true, poids: cle === 'PK' ? 700 : 400 });
    s += texte(t.x + LARGEUR_TABLE - 16, y, type, { taille: 13, couleur: C.doux, ancre: 'end' });
  });
  return s;
}

export function modele(titre, sousTitre, tables, liens = []) {
  const parNom = Object.fromEntries(tables.map((t) => [t.id, t]));
  let s = '';
  for (const [a, b, libelle] of liens) {
    const [p, q] = [parNom[a], parNom[b]];
    let points, un, plusieurs;
    if (p.x === q.x) {
      const bas = q.y > p.y;
      const x = p.x + LARGEUR_TABLE / 2;
      points = [[x, bas ? p.y + hauteurTable(p) : p.y], [x, bas ? q.y : q.y + hauteurTable(q)]];
      un = [x + 16, points[0][1] + (bas ? 22 : -10)];
      plusieurs = [x + 16, points[1][1] + (bas ? -10 : 22)];
    } else {
      const droite = q.x > p.x;
      const x1 = droite ? p.x + LARGEUR_TABLE : p.x;
      const x2 = droite ? q.x : q.x + LARGEUR_TABLE;
      const [y1, y2] = [p.y + 23, q.y + 23];
      const milieu = (x1 + x2) / 2;
      points = [[x1, y1], [milieu, y1], [milieu, y2], [x2, y2]];
      un = [x1 + (droite ? 14 : -14), y1 - 9];
      plusieurs = [x2 + (droite ? -14 : 14), y2 - 9];
    }
    s += fleche(points, { sansPointe: true });
    s += texte(un[0], un[1], '1', { taille: 15, poids: 800, couleur: C.vert, ancre: 'middle' });
    s += texte(plusieurs[0], plusieurs[1], libelle ?? 'n', { taille: 15, poids: 800, couleur: C.vert, ancre: 'middle' });
  }
  s += tables.map(table).join('');
  const largeur = Math.max(...tables.map((t) => t.x + LARGEUR_TABLE)) + 60;
  const hauteur = Math.max(...tables.map((t) => t.y + hauteurTable(t))) + 56;
  return toile(Math.max(largeur, 900), hauteur, titre, sousTitre, s);
}
