import { ChevronRight } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { fieldsApi } from '../../api/academic';
import { Code, ErrorAlert, Loading, PageHeader, StatusBadge } from '../../ui';
import { formatDateTime } from '../../ui/format';
import { useQuery, useTitle } from '../../ui/hooks';
import { FieldCycles } from './FieldCycles';

export function FieldPage() {
  const id = useParams().id!;
  const { data: field, error, reload } = useQuery(id, () => fieldsApi.get(id));
  useTitle(field?.name ?? 'Filière');

  if (error) return <ErrorAlert error={error} onRetry={reload} />;
  if (!field) return <Loading />;
  return (
    <>
      <nav className="breadcrumb" aria-label="Fil d’Ariane">
        <Link to="/fields">Filières</Link><ChevronRight aria-hidden="true" />
        <Link to={`/departments?facultyId=${field.faculty.id}`}>{field.faculty.name}</Link><ChevronRight aria-hidden="true" />
        <Link to={`/fields?facultyId=${field.faculty.id}&departmentId=${field.department.id}`}>{field.department.name}</Link>
      </nav>
      <PageHeader title={field.name} actions={<StatusBadge status={field.status} />}>{field.description}</PageHeader>
      <div className="columns">
        <section className="card">
          <header className="card-header"><h2>Cycles proposés</h2></header>
          <FieldCycles fieldId={id} editable />
        </section>
        <section className="card">
          <header className="card-header"><h2>Fiche</h2></header>
          <dl className="details">
            <div><dt>Code</dt><dd><Code>{field.code}</Code></dd></div>
            <div><dt>Département</dt><dd>{field.department.name}</dd></div>
            <div><dt>Faculté</dt><dd>{field.faculty.name}</dd></div>
            <div><dt>Créée le</dt><dd>{formatDateTime(field.createdAt)}</dd></div>
            <div><dt>Modifiée le</dt><dd>{formatDateTime(field.updatedAt)}</dd></div>
          </dl>
        </section>
      </div>
    </>
  );
}
