// Ajoute à chaque page les onglets, le fil d'Ariane et les liens précédent/suivant (aperçu GitHub et VS Code).
// Usage : npm run navigation   (relancer après avoir ajouté ou renommé une page)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { posix } from 'node:path';

const services = ['auth', 'student', 'course', 'enrollment', 'payment', 'notification', 'grade', 'attendance', 'timetable', 'reporting'];
const sections = [
  ['Présentation', [['presentation.md', 'Présentation'], ['candidature.md', 'Candidature']]],
  ['Installation', [['installation/README.md', 'Choisir'], ['installation/docker-compose.md', 'Docker Compose'], ['installation/developpement-local.md', 'Développement local'], ['installation/un-seul-service.md', 'Un seul service'], ['installation/application-mobile.md', 'Mobile'], ['installation/supervision.md', 'Supervision'], ['installation/depannage.md', 'Dépannage']]],
  ['Architecture', [['architecture/README.md', 'Vue d’ensemble'], ['architecture/composants.md', 'Composants'], ['architecture/evenements.md', 'Événements'], ['architecture/securite.md', 'Sécurité'], ['architecture/decisions-et-limites.md', 'Choix et limites']]],
  ['Données', [['donnees/README.md', 'Vue d’ensemble'], ...services.map((s) => [`donnees/${s}-service.md`, s])]],
  ['API', [['api.md', 'API']]],
  ['Démonstration', [['demonstration.md', 'Démonstration']]],
  ['Tests', [['tests-et-ci.md', 'Tests et CI']]],
  ['Contribuer', [['contribuer.md', 'Contribuer']]],
];
const ordre = [['README.md', 'Sommaire'], ...sections.flatMap(([, pages]) => pages)];

const lien = (depuis, vers) => posix.relative(posix.dirname(depuis), vers) || posix.basename(vers);

function haut(page) {
  const section = sections.find(([, pages]) => pages.some(([p]) => p === page));
  const onglet = (titre, cible, actif) => (actif ? `**${titre}**` : `[${titre}](${lien(page, cible)})`);
  const onglets = [onglet('Accueil', '../README.md'), onglet('Sommaire', 'README.md', page === 'README.md'),
    ...sections.map((s) => onglet(s[0], s[1][0][0], s === section))];

  const fil = [`[CampusConnect](${lien(page, '../README.md')})`];
  if (page === 'README.md') fil.push('Documentation');
  else {
    fil.push(`[Documentation](${lien(page, 'README.md')})`);
    const [titre, pages] = section;
    const titrePage = pages.find(([p]) => p === page)[1];
    if (pages.length === 1) fil.push(titre);
    else fil.push(`[${titre}](${lien(page, pages[0][0])})`, titrePage);
  }

  let bloc = `| ${onglets.join(' | ')} |\n|${onglets.map(() => ':---:').join('|')}|\n\n${fil.join(' › ')}`;
  if (section && section[1].length > 1) {
    bloc += `\n\n<sub>${section[0].toUpperCase()}</sub> &nbsp; ${section[1].map(([p, t]) => onglet(t, p, p === page)).join(' · ')}`;
  }
  return bloc;
}

function bas(page) {
  const i = ordre.findIndex(([p]) => p === page);
  const liens = [];
  if (i > 0) liens.push(`[← ${ordre[i - 1][1]}](${lien(page, ordre[i - 1][0])})`);
  liens.push(`[↑ Haut de page](#)`);
  if (page !== 'README.md') liens.push(`[Sommaire](${lien(page, 'README.md')})`);
  if (i < ordre.length - 1) liens.push(`[${ordre[i + 1][1]} →](${lien(page, ordre[i + 1][0])})`);
  return `---\n\n${liens.join(' &nbsp;·&nbsp; ')}`;
}

const bloc = (nom, contenu) => `<!-- ${nom} -->\n<div class="nav-md">\n\n${contenu}\n\n</div>\n<!-- /${nom} -->`;
const retirer = (texte) => texte.replace(/<!-- (nav-haut|nav-bas) -->[\s\S]*?<!-- \/\1 -->\n*/g, '');

for (const [page] of ordre) {
  if (!existsSync(page)) throw new Error(`Page absente : ${page}`);
  const corps = retirer(readFileSync(page, 'utf8')).trim();
  writeFileSync(page, `${bloc('nav-haut', haut(page))}\n\n${corps}\n\n${bloc('nav-bas', bas(page))}\n`);
}

// Les README des dossiers de code ont aussi un chemin de retour.
const racine = ['authservice', 'student-service', 'course-service', 'enrollment-service', 'payment-service', 'notification-service', 'grade-service', 'attendance-service', 'timetable-service', 'reporting-service', 'api-gateway', 'config-server', 'discovery-server', 'frontend', 'mobile'];
for (const dossier of racine) {
  const page = `../${dossier}/README.md`;
  if (!existsSync(page)) continue;
  const corps = retirer(readFileSync(page, 'utf8')).trim();
  writeFileSync(page, `${bloc('nav-haut', '[← Accueil](../README.md) &nbsp;·&nbsp; [Documentation](../docs/README.md) &nbsp;·&nbsp; [Architecture](../docs/architecture/README.md) &nbsp;·&nbsp; [API](../docs/api.md)')}\n\n${corps}\n`);
}
console.log(`Navigation ajoutée à ${ordre.length} pages.`);
