import { ArrowRight, Check } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useTitle } from '../ui/hooks';
import { Logo, Seats } from '../ui/Seats';

/** Une capture réelle de l'application, présentée dans une fenêtre ou un téléphone. */
function Window({ src, alt, eager = false }: { src: string; alt: string; eager?: boolean }) {
  return (
    <figure className="window">
      <span className="window-bar" aria-hidden="true"><i /><i /><i /></span>
      <img src={`/apercu/${src}.webp`} alt={alt} width={1360} height={850} loading={eager ? 'eager' : 'lazy'} />
    </figure>
  );
}

function Phone({ src, alt }: { src: string; alt: string }) {
  return (
    <figure className="phone">
      <img src={`/apercu/${src}.webp`} alt={alt} width={390} height={800} loading="lazy" />
    </figure>
  );
}

const SEMESTER = [
  { when: 'Avant la rentrée', title: 'Déposez votre dossier en ligne', image: 'candidat', alt: 'Les étapes d’une inscription',
    text: 'Créez votre compte, choisissez votre filière et votre niveau, envoyez le dossier. Vous suivez chaque étape jusqu’à la réponse de l’administration, sans vous déplacer.' },
  { when: 'Dossier accepté', title: 'Réglez, le campus s’ouvre', image: 'paiements', alt: 'Frais d’inscription et tranches de la pension',
    text: 'Les frais d’inscription et la première tranche vous ouvrent tout : matières, emploi du temps, notes. La seconde tranche se règle plus tard.' },
  { when: 'Chaque semaine', title: 'Ne cherchez plus votre salle', image: 'emploi', alt: 'Emploi du temps de la semaine',
    text: 'Les cours de votre classe sont au calendrier, avec leur date, leur heure et leur salle. Une séance annulée se voit tout de suite.' },
  { when: 'Fin de semestre', title: 'Vos résultats, sans attendre', image: 'resultats', alt: 'Relevé de notes par semestre',
    text: 'Contrôle continu, examen, crédits validés et assiduité : votre relevé se remplit dès que les enseignants publient.' },
];

const ROLES = [
  { key: 'etudiant', name: 'Étudiant', image: 'accueil', title: 'Tout ce qui vous attend, en arrivant',
    points: ['La prochaine séance et sa salle', 'Les matières de votre classe', 'Ce qu’il reste à payer et les dernières notes'] },
  { key: 'enseignant', name: 'Enseignant', image: 'enseignant', title: 'Vos classes, sans feuilles volantes',
    points: ['Un compte ouvert par l’administration, un espace à part', 'L’appel de la séance du jour en quelques clics', 'La liste de chaque classe et le suivi de chaque étudiant', 'Les notes publiées aux étudiants concernés'] },
  { key: 'administration', name: 'Administration', image: 'admin', title: 'Le campus d’un seul regard',
    points: ['Les dossiers à valider', 'Les encaissements, tranche par tranche', 'Les filières, les matières, les enseignants et le calendrier'] },
];

export function LandingPage() {
  useTitle('Votre place est ici');
  const [role, setRole] = useState(ROLES[0]);
  return (
    <div className="landing">
      <a className="skip-link" href="#contenu">Aller au contenu</a>
      <header className="landing-nav">
        <Link to="/" aria-label="CampusConnect, accueil"><Logo /></Link>
        <nav aria-label="Sections">
          <a href="#semestre">Le semestre</a>
          <a href="#profils">Pour qui</a>
        </nav>
        <div className="landing-nav-actions">
          <Link to="/login" className="landing-signin">Se connecter</Link>
          <Link to="/register" className="btn btn-sun">Créer mon compte</Link>
        </div>
      </header>

      <main id="contenu">
        <section className="landing-hero">
          <Seats rows={16} lit={22} className="landing-amphi" />
          <div className="landing-pitch">
            <h1>Votre place<br />est ici.</h1>
            <p>Inscription, frais, emploi du temps, notes : toute votre année universitaire tient dans un seul compte.</p>
            <div className="landing-cta">
              <Link to="/register" className="btn btn-sun btn-lg">Créer mon compte<ArrowRight aria-hidden="true" /></Link>
              <Link to="/login" className="landing-signin">J’ai déjà un compte</Link>
            </div>
          </div>
          <div className="landing-stage">
            <Window src="accueil" alt="Tableau de bord d’un étudiant" eager />
            <Phone src="mobile" alt="CampusConnect sur téléphone" />
          </div>
        </section>

        <section id="semestre" className="landing-semester">
          <h2>Un semestre, du premier clic au dernier résultat</h2>
          <ol>
            {SEMESTER.map((step) => (
              <li key={step.title}>
                <div className="semester-text">
                  <p className="semester-when">{step.when}</p>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </div>
                <Window src={step.image} alt={step.alt} />
              </li>
            ))}
          </ol>
        </section>

        <section id="profils" className="landing-roles">
          <h2>Un campus, trois points de vue</h2>
          <div className="role-switch" role="tablist" aria-label="Profils">
            {ROLES.map((r) => (
              <button key={r.key} type="button" role="tab" id={`onglet-${r.key}`} aria-selected={role === r}
                aria-controls="panneau-profil" onClick={() => setRole(r)}>{r.name}</button>
            ))}
          </div>
          <div id="panneau-profil" role="tabpanel" aria-labelledby={`onglet-${role.key}`} className="role-panel">
            <div>
              <h3>{role.title}</h3>
              <ul>{role.points.map((p) => <li key={p}><Check aria-hidden="true" />{p}</li>)}</ul>
            </div>
            <Window src={role.image} alt={`Écran ${role.name.toLowerCase()}`} />
          </div>
        </section>

        <section className="landing-end">
          <Seats rows={9} lit={1} className="landing-end-seats" />
          <h2>Il reste une place pour vous.</h2>
          <Link to="/register" className="btn btn-sun btn-lg">Créer mon compte<ArrowRight aria-hidden="true" /></Link>
        </section>
      </main>

      <footer className="landing-footer">
        <Logo />
        <p>La plateforme de votre vie universitaire.</p>
        <nav aria-label="Compte"><Link to="/login">Se connecter</Link><Link to="/register">Créer un compte</Link></nav>
      </footer>
    </div>
  );
}
