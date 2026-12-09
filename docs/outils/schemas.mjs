// Architecture, parcours, séquences et autres schémas.
import { C, TONS, carte, etiquette, fleche, icone, rect, sequence, texte, toile, zone } from './dessin.mjs';

function architecture() {
  let s = '';
  s += carte(520, 126, 270, 76, { titre: 'Application web', sous: 'React', nom: 'monitor', ton: 'bleu' });
  s += carte(810, 126, 270, 76, { titre: 'Application mobile', sous: 'Expo', nom: 'smartphone', ton: 'bleu' });
  s += fleche([[655, 202], [655, 226], [800, 226], [800, 250]]) + fleche([[945, 202], [945, 226], [800, 226], [800, 250]]);
  s += carte(620, 252, 360, 84, { titre: 'API Gateway', sous: 'point d’entrée, contrôle d’identité', nom: 'shield-check', plein: true });
  s += carte(1080, 256, 200, 76, { titre: 'Annuaire', sous: 'Eureka', nom: 'compass', ton: 'gris' });
  s += carte(1296, 256, 248, 76, { titre: 'Configuration', sous: 'Config Server', nom: 'settings', ton: 'gris' });
  s += fleche([[980, 294], [1078, 294]]);
  const groupes = [
    ['Comptes et études', 'bleu', 60, [['Comptes', 'FastAPI', 'user-round'], ['Référentiel', 'Spring Boot', 'landmark']]],
    ['Parcours étudiant', 'vert', 570, [['Matières', 'Express', 'library'], ['Inscriptions', 'Express', 'clipboard-check'], ['Paiements', 'Express', 'credit-card'], ['Notifications', 'Express', 'bell']]],
    ['Suivi pédagogique', 'violet', 1080, [['Notes', 'FastAPI', 'trophy'], ['Présences', 'FastAPI', 'user-check'], ['Emploi du temps', 'FastAPI', 'calendar-days'], ['Rapports', 'FastAPI', 'chart-column']]],
  ];
  for (const [titre, ton, x, services] of groupes) {
    s += fleche([[800, 336], [800, 362], [x + 230, 362], [x + 230, 392]]);
    s += zone(x, 394, 460, 420, titre, ton);
    services.forEach(([n, tech, ic], i) => {
      s += carte(x + 20, 446 + i * 90, 420, 76, { titre: n, sous: `${tech}  ·  sa propre base`, nom: ic, ton });
    });
    s += fleche([[x + 230, 816], [x + 230, 880]], { type: 'event', double: true });
  }
  s += rect(60, 882, 1480, 96, { fond: TONS.ambre[0], bord: C.event, rayon: 20 });
  s += icone('radio-tower', 90, 908, 44, TONS.ambre[1]);
  s += texte(152, 926, 'RabbitMQ — le bus d’événements', { taille: 22, poids: 800 });
  s += texte(152, 954, 'Un service annonce ce qui s’est passé ; ceux que cela concerne réagissent.', { taille: 16, couleur: C.doux });
  s += carte(60, 1004, 730, 76, { titre: 'PostgreSQL', sous: 'une base par service, jamais partagée', nom: 'database', ton: 'bleu' });
  s += carte(810, 1004, 730, 76, { titre: 'Prometheus + Grafana', sous: 'mesures, tableaux de bord et alertes', nom: 'activity', ton: 'rose' });
  return toile(1600, 1116, 'Architecture de CampusConnect', 'Traits pleins : requêtes HTTP. Pointillés orange : événements.', s);
}

