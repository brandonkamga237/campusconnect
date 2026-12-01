import { ArrowRight, BookOpen, Building2, Landmark, ScanFace, ShieldCheck, UserPlus } from 'lucide-react';
import { Link } from 'react-router';
import { cyclesApi, departmentsApi, facultiesApi, fieldsApi, levelsApi } from '../api/academic';
import { authApi } from '../api/auth';
import { useAuth } from '../auth/useAuth';
import { Code, ErrorAlert, Loading, RoleBadge } from '../ui';
import { ALL_ROLES, formatDateTime, plural, ROLE_LABELS } from '../ui/format';
import { useQuery, useTitle } from '../ui/hooks';
import { Seats } from '../ui/Seats';

export function DashboardPage() {
  useTitle('Tableau de bord');
  const { user, isAdmin } = useAuth();
  const me = useQuery('me', authApi.me);

  return (
    <>
      <section className="hero">
        <div>
          <h1>Bonjour</h1>
          <p className="hero-email">{user?.email}</p>
          <div className="badges">{user?.roles.map((r) => <RoleBadge key={r} role={r} />)}</div>
          {me.data && <p className="hero-meta">Dernière connexion : {formatDateTime(me.data.lastLoginAt)}</p>}
        </div>
        <Seats rows={10} lit={5} />
      </section>

      <Structure />

      <div className="columns">
        <CycleLadder />
        {isAdmin ? <Accounts /> : <Security faceEnrolled={me.data?.faceEnrolled} />}
      </div>
    </>
  );
}

// Seul le total nous intéresse : une page d'un élément suffit.
const total = async (list: Promise<{ page: { totalElements: number } }>) => (await list).page.totalElements;

function Structure() {
  const counts = useQuery('counts', async () => {
    const [faculties, departments, fields] = await Promise.all([
      total(facultiesApi.list({ size: 1 })),
      total(departmentsApi.list({ size: 1 })),
      total(fieldsApi.list({ size: 1 })),
    ]);
    return { faculties, departments, fields };
  });
  if (counts.error) return <ErrorAlert error={counts.error} onRetry={counts.reload} />;

  const tiles = [
    { to: '/faculties', label: 'Facultés', value: counts.data?.faculties, icon: Landmark },
    { to: '/departments', label: 'Départements', value: counts.data?.departments, icon: Building2 },
    { to: '/fields', label: 'Filières', value: counts.data?.fields, icon: BookOpen },
  ];
  return (
    <div className="tiles">
      {tiles.map(({ to, label, value, icon: Icon }) => (
        <Link key={to} to={to} className="tile">
          <Icon aria-hidden="true" />
          <strong>{value ?? '…'}</strong>
          <span>{label}</span>
          <ArrowRight aria-hidden="true" className="tile-arrow" />
        </Link>
      ))}
    </div>
  );
}

function CycleLadder() {
  const { data, error, reload } = useQuery('ladder', async () => {
    const [cycles, levels] = await Promise.all([cyclesApi.list('ACTIVE'), levelsApi.list()]);
    return cycles
      .map((cycle) => ({ cycle, levels: levels.filter((l) => l.academicCycle.id === cycle.id) }));
  });
  return (
    <section className="card">
      <header className="card-header"><h2>Cycles ouverts</h2><Link to="/cycles">Voir tout</Link></header>
      <ErrorAlert error={error} onRetry={reload} />
      {!data && !error && <Loading />}
      <ul className="ladder">
        {data?.map(({ cycle, levels }) => (
          <li key={cycle.id}>
            <span><strong>{cycle.name}</strong><small>{levels.length > 1 ? `${levels.length} niveaux` : plural(levels.length, 'niveau')}</small></span>
            <span className="ladder-levels">{levels.map((l) => <Code key={l.id}>{l.code}</Code>)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Accounts() {
  const { data, error, reload } = useQuery('accounts', async () => {
    const [recent, ...byRole] = await Promise.all([
      authApi.users({ size: 5 }),
      ...ALL_ROLES.map((role) => total(authApi.users({ role, size: 1 }))),
    ]);
    return { recent, byRole };
  });
  return (
    <section className="card">
      <header className="card-header"><h2>Comptes</h2><Link to="/users">Gérer</Link></header>
      <ErrorAlert error={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data && (
        <>
          <dl className="role-counts">
            {ALL_ROLES.map((role, i) => (
              <div key={role}><dt>{ROLE_LABELS[role]}</dt><dd>{data.byRole[i]}</dd></div>
            ))}
          </dl>
          <h3 className="subtitle"><UserPlus aria-hidden="true" />Derniers inscrits</h3>
          <ul className="simple-list">
            {data.recent.content.map((u) => (
              <li key={u.id}>
                <span className="ellipsis">{u.email}</span>
                <small>{u.emailVerified ? formatDateTime(u.createdAt) : 'Email à confirmer'}</small>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Security({ faceEnrolled }: { faceEnrolled: boolean | undefined }) {
  return (
    <section className="card">
      <header className="card-header"><h2>Connexion par visage</h2></header>
      {faceEnrolled === undefined ? <Loading /> : faceEnrolled ? (
        <p className="prompt"><ShieldCheck aria-hidden="true" /><span>Votre visage est enregistré. Vous pouvez vous connecter sans mot de passe.</span></p>
      ) : (
        <p className="prompt"><ScanFace aria-hidden="true" /><span>Enregistrez votre visage pour vous connecter sans taper votre mot de passe.</span></p>
      )}
      <Link className="btn btn-secondary" to="/account">{faceEnrolled ? 'Gérer mes captures' : 'Enregistrer mon visage'}</Link>
    </section>
  );
}
