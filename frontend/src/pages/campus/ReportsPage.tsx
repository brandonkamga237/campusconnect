import { reportsApi } from '../../api/campus';
import { ErrorAlert, Loading, PageHeader } from '../../ui';
import { useQuery, useTitle } from '../../ui/hooks';
import { ActivityList } from './activity';
import { Table, useRefresh } from './shared';

export function ReportsPage() {
  useTitle('Rapports');
  const { data, error, reload } = useQuery('reports', async () => {
    const [summary, events] = await Promise.all([reportsApi.summary(), reportsApi.events()]);
    return { summary, events };
  });
  useRefresh(reload);

  const s = data?.summary;
  return (
    <>
      <PageHeader title="Rapports">Les inscriptions, les encaissements et les résultats du campus.</PageHeader>
      <ErrorAlert error={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {s && data && (
        <>
          <dl className="figures">
            <div><dt>Étudiants</dt><dd>{s.students}</dd></div>
            <div><dt>Enseignants</dt><dd>{s.lecturers}</dd></div>
            <div><dt>Moyenne générale</dt><dd>{s.averageScore?.toLocaleString('fr-FR') ?? '—'}<small>/ 20</small></dd></div>
            <div className="figure-strong"><dt>Encaissé</dt><dd>{s.revenue.toLocaleString('fr-FR')}<small>FCFA</small></dd></div>
          </dl>
          <h2>Par cours</h2>
          <Table head={['Cours', 'Inscrits', 'Encaissé', 'Moyenne', 'Absences']}>
            {s.byCourse.map((c) => (
              <tr key={c.courseId}>
                <td><strong>{c.title}</strong></td><td>{c.confirmed}</td><td className="nowrap">{c.revenue.toLocaleString('fr-FR')} FCFA</td>
                <td>{c.average?.toLocaleString('fr-FR') ?? '—'}</td><td>{c.absences}</td>
              </tr>
            ))}
          </Table>
          <section className="panel">
            <header><h2>Activité récente</h2></header>
            <ActivityList events={data.events.slice(0, 12)} />
          </section>
        </>
      )}
    </>
  );
}