function contexte() {
  const gens = [['Étudiant', 's’inscrit, paie, consulte', 'graduation-cap', 'bleu'], ['Enseignant', 'note et fait l’appel', 'presentation', 'violet'], ['Administration', 'organise et pilote', 'briefcase', 'ambre']];
  let s = '';
  gens.forEach(([n, sous, ic, ton], i) => {
    s += carte(70, 140 + i * 130, 360, 100, { titre: n, sous, nom: ic, ton });
    s += fleche([[430, 190 + i * 130], [500, 190 + i * 130], [500, 320], [588, 320]]);
  });
  s += carte(590, 252, 420, 136, { titre: 'CampusConnect', sous: 'toute la vie du campus', nom: 'school', plein: true });
  s += fleche([[1010, 320], [1128, 320]]);
  s += carte(1130, 270, 380, 100, { titre: 'Messagerie', sous: 'emails envoyés aux utilisateurs', nom: 'mail', ton: 'gris' });
  return toile(1580, 550, 'Qui utilise CampusConnect', 'Trois profils, une seule application.', s);
}

function parcours() {
  const etapes = [['Créer son compte', 'Visiteur', 'user-plus'], ['Déposer son dossier', 'Visiteur, frais d’étude', 'clipboard-check'], ['Valider le dossier', 'Administration', 'badge-check'], ['Payer l’inscription', 'Frais d’inscription', 'credit-card'],
    ['Espace étudiant ouvert', 'Automatique, avec matricule', 'graduation-cap'], ['Suivre les séances', 'Étudiant', 'calendar-days'], ['Noter et faire l’appel', 'Enseignant', 'user-check'], ['Piloter', 'Administration', 'chart-column']];
  const pos = (i) => (i < 4 ? [60 + i * 385, 150] : [60 + (7 - i) * 385, 370]);
  let s = '';
  etapes.forEach(([n, qui, ic], i) => {
    const [x, y] = pos(i);
    if (i < 7) {
      const [a, b] = pos(i + 1);
      s += y === b ? fleche(a > x ? [[x + 315, y + 70], [a - 4, b + 70]] : [[x, y + 70], [a + 319, b + 70]]) : fleche([[x + 157, y + 140], [a + 157, b - 4]]);
    }
    s += rect(x, y, 315, 140, { ombre: true, rayon: 20 });
    s += rect(x + 20, y + 20, 52, 52, { fond: TONS.vert[0], bord: 'none', rayon: 14 }) + icone(ic, x + 32, y + 32, 28, C.vert);
    s += texte(x + 295, y + 52, String(i + 1).padStart(2, '0'), { taille: 28, poids: 800, couleur: '#c3d5cf', ancre: 'end' });
    s += texte(x + 20, y + 104, n, { taille: 21, poids: 700 }) + texte(x + 20, y + 126, qui, { taille: 15, couleur: C.doux });
  });
  return toile(1590, 560, 'Le parcours d’un étudiant', 'De la création du compte au suivi des résultats.', s);
}

// Qui voit quoi : le visiteur, l'étudiant, l'enseignant et l'administration.
function espaces() {
  const bloc = (x, y, { titre, nom, ton, lignes }) => {
    const [clair, fort] = TONS[ton];
    return rect(x, y, 340, 176, { ombre: true })
      + rect(x + 20, y + 20, 48, 48, { fond: clair, bord: 'none', rayon: 12 }) + icone(nom, x + 31, y + 31, 26, fort)
      + texte(x + 82, y + 51, titre, { taille: 21, poids: 800 })
      + lignes.map((l, i) => texte(x + 22, y + 104 + i * 26, l, { taille: 16, couleur: C.doux })).join('');
  };
  let s = zone(48, 124, 1404, 244, 'Les étudiants s’inscrivent eux-mêmes');
  s += bloc(78, 170, { titre: 'Visiteur', nom: 'globe', ton: 'gris', lignes: ['crée son compte', 'dépose sa candidature', 'paie les frais d’étude'] });
  s += bloc(580, 170, { titre: 'Admis', nom: 'user-check', ton: 'ambre', lignes: ['dossier accepté', 'règle les frais d’inscription', 'campus encore fermé'] });
  s += bloc(1082, 170, { titre: 'Étudiant', nom: 'graduation-cap', ton: 'vert', lignes: ['les matières de sa classe', 'emploi du temps', 'notes et présences'] });
  s += fleche([[418, 258], [574, 258]]) + etiquette(496, 232, 'dossier validé');
  s += fleche([[920, 258], [1076, 258]]) + etiquette(998, 232, 'inscription réglée');
  s += zone(48, 392, 1404, 244, 'Le personnel est créé par l’administration', 'bleu');
  s += bloc(78, 438, { titre: 'Administration', nom: 'shield-check', ton: 'violet', lignes: ['comptes, matières, calendrier', 'dossiers et paiements', 'supervision de tout le campus'] });
  s += bloc(580, 438, { titre: 'Enseignant', nom: 'presentation', ton: 'bleu', lignes: ['ses matières et ses classes', 'appel et notes', 'son emploi du temps'] });
  s += fleche([[418, 526], [574, 526]]) + etiquette(496, 500, 'ouvre le compte');
  return toile(1500, 668, 'Un espace pour chacun', 'Ce que chaque personne voit, et comment elle y accède.', s);
}

