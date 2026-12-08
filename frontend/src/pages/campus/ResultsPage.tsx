import { attendanceApi, gradesApi } from '../../api/campus';
import { EmptyState, ErrorAlert, Loading, PageHeader } from '../../ui';
import { useQuery, useTitle } from '../../ui/hooks';
import { Tag } from './shared';

export function ResultsPage() {
  useTitle('Mes résultats');
  const { data, error, reload } = useQuery('results', async () => {
    const [grades, attendance] = await Promise.all([gradesApi.mine(), attendanceApi.mine()]);
    const courses = new Map<string, { title: string; score?: number; sessions?: number; present?: number }>();
    grades.forEach((g) => courses.set(g.courseId, { title: g.courseTitle, score: g.score }));
    attendance.forEach((a) => courses.set(a.courseId, { title: a.courseTitle, ...courses.get(a.courseId), sessions: a.sessions, present: a.present }));
    const scores = grades.map((g) => g.score);
    return {
      courses: [...courses.entries()],
      average: scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) / 100 : null,
    };
  });
  return (
    <>
      <PageHeader title="Mes résultats">
        {data?.average != null ? `Moyenne générale : ${data.average.toLocaleString('fr-FR')} / 20` : 'Vos notes et votre assiduité, cours par cours.'}
      </PageHeader>
      <ErrorAlert error={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data?.courses.length === 0 && <EmptyState title="Pas encore de résultat">Vos notes apparaîtront dès leur publication.</EmptyState>}
      <ul className="results">
        {data?.courses.map(([id, c]) => (
          <li key={id}>
            <header>
              <h2>{c.title}</h2>
              {c.score !== undefined && (c.score >= 10 ? <Tag tone="good">Validé</Tag> : <Tag tone="wait">Non validé</Tag>)}
            </header>
            <p className="score">{c.score !== undefined ? c.score.toLocaleString('fr-FR') : '—'}<small>/ 20</small></p>
            <div className="gauge" aria-hidden="true"><span style={{ width: `${((c.score ?? 0) / 20) * 100}%` }} /><i /></div>
            {c.sessions ? (
              <div className="presence">
                <span aria-hidden="true">{Array.from({ length: Math.min(c.sessions, 30) }, (_, i) => <b key={i} className={i < (c.present ?? 0) ? 'is-present' : undefined} />)}</span>
                <small>Présent à {c.present} séance{(c.present ?? 0) > 1 ? 's' : ''} sur {c.sessions}</small>
              </div>
            ) : <p className="muted">Aucun appel enregistré</p>}
          </li>
        ))}
      </ul>
    </>
  );
}
