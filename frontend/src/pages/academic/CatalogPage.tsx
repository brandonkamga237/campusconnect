import { ArrowDown, ArrowUp, Pencil, Plus, Power, Trash2 } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import type { CatalogInput, ListQuery } from '../../api/academic';
import { errorMessage } from '../../api/errors';
import type { Faculty, Page, RecordStatus, Ref } from '../../api/types';
import { useAuth } from '../../auth/useAuth';
import { Button, Code, ConfirmModal, EmptyState, ErrorAlert, IconButton, Loading, PageHeader, Pagination, SearchInput, StatusBadge, useToast } from '../../ui';
import { formatDate } from '../../ui/format';
import { useDebounced, useQuery, useTitle } from '../../ui/hooks';
import { CatalogForm } from './CatalogForm';

export interface Filter {
  param: 'facultyId' | 'departmentId';
  allLabel: string;
  /** Options proposées, selon les autres filtres choisis. */
  load: (params: URLSearchParams) => Promise<Ref[]>;
  /** Filtre à vider quand celui-ci change (changer de faculté invalide le département choisi). */
  resets?: Filter['param'];
}

/** Ce qui distingue les pages Facultés, Départements et Filières. */
export interface CatalogConfig<T extends Faculty> {
  title: string;
  intro: string;
  /** « la faculté », « le département »… */
  the: string;
  newLabel: string;
  emptyTitle: string;
  columns: { label: string; render: (row: T) => ReactNode }[];
  renderName?: (row: T) => ReactNode;
  filters: Filter[];
  parent?: {
    label: string;
    param: Filter['param'];
    emptyHint: string;
    /** Parents actifs : le service refuse d'en rattacher un inactif. */
    load: () => Promise<Ref[]>;
    of: (row: T) => Ref;
  };
  deleteWarning: string;
  list: (query: ListQuery) => Promise<Page<T>>;
  create: (input: CatalogInput, parentId: string) => Promise<T>;
  update: (id: string, input: CatalogInput, parentId: string) => Promise<T>;
  setStatus: (id: string, status: RecordStatus) => Promise<T>;
  remove: (id: string) => Promise<void>;
}

const SORTS = [{ field: 'code', label: 'Code' }, { field: 'name', label: 'Nom' }];