function composants() {
  let s = carte(60, 372, 250, 90, { titre: 'API Gateway', sous: 'requêtes HTTP', nom: 'shield-check', plein: true });
  s += zone(400, 130, 780, 570, 'Un service Express ou FastAPI', 'gris');
  s += carte(424, 186, 732, 104, { titre: 'Métier du service', sous: 'schéma · routes · réactions aux événements', nom: 'puzzle', plein: true });
  s += texte(424, 336, 'KIT COMMUN', { taille: 14, poids: 800, couleur: C.doux });
  const blocs = [['HTTP', 'erreurs normalisées', 'globe', 'bleu'], ['Identité', 'jeton JWT et rôles', 'key-round', 'violet'], ['Événements', 'envoi fiable, sans doublon', 'radio-tower', 'ambre'], ['Observabilité', 'santé et métriques', 'activity', 'rose'], ['Annuaire', 'Eureka', 'compass', 'vert'], ['Configuration', 'Config Server', 'settings', 'vert']];
  blocs.forEach(([n, sous, ic, ton], i) => { s += carte(424 + (i % 2) * 372, 356 + Math.floor(i / 2) * 108, 360, 92, { titre: n, sous, nom: ic, ton }); });
  s += fleche([[310, 417], [398, 417]]);
  s += carte(1270, 200, 270, 90, { titre: 'Sa base', sous: 'PostgreSQL', nom: 'database', ton: 'bleu' });
  s += carte(1270, 524, 270, 90, { titre: 'RabbitMQ', sous: 'bus d’événements', nom: 'radio-tower', ton: 'ambre' });
  s += fleche([[1156, 245], [1268, 245]]) + fleche([[1180, 569], [1268, 569]], { type: 'event', double: true });
  return toile(1600, 740, 'Anatomie d’un service', 'Le métier d’un côté, la plomberie partagée de l’autre.', s);
}

function couches(titre, sous, entree, centre, sorties, hauteur = 560) {
  let s = '';
  const colonne = (liste, x) => liste.forEach(([n, st, ic, ton], i) => { s += carte(x, 150 + i * 120, 400, 92, { titre: n, sous: st, nom: ic, ton }); });
  colonne(entree, 60); colonne(centre, 590); colonne(sorties, 1120);
  for (const [liste, x1, x2] of [[entree, 460, 588], [sorties, 990, 1118]]) {
    liste.forEach((_, i) => {
      const y = 196 + i * 120;
      const j = Math.min(i, centre.length - 1);
      s += fleche([[x1, x1 === 460 ? y : 196 + j * 120], [(x1 + x2) / 2, x1 === 460 ? y : 196 + j * 120], [(x1 + x2) / 2, x1 === 460 ? 196 + j * 120 : y], [x2, x1 === 460 ? 196 + j * 120 : y]]);
    });
  }
  return toile(1580, hauteur, titre, sous, s);
}

