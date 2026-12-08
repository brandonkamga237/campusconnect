import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { departmentsApi, facultiesApi, fieldsApi } from '../../api/academic';
import type { CatalogRecord } from '../../api/types';
import { useAuth } from '../../auth/useAuth';
import { Code, EmptyState, ErrorAlert, Loading, PageHeader } from '../../ui';
import { plural } from '../../ui/format';
import { useQuery, useTitle } from '../../ui/hooks';
import { FieldCycles } from './FieldCycles';

/** Toute la structure d'un coup d'œil : faculté → département → filière → cycles. */
export function PlanPage() {
  useTitle('Plan académique');
  const { isAdmin } = useAuth();
  const [params, setParams] = useSearchParams();
  const { data, error, reload } = useQuery('plan', async () => {
    const sort = 'name,asc';
    const [faculties, departments, fields] = await Promise.all([
      facultiesApi.all({ sort }), departmentsApi.all({ sort }), fieldsApi.all({ sort }),
    ]);
    return { faculties, departments, fields };
  });

  const header = <PageHeader title="Plan académique">De la faculté aux cycles de chaque filière.</PageHeader>;
  if (error) return <>{header}<ErrorAlert error={error} onRetry={reload} /></>;
  if (!data) return <>{header}<Loading /></>;
  if (data.faculties.length === 0) {
    return (
      <>{header}
        <EmptyState title="Le plan est encore vide" action={isAdmin && <Link className="btn btn-primary" to="/faculties">Créer la première faculté</Link>}>
          Il se dessine à partir des facultés, départements et filières enregistrés.
        </EmptyState>
      </>
    );
  }

  // Par défaut, la première faculté active.
  const faculty = data.faculties.find((f) => f.id === params.get('faculty'))
    ?? data.faculties.find((f) => f.status === 'ACTIVE') ?? data.faculties[0];
  const departments = data.departments.filter((d) => d.faculty.id === faculty.id);
  const department = departments.find((d) => d.id === params.get('department')) ?? departments[0];
  const fields = data.fields.filter((f) => f.department.id === department?.id);
  const field = fields.find((f) => f.id === params.get('field')) ?? fields[0];

  return (
    <>{header}
      <div className="plan">
        <PlanColumn
          title="Facultés" items={data.faculties} selectedId={faculty.id}
          meta={(f) => plural(data.departments.filter((d) => d.faculty.id === f.id).length, 'département')}
          onSelect={(id) => setParams({ faculty: id }, { replace: true })}
        />
        <PlanColumn
          title="Départements" items={departments} selectedId={department?.id} empty="Aucun département dans cette faculté."
          meta={(d) => plural(data.fields.filter((f) => f.department.id === d.id).length, 'filière', true)}
          onSelect={(id) => setParams({ faculty: faculty.id, department: id }, { replace: true })}
        />
        <PlanColumn
          title="Filières" items={fields} selectedId={field?.id} empty="Aucune filière dans ce département."
          onSelect={(id) => setParams({ faculty: faculty.id, department: department!.id, field: id }, { replace: true })}
        />
        <section className="plan-detail" aria-label="Filière choisie">
          {field ? (
            <>
              <Code>{field.code}</Code>
              <h2>{field.name}</h2>
              {field.description && <p className="muted">{field.description}</p>}
              <FieldCycles key={field.id} fieldId={field.id} />
              <Link className="btn btn-secondary" to={`/fields/${field.id}`}>Ouvrir la fiche<ArrowRight aria-hidden="true" /></Link>
            </>
          ) : <p className="muted">Choisissez une filière pour voir ses cycles.</p>}
        </section>
      </div>
    </>
  );
}

function PlanColumn<T extends CatalogRecord>({ title, items, selectedId, meta, empty, onSelect }: {
  title: string; items: T[]; selectedId?: string; meta?: (item: T) => ReactNode; empty?: string; onSelect: (id: string) => void;
}) {
  return (
    <section className="plan-column">
      <h2>{title}<span>{items.length}</span></h2>
      {items.length === 0 && <p className="muted">{empty}</p>}
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <button type="button" aria-pressed={item.id === selectedId} className={item.status === 'ACTIVE' ? '' : 'is-inactive'} onClick={() => onSelect(item.id)}>
              <strong>{item.name}</strong>
              <small><Code>{item.code}</Code>{meta?.(item)}{item.status !== 'ACTIVE' && ' · inactif'}</small>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
