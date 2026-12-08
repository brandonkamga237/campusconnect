import { Link } from 'react-router';
import { departmentsApi, facultiesApi, fieldsApi } from '../../api/academic';
import type { Department, Faculty, Field } from '../../api/types';
import { CatalogPage, type CatalogConfig, type Filter } from './CatalogPage';

const facultyFilter: Filter = {
  param: 'facultyId',
  allLabel: 'Toutes les facultés',
  load: () => facultiesApi.all({ sort: 'name,asc' }),
};

const faculties: CatalogConfig<Faculty> = {
  title: 'Facultés',
  intro: 'Le premier niveau de l’université : chaque faculté regroupe des départements.',
  the: 'la faculté',
  newLabel: 'Nouvelle faculté',
  emptyTitle: 'Aucune faculté pour le moment',
  columns: [{ label: 'Départements', render: (f) => <Link to={`/departments?facultyId=${f.id}`}>Voir</Link> }],
  filters: [],
  deleteWarning: 'La suppression est définitive. Elle est refusée si des départements y sont rattachés.',
  ...facultiesApi,
};

const departments: CatalogConfig<Department> = {
  title: 'Départements',
  intro: 'Chaque département appartient à une faculté et porte des filières.',
  the: 'le département',
  newLabel: 'Nouveau département',
  emptyTitle: 'Aucun département pour le moment',
  columns: [
    { label: 'Faculté', render: (d) => d.faculty.name },
    { label: 'Filières', render: (d) => <Link to={`/fields?facultyId=${d.faculty.id}&departmentId=${d.id}`}>Voir</Link> },
  ],
  filters: [facultyFilter],
  parent: {
    label: 'Faculté',
    param: 'facultyId',
    emptyHint: 'Aucune faculté active : créez-en une d’abord.',
    load: () => facultiesApi.all({ status: 'ACTIVE', sort: 'name,asc' }),
    of: (d) => d.faculty,
  },
  deleteWarning: 'La suppression est définitive. Elle est refusée si des filières y sont rattachées.',
  list: departmentsApi.list,
  create: (input, facultyId) => departmentsApi.create({ ...input, facultyId }),
  update: (id, input, facultyId) => departmentsApi.update(id, { ...input, facultyId }),
  setStatus: departmentsApi.setStatus,
  remove: departmentsApi.remove,
};

const fields: CatalogConfig<Field> = {
  title: 'Filières',
  intro: 'Les formations proposées par les départements, et leurs cycles.',
  the: 'la filière',
  newLabel: 'Nouvelle filière',
  emptyTitle: 'Aucune filière pour le moment',
  renderName: (f) => <Link to={`/fields/${f.id}`}>{f.name}</Link>,
  columns: [
    { label: 'Département', render: (f) => f.department.name },
    { label: 'Faculté', render: (f) => f.faculty.name },
  ],
  filters: [
    { ...facultyFilter, resets: 'departmentId' },
    {
      param: 'departmentId',
      allLabel: 'Tous les départements',
      load: (params) => departmentsApi.all({ facultyId: params.get('facultyId') ?? '', sort: 'name,asc' }),
    },
  ],
  parent: {
    label: 'Département',
    param: 'departmentId',
    emptyHint: 'Aucun département actif : créez-en un d’abord.',
    load: () => departmentsApi.all({ status: 'ACTIVE', sort: 'name,asc' }),
    of: (f) => f.department,
  },
  deleteWarning: 'La suppression est définitive et retire aussi les cycles rattachés à la filière.',
  list: fieldsApi.list,
  create: (input, departmentId) => fieldsApi.create({ ...input, departmentId }),
  update: (id, input, departmentId) => fieldsApi.update(id, { ...input, departmentId }),
  setStatus: fieldsApi.setStatus,
  remove: fieldsApi.remove,
};

// `key` : chaque page repart d'un état neuf quand on passe de l'une à l'autre.
export const FacultiesPage = () => <CatalogPage key="faculties" config={faculties} />;
export const DepartmentsPage = () => <CatalogPage key="departments" config={departments} />;
export const FieldsPage = () => <CatalogPage key="fields" config={fields} />;
