import { ArrowRight, Plus } from 'lucide-react';
import { Link } from 'react-router';
import { useTitle } from '../ui/hooks';
import { Logo, Seats } from '../ui/Seats';

// La page s'adresse à l'étudiant : ce qui l'agace aujourd'hui, ce qui change pour lui, et comment commencer.

const PAINS = [
  { pain: 'La file devant la scolarité', fix: 'Tu déposes ton dossier d’où tu es, et tu suis sa réponse.' },
  { pain: '« Je suis inscrit, oui ou non ? »', fix: 'C’est écrit noir sur blanc : dossier reçu, accepté, payé, inscrit.' },
  { pain: 'Vingt minutes à chercher la salle', fix: 'Le jour, l’heure, la salle : ta semaine est à jour, annulations comprises.' },
  { pain: 'Courir après ses notes', fix: 'Dès qu’un enseignant les publie, elles sont chez toi et tu es prévenu.' },
];

const GAINS = [
  { title: 'Ta pension, sans reçu à perdre', image: 'paiements', width: 716, height: 1026, alt: 'Frais d’inscription et tranches de la pension sur téléphone',
    text: 'Deux tranches, payées par Mobile Money ou par carte. Chaque versement garde son reçu.' },
  { title: 'Ton prochain cours, d’un coup d’œil', image: 'seance', width: 716, height: 572, alt: 'La prochaine séance, son heure et sa salle',
    text: 'Tu ouvres l’application, tu sais où aller.' },
  { title: 'Tes résultats, matière par matière', image: 'note', width: 716, height: 588, alt: 'Note d’une matière avec contrôle continu, examen et présences',
    text: 'Contrôle continu, examen, crédits validés et présences.' },
];

const STEPS = [
  { title: 'Crée ton compte', text: 'Un email et un mot de passe. C’est gratuit.' },
  { title: 'Dépose ton dossier', text: 'Ta filière, ton niveau, ton dernier diplôme. Il est examiné puis validé.' },
  { title: 'Paie et entre', text: 'Frais d’inscription et première tranche : tout ton semestre s’ouvre.' },
];

const QUESTIONS = [
  { q: 'Est-ce que je dois choisir mes cours un par un ?', a: 'Non. Ta filière et ton niveau suffisent : toutes les matières de ta classe sont déjà là.' },
  { q: 'Créer un compte, c’est payant ?', a: 'Non. Tu ne paies qu’une fois ton dossier accepté. Les montants sont affichés dans ton espace.' },
  { q: 'Je dois payer toute la pension d’un coup ?', a: 'Non. Elle se règle en deux tranches. La première, avec les frais d’inscription, t’ouvre le campus.' },
  { q: 'Je n’ai ni Mobile Money ni carte.', a: 'Tu paies au guichet. Dès que ton versement est enregistré, ton espace se met à jour.' },
  { q: 'Et si mon dossier est refusé ?', a: 'Tu reçois le motif et tu peux en déposer un nouveau.' },
  { q: 'Ça marche sur mon téléphone ?', a: 'Oui, dans ton navigateur, sans rien installer.' },
];

export function LandingPage() {
  useTitle('Ta place est en cours, pas dans la file');
  return (
    <div className="landing">
      <a className="skip-link" href="#contenu">Aller au contenu</a>
      <header className="landing-nav">
        <Link to="/" aria-label="CampusConnect, accueil"><Logo /></Link>
        <Link to="/login" className="landing-signin">Se connecter</Link>
      </header>

      <main id="contenu">
        <section className="landing-hero">
          <Seats rows={16} lit={22} className="landing-amphi" />
          <div className="landing-pitch">
            <h1>Ta place est en cours, <em>pas dans la file.</em></h1>
            <p>Inscription, pension, emploi du temps, notes : toute ton année universitaire, depuis ton téléphone.</p>
            <Link to="/register" className="btn btn-sun btn-lg">Créer mon compte<ArrowRight aria-hidden="true" /></Link>
          </div>
          <figure className="phone">
            <img src="/apercu/mobile.webp" alt="L’accueil d’un étudiant sur téléphone" width={780} height={1600} />
          </figure>
        </section>

        <section className="landing-pains" aria-labelledby="galeres">
          <h2 id="galeres">Les galères que tu connais déjà</h2>
          <ul>
            {PAINS.map((p) => (
              <li key={p.pain}>
                <h3>{p.pain}</h3>
                <ArrowRight aria-hidden="true" />
                <p>{p.fix}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="landing-gains" aria-labelledby="gains">
          <h2 id="gains">Ce que ça change pour toi</h2>
          <ul>
            {GAINS.map((g) => (
              <li key={g.title}>
                <h3>{g.title}</h3>
                <p>{g.text}</p>
                <img src={`/apercu/${g.image}.webp`} alt={g.alt} width={g.width} height={g.height} loading="lazy" />
              </li>
            ))}
          </ul>
        </section>

        <section className="landing-steps" aria-labelledby="commencer">
          <h2 id="commencer">Trois étapes, et tu y es</h2>
          <ol>
            {STEPS.map((s) => <li key={s.title}><h3>{s.title}</h3><p>{s.text}</p></li>)}
          </ol>
        </section>

        <section className="landing-faq" aria-labelledby="questions">
          <h2 id="questions">Tu te demandes peut-être</h2>
          <div>
            {QUESTIONS.map((item) => (
              <details key={item.q}>
                <summary>{item.q}<Plus aria-hidden="true" /></summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="landing-end">
          <Seats rows={9} lit={1} className="landing-end-seats" />
          <h2>Il reste une place pour toi.</h2>
          <Link to="/register" className="btn btn-sun btn-lg">Créer mon compte<ArrowRight aria-hidden="true" /></Link>
        </section>
      </main>

      <footer className="landing-footer">
        <Logo />
        <p>La plateforme de ta vie universitaire.</p>
        <nav aria-label="Compte"><Link to="/login">Se connecter</Link><Link to="/register">Créer un compte</Link></nav>
      </footer>
    </div>
  );
}
