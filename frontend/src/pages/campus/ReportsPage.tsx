import { money, reportsApi } from '../../api/campus';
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
      <PageHeader title="Rapports">Les effectifs, les encaissements et les résultats, classe par classe.</PageHeader>
      <ErrorAlert error={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {s && data && (
        <>
          <dl className="figures">
            <div><dt>Étudiants inscrits</dt><dd>{s.students}</dd></div>
            <div><dt>Enseignants</dt><dd>{s.lecturers}</dd></div>
            <div><dt>Moyenne générale</dt><dd>{s.averageScore?.toLocaleString('fr-FR') ?? '—'}<small>/ 20</small></dd></div>
            <div className="figure-strong"><dt>Encaissé</dt><dd>{s.revenue.toLocaleString('fr-FR')}<small>FCFA</small></dd></div>
          </dl>
          <h2>Encaissements</h2>
          <dl className="figures">
            <div><dt>Frais d’étude de dossier</dt><dd>{s.revenueByKind.DOSSIER.toLocaleString('fr-FR')}<small>FCFA</small></dd></div>
            <div><dt>Frais d’inscription</dt><dd>{s.revenueByKind.REGISTRATION.toLocaleString('fr-FR')}<small>FCFA</small></dd></div>
            <div><dt>1re tranche</dt><dd>{s.revenueByKind.TRANCHE_1.toLocaleString('fr-FR')}<small>FCFA</small></dd></div>
            <div><dt>2e tranche</dt><dd>{s.revenueByKind.TRANCHE_2.toLocaleString('fr-FR')}<small>FCFA</small></dd></div>
          </dl>
          <h2>Par classe</h2>
          <Table head={['Classe', 'Inscrits', 'Matières', 'Encaissé', 'Moyenne', 'Absences']}>
            {s.byClass.map((c) => (
              <tr key={c.name}>
                <td><strong>{c.name}</strong></td><td>{c.students}</td><td>{c.subjects}</td><td className="nowrap">{money(c.revenue)}</td>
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
