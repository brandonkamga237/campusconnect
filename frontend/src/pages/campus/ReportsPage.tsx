import { reportsApi } from '../../api/campus';
import { Code, ErrorAlert, Loading, PageHeader } from '../../ui';
import { formatDateTime } from '../../ui/format';
import { useQuery, useTitle } from '../../ui/hooks';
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
      <PageHeader title="Rapports">Chiffres construits en direct à partir des événements du campus.</PageHeader>
      <ErrorAlert error={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {s && data && (
        <>
          <section className="card">
            <dl className="role-counts">
              <div><dt>Étudiants</dt><dd>{s.students}</dd></div>
              <div><dt>Enseignants</dt><dd>{s.lecturers}</dd></div>
              <div><dt>Cours</dt><dd>{s.courses}</dd></div>
              <div><dt>Inscrits</dt><dd>{s.enrollments.CONFIRMED}</dd></div>
              <div><dt>En attente</dt><dd>{s.enrollments.PENDING_PAYMENT}</dd></div>
              <div><dt>Encaissé</dt><dd>{s.revenue.toLocaleString('fr-FR')}</dd></div>
              <div><dt>Moyenne</dt><dd>{s.averageScore ?? '—'}</dd></div>
              <div><dt>Absences</dt><dd>{s.absences}</dd></div>
            </dl>
          </section>
          <h2>Par cours</h2>
          <Table head={['Cours', 'Inscrits', 'Encaissé', 'Moyenne', 'Absences']}>
            {s.byCourse.map((c) => (
              <tr key={c.courseId}>
                <td>{c.title}</td><td>{c.confirmed}</td><td className="nowrap">{c.revenue.toLocaleString('fr-FR')} FCFA</td>
                <td>{c.average ?? '—'}</td><td>{c.absences}</td>
              </tr>
            ))}
          </Table>
          <h2>Derniers événements</h2>
          <Table head={['Événement', 'Détail', 'Date']}>
            {data.events.map((e) => (
              <tr key={e.id}><td><Code>{e.type}</Code></td><td>{e.detail}</td><td className="nowrap">{formatDateTime(e.occurredAt)}</td></tr>
            ))}
          </Table>
        </>
      )}
    </>
  );
}
