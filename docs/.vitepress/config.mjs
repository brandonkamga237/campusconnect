import { posix } from 'node:path';
import { defineConfig } from 'vitepress';

const DEPOT = 'https://github.com/brandonkamga237/campusconnect';
const services = ['auth', 'student', 'course', 'enrollment', 'payment', 'notification', 'grade', 'attendance', 'timetable', 'reporting'];

// Les liens qui sortent de docs/ (code, contrats…) pointent vers GitHub.
function liensVersGitHub(md) {
  md.core.ruler.push('liens-github', (state) => {
    for (const bloc of state.tokens) {
      for (const jeton of bloc.children ?? []) {
        if (jeton.type !== 'link_open') continue;
        const href = jeton.attrGet('href');
        if (/^([a-z]+:|#|\/)/i.test(href)) continue;
        const cible = posix.join(posix.dirname(state.env.relativePath ?? ''), href);
        if (cible.startsWith('..')) jeton.attrSet('href', `${DEPOT}/blob/main/${cible.slice(3)}`);
      }
    }
  });
}

export default defineConfig({
  lang: 'fr-FR',
  title: 'CampusConnect',
  description: 'Toute la vie du campus au même endroit',
  head: [['link', { rel: 'icon', href: '/logo.svg' }]],
  ignoreDeadLinks: 'localhostLinks',
  srcExclude: ['outils/**'],
  markdown: { config: liensVersGitHub },
  themeConfig: {
    logo: '/logo.svg',
    outline: { level: [2, 3], label: 'Sur cette page' },
    docFooter: { prev: 'Précédent', next: 'Suivant' },
    darkModeSwitchLabel: 'Apparence',
    returnToTopLabel: 'Haut de page',
    sidebarMenuLabel: 'Menu',
    search: { provider: 'local', options: { translations: { button: { buttonText: 'Rechercher', buttonAriaLabel: 'Rechercher' }, modal: { noResultsText: 'Aucun résultat', resetButtonTitle: 'Effacer', footer: { selectText: 'ouvrir', navigateText: 'naviguer', closeText: 'fermer' } } } } },
    nav: [
      { text: 'Présentation', link: '/presentation' },
      { text: 'Installation', link: '/installation/README' },
      { text: 'Architecture', link: '/architecture/README' },
      { text: 'Données', link: '/donnees/README' },
      { text: 'API', link: '/api' },
    ],
    sidebar: [
      { text: 'Découvrir', items: [{ text: 'Présentation', link: '/presentation' }, { text: 'Candidature et inscription', link: '/candidature' }, { text: 'Démonstration', link: '/demonstration' }] },
      { text: 'Installation', collapsed: false, items: [
        { text: 'Choisir son mode', link: '/installation/README' },
        { text: 'Docker Compose', link: '/installation/docker-compose' },
        { text: 'Développement local', link: '/installation/developpement-local' },
        { text: 'Un seul service', link: '/installation/un-seul-service' },
        { text: 'Application mobile', link: '/installation/application-mobile' },
        { text: 'Supervision', link: '/installation/supervision' },
        { text: 'Dépannage', link: '/installation/depannage' },
      ] },
      { text: 'Architecture', collapsed: false, items: [
        { text: 'Vue d’ensemble', link: '/architecture/README' },
        { text: 'Composants', link: '/architecture/composants' },
        { text: 'Événements', link: '/architecture/evenements' },
        { text: 'Sécurité', link: '/architecture/securite' },
        { text: 'Choix et limites', link: '/architecture/decisions-et-limites' },
      ] },
      { text: 'Données', collapsed: true, items: [{ text: 'Vue d’ensemble', link: '/donnees/README' }, ...services.map((s) => ({ text: `${s}-service`, link: `/donnees/${s}-service` }))] },
      { text: 'Référence', items: [{ text: 'API', link: '/api' }, { text: 'Tests et CI', link: '/tests-et-ci' }, { text: 'Contribuer', link: '/contribuer' }] },
    ],
  },
});
