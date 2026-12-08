import { departmentsApi, facultiesApi, fieldsApi, type CatalogInput, type ListQuery } from '../../api/academic';
import type { Department, Faculty, Field, Page, RecordStatus, Ref } from '../../api/types';
import type { CatalogKind } from '../../navigation/types';

export type CatalogRow = Faculty & { faculty?: Ref; department?: Ref };

/** Ce qui distingue les listes Facultés, Départements et Filières. */
export interface CatalogConfig {
  label: string;
  newLabel: string;
  editLabel: string;
  emptyTitle: string;
  deleteWarning: string;
  /** Liste ouverte quand on touche un élément ; null : on ouvre la fiche de la filière. */
  child: CatalogKind | null;
  subtitle: (row: CatalogRow) => string | undefined;
  parent?: {
    label: string;
    param: 'facultyId' | 'departmentId';
    emptyHint: string;
    /** Parents actifs : le service refuse d'en rattacher un inactif. */
    load: () => Promise<Ref[]>;
    of: (row: CatalogRow) => Ref;
  };
  list: (query: ListQuery) => Promise<Page<CatalogRow>>;
  create: (input: CatalogInput, parentId: string) => Promise<unknown>;
  update: (id: string, input: CatalogInput, parentId: string) => Promise<unknown>;
  setStatus: (id: string, status: RecordStatus) => Promise<unknown>;
  remove: (id: string) => Promise<void>;
}

export const CATALOGS: Record<CatalogKind, CatalogConfig> = {
  faculties: {
    label: 'Facultés',
    newLabel: 'Nouvelle faculté',
    editLabel: 'Modifier la faculté',
    emptyTitle: 'Aucune faculté',
    deleteWarning: 'La suppression est définitive. Elle est refusée si des départements y sont rattachés.',
    child: 'departments',
    subtitle: (row) => row.description ?? undefined,
    ...facultiesApi,
  },
  departments: {
    label: 'Départements',
    newLabel: 'Nouveau département',
    editLabel: 'Modifier le département',
    emptyTitle: 'Aucun département',
    deleteWarning: 'La suppression est définitive. Elle est refusée si des filières y sont rattachées.',
    child: 'fields',
    subtitle: (row) => row.faculty?.name,
    parent: {
      label: 'Faculté',
      param: 'facultyId',
      emptyHint: 'Aucune faculté active : créez-en une d’abord.',
      load: () => facultiesApi.all({ status: 'ACTIVE', sort: 'name,asc' }),
      of: (row) => (row as Department).faculty,
    },
    list: departmentsApi.list,
    create: (input, facultyId) => departmentsApi.create({ ...input, facultyId }),
    update: (id, input, facultyId) => departmentsApi.update(id, { ...input, facultyId }),
    setStatus: departmentsApi.setStatus,
    remove: departmentsApi.remove,
  },
  fields: {
    label: 'Filières',
    newLabel: 'Nouvelle filière',
    editLabel: 'Modifier la filière',
    emptyTitle: 'Aucune filière',
    deleteWarning: 'La suppression est définitive et retire aussi les cycles rattachés à la filière.',
    child: null,
    subtitle: (row) => row.department && `${row.department.name}, ${row.faculty?.name}`,
    parent: {
      label: 'Département',
      param: 'departmentId',
      emptyHint: 'Aucun département actif : créez-en un d’abord.',
      load: () => departmentsApi.all({ status: 'ACTIVE', sort: 'name,asc' }),
      of: (row) => (row as Field).department,
    },
    list: fieldsApi.list,
    create: (input, departmentId) => fieldsApi.create({ ...input, departmentId }),
    update: (id, input, departmentId) => fieldsApi.update(id, { ...input, departmentId }),
    setStatus: fieldsApi.setStatus,
    remove: fieldsApi.remove,
  },
};