function evenements() {
  let s = carte(40, 330, 260, 100, { titre: 'Inscriptions', sous: 'publie un événement', nom: 'clipboard-check', ton: 'vert' });
  s += rect(500, 310, 330, 140, { fond: TONS.ambre[0], bord: C.event, rayon: 24 }) + icone('shuffle', 645, 332, 40, TONS.ambre[1]);
  s += texte(665, 404, 'campusconnect.events', { taille: 18, poids: 700, ancre: 'middle', mono: true }) + texte(665, 430, 'exchange « topic »', { taille: 14, couleur: C.doux, ancre: 'middle' });
  s += fleche([[300, 380], [498, 380]], { type: 'event' }) + etiquette(400, 355, 'enrollment.approved', { mono: true });
  [['payment-service.events', 'Paiements', 'prépare les versements', 'credit-card'], ['notification-service.events', 'Notifications', 'prévient l’étudiant', 'bell'], ['reporting-service.events', 'Rapports', 'met à jour les chiffres', 'chart-column']].forEach(([file, n, action, ic], i) => {
    const y = 150 + i * 180;
    s += fleche([[830, 380], [900, 380], [900, y + 50], [958, y + 50]], { type: 'event' });
    s += rect(960, y + 22, 270, 56, { rayon: 12, tirets: true }) + texte(1095, y + 56, file, { taille: 14, mono: true, ancre: 'middle' });
    s += fleche([[1230, y + 50], [1278, y + 50]], { type: 'event' });
    s += carte(1280, y, 300, 100, { titre: n, sous: action, nom: ic, ton: 'violet' });
  });
  return toile(1640, 660, 'Un événement, plusieurs réactions', 'Chaque service intéressé possède sa propre file : le producteur ne les connaît pas.', s);
}

function cycle(titre, sous, noeuds, liens, [largeur, hauteur] = [1500, 560]) {
  let s = '';
  for (const [points, libelle, ou] of liens) s += fleche(points) + etiquette(ou[0], ou[1], libelle, { couleur: C.encre });
  for (const [x, y, n, st, ic, ton] of noeuds) s += carte(x, y, 320, 96, { titre: n, sous: st, nom: ic, ton });
  return toile(largeur, hauteur, titre, sous, s);
}

function identifiants() {
  let s = carte(60, 250, 300, 96, { titre: 'Compte', sous: 'auth', nom: 'user-round', ton: 'bleu' });
  s += carte(60, 430, 300, 96, { titre: 'Matière', sous: 'course', nom: 'library', ton: 'vert' });
  s += carte(640, 340, 300, 96, { titre: 'Inscription', sous: 'enrollment', nom: 'clipboard-check', ton: 'vert' });
  s += carte(640, 140, 300, 96, { titre: 'Étudiant', sous: 'student', nom: 'graduation-cap', ton: 'bleu' });
  s += carte(640, 540, 300, 96, { titre: 'Séance', sous: 'timetable', nom: 'calendar-days', ton: 'violet' });
  [['Versement', 'payment', 'credit-card'], ['Note', 'grade', 'trophy'], ['Présence', 'attendance', 'user-check']].forEach(([n, sous, ic], i) => {
    const y = 220 + i * 120;
    s += carte(1240, y, 300, 96, { titre: n, sous, nom: ic, ton: 'violet' });
    s += fleche([[940, 388], [1000, 388], [1000, y + 48], [1238, y + 48]]) + etiquette(1118, y + 48, ['enrollmentId', 'studentId + courseId', 'studentId + sessionId'][i], { mono: true });
  });
  s += fleche([[360, 280], [420, 280], [420, 188], [638, 188]]) + etiquette(530, 188, 'userId', { mono: true });
  s += fleche([[360, 316], [480, 316], [480, 372], [638, 372]]) + etiquette(560, 372, 'studentId', { mono: true });
  s += fleche([[360, 462], [480, 462], [480, 406], [638, 406]]) + etiquette(560, 406, 'fieldId + levelId', { mono: true });
  s += fleche([[360, 494], [420, 494], [420, 588], [638, 588]]) + etiquette(530, 588, 'courseId', { mono: true });
  return toile(1600, 690, 'Comment les données se relient', 'Aucune clé étrangère entre deux bases : le même identifiant désigne le même objet.', s);
}

