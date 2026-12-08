import { ArrowRight, CalendarDays, CreditCard, GraduationCap, LogIn, Trophy } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router';
import { FACULTIES, PHOTO_CREDITS, UNIVERSITY } from '../university';

// Le site de l'université : il parle de l'établissement à ceux qui le découvrent. La plateforme
// de scolarité n'y est qu'un accès (« Mon espace »).

const REASONS = [
  { title: 'Chaque étudiant est suivi', text: 'Présences et notes sont tenues matière par matière : une difficulté se voit tôt.' },
  { title: 'Une évaluation sur toute l’année', text: 'Le contrôle continu compte pour 30 %, la session normale pour 70 %. Deux semestres, des crédits clairs.' },
  { title: 'Un calendrier connu à l’avance', text: 'Les séances, leurs horaires et leurs salles sont fixés pour tout le semestre.' },
  { title: 'Une pension en deux tranches', text: 'Chacune avec son échéance, annoncée dès le début de l’année.' },
];

const ADMISSION = [
  { title: 'Créez votre compte', text: 'Un email et un mot de passe suffisent.' },
  { title: 'Déposez votre candidature', text: 'Identité, CNI, dernier diplôme et son justificatif, filière souhaitée ; puis les frais d’étude de dossier.' },
  { title: 'Confirmez votre inscription', text: 'Une fois le dossier accepté, les frais d’inscription ouvrent votre espace étudiant.' },
];

const FAQ = [
  { question: 'Comment déposer une candidature ?', answer: 'Créez un compte, puis remplissez votre dossier : identité, numéro de CNI, dernier diplôme avec son justificatif et filière souhaitée. Le niveau d’entrée dépend de votre diplôme. Le dossier est transmis dès le paiement des frais d’étude (2 000 FCFA).' },
  { question: 'Que se passe-t-il après le dépôt du dossier ?', answer: 'L’administration étudie votre dossier. S’il est accepté, les frais d’inscription ouvrent votre espace étudiant ; la pension se règle ensuite en deux tranches, chacune avant son échéance et au plus tôt 30 jours après votre inscription.' },
  { question: 'Comment accéder à mon emploi du temps et à mes notes ?', answer: 'Connectez-vous à Mon espace avec votre compte étudiant. Vous y retrouverez les services de scolarité, dont l’emploi du temps et les notes.' },
  { question: 'Je suis déjà étudiant : dois-je créer un compte ?', answer: 'Si vous avez déjà un compte, utilisez Mon espace pour vous connecter. Sinon, vous pouvez créer un compte depuis la page de candidature.' },
];

const SERVICES = [
  { label: 'Inscriptions', icon: GraduationCap },
  { label: 'Emploi du temps', icon: CalendarDays },
  { label: 'Notes', icon: Trophy },
  { label: 'Paiements', icon: CreditCard },
];

function Brand() {
  return (
    <span className="uni-brand">
      <span aria-hidden="true">{UNIVERSITY.initials}</span>
      <strong>{UNIVERSITY.name}<small>{UNIVERSITY.motto}</small></strong>
    </span>
  );
}

