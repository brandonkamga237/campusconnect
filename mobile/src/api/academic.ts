import { request } from './client';
import type {
  AcademicCycle, Department, Faculty, Field, FieldCycle, Page, RecordStatus, StudyLevel,
} from './types';

export interface CatalogInput {
  code: string;
  name: string;
  description: string | null;
}

export interface ListQuery {
  q?: string;
  status?: string;
  facultyId?: string;
  departmentId?: string;
  page?: number;
  size?: number;
  sort?: string;
}

/** Opérations communes aux facultés, départements et filières. */
function catalog<T, Input>(base: string) {
  return {
    list: (query: ListQuery = {}) => request<Page<T>>(base, { query: { ...query } }),
    /** Toutes les pages, pour les listes déroulantes et le plan (100 = maximum du service). */
    async all(query: ListQuery = {}): Promise<T[]> {
      const items: T[] = [];
      for (let page = 0; ; page++) {
        const result = await request<Page<T>>(base, { query: { ...query, page, size: 100 } });
        items.push(...result.content);
        if (page + 1 >= result.page.totalPages) return items;
      }
    },
    get: (id: string) => request<T>(`${base}/${id}`),
    create: (body: Input) => request<T>(base, { method: 'POST', body }),
    update: (id: string, body: Input) => request<T>(`${base}/${id}`, { method: 'PUT', body }),
    setStatus: (id: string, status: RecordStatus) =>
      request<T>(`${base}/${id}/status`, { method: 'PATCH', body: { status } }),
    remove: (id: string) => request<void>(`${base}/${id}`, { method: 'DELETE' }),
  };
}

export const facultiesApi = catalog<Faculty, CatalogInput>('/api/faculties');
export const departmentsApi = catalog<Department, CatalogInput & { facultyId: string }>('/api/departments');

const fields = catalog<Field, CatalogInput & { departmentId: string }>('/api/fields');
export const fieldsApi = {
  ...fields,
  cycles: (id: string) => request<FieldCycle[]>(`/api/fields/${id}/cycles`),
  addCycle: (id: string, academicCycleId: string) =>
    request<FieldCycle>(`/api/fields/${id}/cycles`, { method: 'POST', body: { academicCycleId } }),
  setCycleStatus: (id: string, cycleId: string, status: RecordStatus) =>
    request<FieldCycle>(`/api/fields/${id}/cycles/${cycleId}/status`, { method: 'PATCH', body: { status } }),
  removeCycle: (id: string, cycleId: string) =>
    request<void>(`/api/fields/${id}/cycles/${cycleId}`, { method: 'DELETE' }),
};

const cycles = catalog<AcademicCycle, CatalogInput>('/api/academic-cycles');
export const cyclesApi = {
  // Contrairement aux autres, cette liste n'est pas paginée.
  list: (status?: RecordStatus) => request<AcademicCycle[]>('/api/academic-cycles', { query: { status } }),
  create: cycles.create,
  update: cycles.update,
  setStatus: cycles.setStatus,
  remove: cycles.remove,
};

export interface LevelInput {
  academicCycleId: string;
  code: string;
  name: string;
  position: number;
}

export const levelsApi = {
  list: (academicCycleId?: string) => request<StudyLevel[]>('/api/study-levels', { query: { academicCycleId } }),
  create: (body: LevelInput) => request<StudyLevel>('/api/study-levels', { method: 'POST', body }),
  update: (id: string, body: LevelInput) => request<StudyLevel>(`/api/study-levels/${id}`, { method: 'PUT', body }),
  remove: (id: string) => request<void>(`/api/study-levels/${id}`, { method: 'DELETE' }),
};