function ci() {
  let s = '';
  [['Services Express', 'tests', 'flask-conical'], ['Services FastAPI', 'lint et tests', 'flask-conical'], ['Comptes', 'tests avec PostgreSQL', 'database'], ['Services Java (4)', 'tests et intégration', 'coffee'], ['Interface web', 'construction', 'monitor'], ['Configuration', 'Compose et Prometheus', 'settings']].forEach(([n, sous, ic], i) => {
    const y = 134 + i * 96;
    s += carte(60, y, 420, 78, { titre: n, sous, nom: ic, ton: 'bleu' });
    if (i < 5) s += fleche([[480, y + 39], [600, y + 39], [600, 325], [718, 325]]);
  });
  s += carte(720, 267, 380, 116, { titre: 'Parcours complet', sous: 'toute la pile avec Docker', nom: 'route', plein: true });
  s += fleche([[1100, 325], [1198, 325]]);
  s += carte(1200, 275, 300, 100, { titre: 'Prêt à fusionner', sous: 'main ou develop', nom: 'circle-check', ton: 'vert' });
  return toile(1560, 740, 'Intégration continue', 'Les vérifications rapides d’abord, puis l’application entière.', s);
}

function branches() {
  const ligne = (y, couleur, x1, x2) => `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${couleur}" stroke-width="6" stroke-linecap="round"/>`;
  const point = (x, y, couleur, libelle) => `<circle cx="${x}" cy="${y}" r="13" fill="#fff" stroke="${couleur}" stroke-width="6"/>` + (libelle ? texte(x, y + 44, libelle, { taille: 15, ancre: 'middle', couleur: C.doux }) : '');
  const [v, b, a] = [C.vert, TONS.bleu[1], C.event];
  let s = ligne(180, v, 300, 1440) + ligne(310, b, 380, 1340) + ligne(440, a, 640, 1020);
  s += fleche([[380, 180], [380, 310]]) + fleche([[520, 310], [640, 440]]) + fleche([[1020, 440], [1140, 310]]) + fleche([[1340, 310], [1340, 193]]);
  s += point(300, 180, v, 'version stable') + point(1340, 180, v, 'livraison') + point(520, 310, b) + point(1140, 310, b, 'merge --no-ff') + point(640, 440, a, 'feat') + point(830, 440, a, 'test') + point(1020, 440, a, 'docs');
  [['main', 180, v], ['develop', 310, b], ['feature/…', 440, a]].forEach(([n, y, c]) => { s += rect(60, y - 24, 180, 48, { rayon: 24, bord: c }) + texte(150, y + 6, n, { taille: 18, poids: 700, ancre: 'middle', mono: true, couleur: c }); });
  return toile(1500, 540, 'Le flux de travail', 'Une branche par évolution, intégrée dans develop, puis livrée sur main.', s);
}

