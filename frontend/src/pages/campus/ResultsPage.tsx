import { attendanceApi, gradesApi } from '../../api/campus';
import { EmptyState, ErrorAlert, Loading, PageHeader } from '../../ui';
import { useQuery, useTitle } from '../../ui/hooks';
import { Table, Tag } from './shared';

export function ResultsPage() {
  useTitle('Mes résultats');
  const grades = useQuery('my-grades', gradesApi.mine);
  const attendance = useQuery('my-attendance', attendanceApi.mine);
  return (
    <>
      <PageHeader title="Mes résultats">Notes publiées et assiduité par cours.</PageHeader>
      <h2>Notes</h2>
      <ErrorAlert error={grades.error} onRetry={grades.reload} />
      {!grades.data && !grades.error && <Loading />}
      {grades.data?.length === 0 && <EmptyState title="Aucune note publiée" />}
      {grades.data && grades.data.length > 0 && (
        <Table head={['Cours', 'Note', 'Résultat']}>
          {grades.data.map((g) => (
            <tr key={g.courseId}>
              <td>{g.courseTitle}</td>
              <td><strong>{g.score}</strong> / 20</td>
              <td>{g.score >= 10 ? <Tag tone="good">Validé</Tag> : <Tag tone="wait">Non validé</Tag>}</td>
            </tr>
          ))}
        </Table>
      )}
      <h2>Présences</h2>
      <ErrorAlert error={attendance.error} onRetry={attendance.reload} />
      {attendance.data?.length === 0 && <EmptyState title="Aucun appel enregistré" />}
      {attendance.data && attendance.data.length > 0 && (
        <Table head={['Cours', 'Séances', 'Présences', 'Assiduité']}>
          {attendance.data.map((a) => (
            <tr key={a.courseId}><td>{a.courseTitle}</td><td>{a.sessions}</td><td>{a.present}</td><td>{a.rate} %</td></tr>
          ))}
        </Table>
      )}
    </>
  );
}
