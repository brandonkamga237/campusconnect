import { attendanceApi, gradesApi, type Transcript } from '../../api/campus';
import { EmptyState, ErrorAlert, Loading, PageHeader } from '../../ui';
import { useQuery, useTitle } from '../../ui/hooks';
import { Tag } from './shared';

/** Moyenne pondérée par les crédits, et crédits validés (note finale d'au moins 10). */
function totals(subjects: Transcript[]) {
  const graded = subjects.filter((s) => s.final !== null);
  const weight = graded.reduce((sum, s) => sum + s.credits, 0);
  return {
    average: weight ? Math.round((graded.reduce((sum, s) => sum + s.final! * s.credits, 0) / weight) * 100) / 100 : null,
    earned: graded.filter((s) => s.final! >= 10).reduce((sum, s) => sum + s.credits, 0),
    total: subjects.reduce((sum, s) => sum + s.credits, 0),
  };
}

export function ResultsPage() {
  useTitle('Mes résultats');
  const { data, error, reload } = useQuery('results', async () => {
    const [marks, attendance] = await Promise.all([gradesApi.mine(), attendanceApi.mine()]);
    return { marks, attendance: new Map(attendance.map((a) => [a.courseId, a])) };
  });
  const year = totals(data?.marks ?? []);
  return (
    <>
      <PageHeader title="Mes résultats">
        {year.average !== null
          ? `Moyenne : ${year.average.toLocaleString('fr-FR')} / 20 · ${year.earned} crédits validés sur ${year.total}`
          : 'Contrôle continu (30 %), session normale (70 %) et assiduité, matière par matière.'}
      </PageHeader>
      <ErrorAlert error={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data?.marks.length === 0 && <EmptyState title="Les matières de votre classe ne sont pas encore publiées" />}
      {([1, 2] as const).map((semester) => {
        const subjects = data?.marks.filter((m) => m.semester === semester) ?? [];
        if (!subjects.length) return null;
        const t = totals(subjects);
        return (
          <section key={semester} className="semester">
            <header>
              <h2>Semestre {semester}</h2>
              <p>{t.average !== null ? `Moyenne ${t.average.toLocaleString('fr-FR')} · ` : ''}{t.earned} / {t.total} crédits</p>
            </header>
            <ul className="results">
              {subjects.map((s) => {
                const presence = data!.attendance.get(s.courseId);
                return (
                  <li key={s.courseId}>
                    <header>
                      <h3>{s.title}</h3>
                      {s.final !== null && (s.final >= 10 ? <Tag tone="good">Validé</Tag> : <Tag tone="wait">Non validé</Tag>)}
                    </header>
                    {s.final !== null
                      ? <p className="score">{s.final.toLocaleString('fr-FR')}<small>/ 20 · {s.credits} crédits</small></p>
                      : <p className="score-wait">En attente · {s.credits} crédits</p>}
                    <div className="gauge" aria-hidden="true"><span style={{ width: `${((s.final ?? 0) / 20) * 100}%` }} /><i /></div>
                    <dl className="parts">
                      <div><dt>Contrôle continu</dt><dd>{s.ca?.toLocaleString('fr-FR') ?? '—'}</dd></div>
                      <div><dt>Session normale</dt><dd>{s.exam?.toLocaleString('fr-FR') ?? '—'}</dd></div>
                    </dl>
                    {presence ? (
                      <div className="presence">
                        <span aria-hidden="true">{Array.from({ length: Math.min(presence.sessions, 30) }, (_, i) => <b key={i} className={i < presence.present ? 'is-present' : undefined} />)}</span>
                        <small>Présent à {presence.present} séance{presence.present > 1 ? 's' : ''} sur {presence.sessions}</small>
                      </div>
                    ) : <p className="muted">Aucun appel enregistré</p>}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </>
  );
}