export function CatalogPage<T extends Faculty>({ config }: { config: CatalogConfig<T> }) {
  useTitle(config.title);
  const { isAdmin } = useAuth();
  const toast = useToast();
  // Les filtres vivent dans l'URL : on peut les partager, et « Précédent » les restaure.
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const search = useDebounced(q.trim());
  const [form, setForm] = useState<T | 'new' | null>(null);
  const [deleting, setDeleting] = useState<T | null>(null);

  function update(changes: Record<string, string>) {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (!('page' in changes)) next.delete('page');
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      return next;
    }, { replace: true });
  }

  useEffect(() => {
    if (search !== (params.get('q') ?? '')) update({ q: search });
  }, [search]);

  const sort = params.get('sort') ?? 'name,asc';
  const query: ListQuery = {
    q: params.get('q') ?? '',
    status: params.get('status') ?? '',
    facultyId: params.get('facultyId') ?? '',
    departmentId: params.get('departmentId') ?? '',
    page: Number(params.get('page') ?? 0),
    sort,
  };
  const { data, error, loading, reload } = useQuery(JSON.stringify(query), () => config.list(query));
  const parents = useQuery('parents', async () => (isAdmin && config.parent ? config.parent.load() : []));
  const filtered = ['q', 'status', 'facultyId', 'departmentId'].some((key) => params.get(key));

  function toggleSort(field: string) {
    update({ sort: sort === `${field},asc` ? `${field},desc` : `${field},asc` });
  }

  async function toggleStatus(row: T) {
    const next = row.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await config.setStatus(row.id, next);
      toast(`${row.name} : ${next === 'ACTIVE' ? 'activé' : 'désactivé'}.`);
      reload();
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  }

  const createButton = isAdmin && <Button icon={<Plus />} onClick={() => setForm('new')}>{config.newLabel}</Button>;
  const editing = form && form !== 'new' ? form : undefined;

  return (
    <>
      <PageHeader title={config.title} actions={createButton}>{config.intro}</PageHeader>

      <div className="toolbar">
        <SearchInput value={q} onChange={setQ} placeholder="Rechercher un code ou un nom" />
        {config.filters.map((filter) => <FilterSelect key={filter.param} filter={filter} params={params} onChange={update} />)}
        <select aria-label="Statut" value={query.status} onChange={(e) => update({ status: e.target.value })}>
          <option value="">Tous les statuts</option>
          <option value="ACTIVE">Actifs</option>
          <option value="INACTIVE">Inactifs</option>
        </select>
      </div>

      <ErrorAlert error={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data?.content.length === 0 && (filtered
        ? <EmptyState title="Aucun résultat">Modifiez la recherche ou les filtres.</EmptyState>
        : <EmptyState title={config.emptyTitle} action={createButton} />)}

      {data && data.content.length > 0 && (
        <div className={`card table-card ${loading ? 'is-loading' : ''}`}>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  {SORTS.map(({ field, label }) => {
                    const direction = sort === `${field},asc` ? 'ascending' : sort === `${field},desc` ? 'descending' : undefined;
                    return (
                      <th key={field} aria-sort={direction}>
                        <button type="button" className="sort" onClick={() => toggleSort(field)}>
                          {label}{direction === 'ascending' ? <ArrowUp aria-hidden="true" /> : direction ? <ArrowDown aria-hidden="true" /> : null}
                        </button>
                      </th>
                    );
                  })}
                  {config.columns.map((c) => <th key={c.label}>{c.label}</th>)}
                  <th>Statut</th>
                  <th>Modifié le</th>
                  {isAdmin && <th><span className="sr-only">Actions</span></th>}
                </tr>
              </thead>
              <tbody>
                {data.content.map((row) => (
                  <tr key={row.id}>
                    <td><Code>{row.code}</Code></td>
                    <td>
                      <span className="cell-name">{config.renderName?.(row) ?? row.name}</span>
                      {row.description && <small className="cell-description">{row.description}</small>}
                    </td>
                    {config.columns.map((c) => <td key={c.label}>{c.render(row)}</td>)}
                    <td><StatusBadge status={row.status} /></td>
                    <td className="nowrap">{formatDate(row.updatedAt)}</td>
                    {isAdmin && (
                      <td className="row-actions">
                        <IconButton label={`Modifier ${row.name}`} onClick={() => setForm(row)}><Pencil /></IconButton>
                        <IconButton label={`${row.status === 'ACTIVE' ? 'Désactiver' : 'Activer'} ${row.name}`} onClick={() => toggleStatus(row)}><Power /></IconButton>
                        <IconButton label={`Supprimer ${row.name}`} className="text-danger" onClick={() => setDeleting(row)}><Trash2 /></IconButton>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} onChange={(page) => update({ page: page ? String(page) : '' })} />
        </div>
      )}

      {form && (
        <CatalogForm
          title={editing ? `Modifier ${config.the}` : config.newLabel}
          initial={editing}
          parent={config.parent && {
            label: config.parent.label,
            emptyHint: config.parent.emptyHint,
            initialId: editing ? config.parent.of(editing).id : params.get(config.parent.param) ?? '',
            options: withCurrent(parents.data ?? [], editing && config.parent.of(editing)),
          }}
          onClose={() => setForm(null)}
          onSave={async (input, parentId) => {
            if (editing) await config.update(editing.id, input, parentId);
            else await config.create(input, parentId);
            toast(editing ? 'Modifications enregistrées.' : `${input.name} : création réussie.`);
            reload();
          }}
        />
      )}

      {deleting && (
        <ConfirmModal
          title={`Supprimer ${deleting.name} ?`} confirmLabel="Supprimer" onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await config.remove(deleting.id);
            toast(`${deleting.name} : suppression réussie.`);
            // Dernière ligne de la page : revenir à la précédente plutôt que d'afficher une page vide.
            if (data?.content.length === 1 && query.page) update({ page: query.page > 1 ? String(query.page - 1) : '' });
            else reload();
          }}
        >
          {config.deleteWarning}
        </ConfirmModal>
      )}
    </>
  );
}

/** En modification, le parent actuel reste proposé même s'il est devenu inactif. */
function withCurrent(options: Ref[], current: Ref | undefined): Ref[] {
  return !current || options.some((o) => o.id === current.id) ? options : [current, ...options];
}

function FilterSelect({ filter, params, onChange }: {
  filter: Filter; params: URLSearchParams; onChange: (changes: Record<string, string>) => void;
}) {
  const options = useQuery(`${filter.param}:${params.get('facultyId') ?? ''}`, () => filter.load(params));
  return (
    <select
      aria-label={filter.allLabel} value={params.get(filter.param) ?? ''}
      onChange={(e) => onChange({ [filter.param]: e.target.value, ...(filter.resets && { [filter.resets]: '' }) })}
    >
      <option value="">{filter.allLabel}</option>
      {options.data?.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
    </select>
  );
}