const E = 'event';
export default {
  architecture: architecture(), contexte: contexte(), parcours: parcours(), espaces: espaces(), composants: composants(), evenements: evenements(), identifiants: identifiants(), ci: ci(), branches: branches(),
  'composants-auth': couches('auth-service', 'Des routes aux données.',
    [['Routes', 'auth · me · users', 'route', 'bleu']],
    [['Services', 'comptes et visages', 'puzzle', 'vert']],
    [['Données', 'auth_db', 'database', 'bleu'], ['Sécurité', 'Argon2 et JWT', 'lock', 'violet'], ['Reconnaissance', 'OpenCV', 'scan-face', 'rose'], ['Emails et événements', 'SMTP et RabbitMQ', 'send', 'ambre']], 640),
  'composants-student': couches('student-service', 'Une entrée par HTTP, une entrée par événements.',
    [['Contrôleurs REST', 'protégés par JWT et rôles', 'globe', 'bleu'], ['Écouteurs d’événements', 'comptes et inscriptions', 'radio-tower', 'ambre']],
    [['Services métier', 'référentiel académique', 'puzzle', 'vert'], ['StudentProjection', 'liste des étudiants', 'users', 'vert']],
    [['Repositories JPA', 'référentiel', 'layers', 'violet'], ['student_db', 'PostgreSQL', 'database', 'bleu']], 420),
  inscription: sequence('Du dossier à l’inscription', 'Aucun chef d’orchestre : chaque service réagit à l’étape précédente.',
    [['Visiteur', 'user-round', 'bleu'], ['Administration', 'shield-check', 'ambre'], ['Inscriptions', 'clipboard-check', 'vert'], ['Paiements', 'credit-card', 'violet']],
    [[0, 2, 'dépose sa candidature'], [2, 3, 'enrollment.created', E], [0, 3, 'paie les frais d’étude'], [3, 2, 'payment.succeeded', E], [2, 1, 'transmet le dossier'], [1, 2, 'valide le dossier'], [2, 3, 'enrollment.approved', E], [3, 3, 'prépare inscription et tranches'], [0, 3, 'paie les frais d’inscription'], [3, 2, 'payment.succeeded', E], [2, 2, 'inscrit l’étudiant'], [2, 0, 'enrollment.confirmed', E]]),
  'eureka-enregistrement': sequence('Enregistrement dans Eureka', 'Un service Express ou FastAPI parle à Eureka en HTTP, comme le ferait un service Spring.',
    [['Service non Java', 'puzzle', 'vert'], ['Eureka', 'radio-tower', 'ambre'], ['Passerelle', 'shield-check', 'bleu'], ['Autre service', 'puzzle', 'violet']],
    [[0, 1, 'POST /apps/NOM : voici mon adresse'], [0, 1, 'PUT toutes les 15 à 30 s : je suis vivant'], [2, 1, 'GET /apps : qui est là ?'], [1, 2, 'liste des instances (copie locale)'], [2, 0, 'lb://nom : route la requête'], [3, 1, 'même chose pour trouver un service'], [0, 1, 'DELETE à l’arrêt : je pars']]),
  'configuration-demarrage': sequence('Récupération de la configuration', 'Au démarrage, chaque service demande ses réglages au config-server.',
    [['Service', 'puzzle', 'vert'], ['Config Server', 'key-round', 'violet'], ['Dossier configurations', 'layers', 'bleu']],
    [[0, 1, 'GET /nom-du-service/default'], [1, 2, 'lit application.yml'], [1, 2, 'lit nom-du-service.yml'], [2, 1, 'propriétés communes et propres'], [1, 0, 'propertySources, la plus prioritaire d’abord'], [0, 0, 'variables d’environnement : le dernier mot']]),
  'publication-evenement': sequence('De la base à RabbitMQ, puis au consommateur', 'Aucun événement n’est perdu : il est d’abord écrit dans la base du producteur.',
    [['Producteur', 'puzzle', 'vert'], ['RabbitMQ', 'radio-tower', 'ambre'], ['Consommateur', 'puzzle', 'violet'], ['Sa base', 'database', 'bleu']],
    [[0, 0, 'une transaction : changement métier + boîte d’envoi'], [0, 1, 'le relais publie sur l’exchange (confirmé)'], [1, 2, 'file durable du consommateur', E], [2, 3, 'transaction : processed_events + traitement'], [2, 1, 'ack ; après 3 échecs : nack vers la file .dlq']]),
  'jeton-renouvellement': sequence('Renouvellement du jeton d’accès', 'Le jeton de renouvellement ne sert qu’une fois ; un rejeu coupe toutes les sessions.',
    [['Client', 'user-round', 'bleu'], ['auth-service', 'key-round', 'violet'], ['Base auth_db', 'database', 'vert']],
    [[0, 1, 'POST /refresh avec le jeton opaque'], [1, 2, 'cherche son empreinte SHA-256'], [1, 2, 'ancien jeton révoqué, nouveau créé'], [1, 0, 'nouveau jeton d’accès (60 min) et de renouvellement'], [0, 1, 'rejoue l’ancien jeton'], [1, 2, 'révoque toutes les sessions de la personne']]),
  connexion: sequence('Connexion et accès', 'L’identité est contrôlée à l’entrée, puis par chaque service.',
    [['Utilisateur', 'user-round', 'bleu'], ['API Gateway', 'shield-check', 'vert'], ['Comptes', 'key-round', 'violet'], ['Autre service', 'puzzle', 'ambre']],
    [[0, 1, 'email et mot de passe'], [1, 2, 'transmet'], [2, 0, 'jeton d’accès (60 min) et de renouvellement (7 j)'], [0, 1, 'requête avec le jeton'], [1, 1, 'vérifie la signature'], [1, 3, 'transmet'], [3, 3, 'revérifie le jeton et les rôles']]),
  traitement: sequence('Traitement d’un événement', 'Un message reçu deux fois n’agit qu’une fois.',
    [['RabbitMQ', 'radio-tower', 'ambre'], ['Kit', 'package', 'vert'], ['Métier', 'puzzle', 'violet'], ['Base', 'database', 'bleu']],
    [[0, 1, 'message', E], [1, 3, 'ouvre une transaction'], [1, 3, 'déjà traité ? sinon continue'], [1, 2, 'données'], [2, 3, 'mise à jour et événements à envoyer'], [1, 3, 'valide'], [1, 0, 'accusé de réception']]),
  'cycle-inscription': cycle('Cycle de vie d’un dossier', 'Un seul dossier en cours par personne et par année ; un refus permet d’en déposer un nouveau.',
    [[60, 160, 'Brouillon', 'DRAFT', 'file-pen', 'gris'], [580, 160, 'Transmis', 'SUBMITTED', 'clock', 'ambre'], [1100, 160, 'Validé', 'APPROVED', 'badge-check', 'bleu'], [1620, 160, 'Inscrit', 'ENROLLED', 'circle-check', 'vert'], [580, 420, 'Refusé', 'REJECTED', 'circle-x', 'rose'], [1100, 420, 'Annulé', 'CANCELLED', 'circle-x', 'gris']],
    [[[[380, 208], [578, 208]], 'frais d’étude', [479, 208]], [[[900, 208], [1098, 208]], 'validation', [999, 208]], [[[1420, 208], [1618, 208]], 'frais d’inscription', [1519, 208]], [[[740, 256], [740, 418]], 'refus motivé', [740, 338]], [[[1260, 256], [1260, 418]], 'annulation', [1260, 338]], [[[1780, 256], [1780, 468], [1422, 468]], 'par l’administration', [1780, 362]], [[[220, 256], [220, 560], [1200, 560], [1200, 518]], 'retiré par le candidat', [640, 560]]],
    [2000, 640]),
  'cycle-facture': cycle('Cycle de vie d’un versement', 'Annuler une inscription déjà payée ouvre un remboursement, sauf pour les frais d’étude de dossier.',
    [[120, 160, 'À payer', 'PENDING', 'clock', 'ambre'], [1060, 160, 'Payée', 'PAID', 'circle-check', 'vert'], [120, 400, 'Annulée', 'CANCELLED', 'circle-x', 'rose'], [1060, 400, 'À rembourser', 'REFUND_DUE', 'rotate-ccw', 'violet']],
    [[[[440, 208], [1058, 208]], 'paiement', [750, 208]], [[[280, 256], [280, 398]], 'inscription annulée', [280, 328]], [[[1220, 256], [1220, 398]], 'inscription annulée', [1220, 328]]]),
};