export function LandingPage() {
  useEffect(() => {
    document.title = UNIVERSITY.name;
  }, []);
  return (
    <div className="uni">
      <a className="skip-link" href="#contenu">Aller au contenu</a>
      <header className="uni-nav">
        <Link to="/" aria-label={`${UNIVERSITY.name}, accueil`}><Brand /></Link>
        <nav aria-label="Rubriques">
          <a href="#formations">Formations</a>
          <a href="#pourquoi">Pourquoi nous</a>
          <a href="#campus">Vie de campus</a>
          <a href="#admission">Admission</a>
          <a href="#faq">FAQ</a>
        </nav>
        <Link to="/login" className="uni-signin"><LogIn aria-hidden="true" />Mon espace</Link>
      </header>

      <main id="contenu">
        <section className="uni-hero">
          <img src="/campus/salle.webp" alt="Des étudiants enthousiastes en salle de cours" width={1920} height={1372} />
          <div>
            <h1>Apprendre ensemble, construire la suite.</h1>
            <p>Informatique, réseaux et gestion : des études où chaque étudiant compte, de la première année au diplôme.</p>
            <p className="uni-actions">
              <a href="#formations" className="btn btn-lg uni-btn-light">Découvrir nos formations</a>
              <Link to="/register" className="btn btn-lg btn-sun">Candidater<ArrowRight aria-hidden="true" /></Link>
            </p>
          </div>
        </section>

        <section id="formations" className="uni-section" aria-labelledby="t-formations">
          <h2 id="t-formations">Nos formations</h2>
          {FACULTIES.map((faculty) => (
            <div key={faculty.name} className="uni-faculty">
              <h3>{faculty.name}</h3>
              <ul>
                {faculty.programmes.map((p) => (
                  <li key={p.name}>
                    <p className="uni-degrees">{p.degrees}</p>
                    <h4>{p.name}</h4>
                    <p>{p.text}</p>
                    {p.subjects.length > 0 && <p className="uni-subjects">Au programme : {p.subjects.join(', ').toLowerCase()}.</p>}
                    <Link to="/register">Candidater<span className="sr-only"> en {p.name}</span><ArrowRight aria-hidden="true" /></Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section id="pourquoi" className="uni-why" aria-labelledby="t-pourquoi">
          <img src="/campus/etudiant.webp" alt="Un étudiant souriant en salle informatique" width={1280} height={915} loading="lazy" />
          <div>
            <h2 id="t-pourquoi">Pourquoi nous choisir</h2>
            <dl>
              {REASONS.map((r) => <div key={r.title}><dt>{r.title}</dt><dd>{r.text}</dd></div>)}
            </dl>
          </div>
        </section>

        <section id="campus" className="uni-section" aria-labelledby="t-campus">
          <h2 id="t-campus">La vie de campus</h2>
          <p className="uni-lead">On y vient pour les cours, on y reste pour les projets menés à plusieurs, les clubs et les amitiés.</p>
          <div className="uni-gallery">
            <img src="/campus/campus.webp" alt="Un groupe d’étudiants réunis sous les arbres du campus" width={1400} height={1050} loading="lazy" />
            <img src="/campus/groupe.webp" alt="Des étudiants participant ensemble à un jeu de piste" width={1280} height={915} loading="lazy" />
          </div>
        </section>

        <section id="admission" className="uni-section uni-admission" aria-labelledby="t-admission">
          <h2 id="t-admission">Rejoindre l’université</h2>
          <ol>
            {ADMISSION.map((s) => <li key={s.title}><h3>{s.title}</h3><p>{s.text}</p></li>)}
          </ol>
          <Link to="/register" className="btn btn-lg btn-primary">Candidater<ArrowRight aria-hidden="true" /></Link>
        </section>

        <section className="uni-services" aria-labelledby="t-services">
          <div>
            <h2 id="t-services">Déjà des nôtres ?</h2>
            <p>Toutes vos démarches se font sur votre espace étudiant.</p>
          </div>
          <ul>
            {SERVICES.map(({ label, icon: Icon }) => <li key={label}><Link to="/login"><Icon aria-hidden="true" />{label}</Link></li>)}
          </ul>
        </section>

        <section id="faq" className="uni-section uni-faq" aria-labelledby="t-faq">
          <h2 id="t-faq">Questions fréquentes</h2>
          <p className="uni-lead">Les réponses aux premières questions sur l’admission et la vie étudiante.</p>
          <div className="uni-faq-list">
            {FAQ.map(({ question, answer }) => (
              <details key={question}>
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="uni-footer">
        <div className="uni-footer-main">
          <div className="uni-footer-about">
            <Link to="/" aria-label={`${UNIVERSITY.name}, accueil`}><Brand /></Link>
            <p>Retrouvez les informations sur les formations, l’admission et la vie étudiante.</p>
          </div>
          <nav aria-label="Découvrir l’université">
            <h2>Découvrir</h2>
            <a href="#formations">Formations</a>
            <a href="#pourquoi">Pourquoi nous</a>
            <a href="#campus">Vie de campus</a>
            <a href="#admission">Admission</a>
            <a href="#faq">Questions fréquentes</a>
          </nav>
          <nav aria-label="Services aux étudiants">
            <h2>Services étudiants</h2>
            <Link to="/register">Candidater</Link>
            <Link to="/login">Mon espace</Link>
          </nav>
        </div>
        <div className="uni-footer-bottom">
          <p>Site de démonstration. Services numériques assurés par CampusConnect.</p>
          <p className="uni-photo-credits">
            Photos d’illustration (Wikimedia Commons,{' '}
            <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr">CC BY-SA 4.0</a>, redimensionnées) :{' '}
            {PHOTO_CREDITS.map((c, i) => <span key={c.url}>{i > 0 && ', '}<a href={c.url}>{c.author}</a></span>)}.
          </p>
        </div>
      </footer>
    </div>
  );
}
