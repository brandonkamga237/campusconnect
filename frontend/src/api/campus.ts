// Services métier du campus, tous appelés à travers la gateway.
import { request } from './client';

/** Une matière d'une classe (filière + niveau). */
export interface Course {
  id: string; code: string; title: string; description: string; credits: number; semester: 1 | 2;
  fieldId: string; fieldName: string; levelId: string; levelCode: string;
  teacherId: string | null; teacherEmail: string | null;
}
export type CourseInput = Omit<Course, 'id'>;
export interface Performance { graded: number; average: number | null; successRate: number | null }

export type ApplicationStatus = 'SUBMITTED' | 'APPROVED' | 'ENROLLED' | 'REJECTED' | 'CANCELLED';
export interface ApplicationInput {
  fullName: string; phone: string; lastDiploma: string; fieldId: string; fieldName: string; levelId: string; levelCode: string;
}
export interface Application extends ApplicationInput {
  id: string; studentId: string; studentEmail: string; academicYear: string; status: ApplicationStatus;
  matricule: string | null; reason: string | null; createdAt: string;
}

export type FeeKind = 'REGISTRATION' | 'TRANCHE_1' | 'TRANCHE_2';
export interface Fee { kind: FeeKind; label: string; amount: number }
export interface Invoice extends Fee {
  id: string; enrollmentId: string; studentEmail: string; studentName: string;
  status: 'PENDING' | 'PAID' | 'CANCELLED' | 'REFUND_DUE'; method: string | null; reference: string | null; paidAt: string | null;
}
export type PaymentMethod = 'MOBILE_MONEY' | 'CARD' | 'CASH';

export interface Notification { id: string; title: string; message: string; read: boolean; createdAt: string }

export interface Person { studentId: string; studentEmail: string; studentName: string }
export interface Scores { ca: number | null; exam: number | null; final: number | null }
export interface Transcript extends Scores { courseId: string; code: string; title: string; credits: number; semester: 1 | 2 }
export interface History { sessions: number; present: number; absences: string[] }

interface SessionBase {
  courseId: string; courseCode: string; courseTitle: string; fieldName: string; levelCode: string;
  day: string; startsAt: string; endsAt: string; room: string;
}
/** Une séance datée du calendrier. */
export interface Session extends SessionBase { id: string; teacherId: string | null; cancelled: boolean }
/** La même, vue par le service des présences. */
export interface Meeting extends SessionBase { sessionId: string; called: boolean }
export interface Slot {
  id: string; courseId: string; courseCode: string; courseTitle: string; fieldName: string; levelCode: string;
  weekday: number; startsAt: string; endsAt: string; room: string; startsOn: string; endsOn: string;
}
export interface SlotInput {
  courseId: string; weekday: number; startsAt: string; endsAt: string; room: string; startsOn: string; endsOn: string;
}

export interface Report {
  accounts: number; students: number; lecturers: number; courses: number; revenue: number;
  revenueByKind: Record<FeeKind, number>; averageScore: number | null; absences: number;
  enrollments: Record<ApplicationStatus, number>;
  byClass: { name: string; students: number; subjects: number; revenue: number; average: number | null; absences: number }[];
}
export interface CampusEvent { id: number; type: string; occurredAt: string; detail: string }

export const coursesApi = {
  list: (query: { mine?: boolean; fieldId?: string; levelId?: string } = {}) =>
    request<Course[]>('/api/courses', { query: { ...query, mine: query.mine ? 'true' : null } }),
  create: (body: CourseInput) => request<Course>('/api/courses', { method: 'POST', body }),
  update: (id: string, body: CourseInput) => request<Course>(`/api/courses/${id}`, { method: 'PUT', body }),
  performance: (id: string) => request<Performance>(`/api/courses/${id}/performance`),
};

export const enrollmentsApi = {
  mine: () => request<Application[]>('/api/enrollments/mine'),
  all: () => request<Application[]>('/api/enrollments'),
  apply: (body: ApplicationInput) => request<Application>('/api/enrollments', { method: 'POST', body }),
  approve: (id: string, body: { fieldName: string; levelCode: string }) =>
    request<Application>(`/api/enrollments/${id}/approve`, { method: 'POST', body }),
  reject: (id: string, reason: string) =>
    request<Application>(`/api/enrollments/${id}/reject`, { method: 'POST', body: { reason } }),
  cancel: (id: string) => request<void>(`/api/enrollments/${id}`, { method: 'DELETE' }),
};

export const paymentsApi = {
  fees: () => request<Fee[]>('/api/payments/fees'),
  setFees: (body: Record<FeeKind, number>) => request<Fee[]>('/api/payments/fees', { method: 'PUT', body }),
  mine: () => request<Invoice[]>('/api/payments/mine'),
  all: () => request<Invoice[]>('/api/payments'),
  pay: (id: string, method: PaymentMethod) => request<Invoice>(`/api/payments/${id}/pay`, { method: 'POST', body: { method } }),
};

export const notificationsApi = {
  mine: () => request<Notification[]>('/api/notifications/mine'),
  readAll: () => request<void>('/api/notifications/read-all', { method: 'POST' }),
};

export const gradesApi = {
  mine: () => request<Transcript[]>('/api/grades/mine'),
  ofCourse: (courseId: string) => request<(Person & Scores)[]>(`/api/grades/courses/${courseId}`),
  publish: (courseId: string, studentId: string, marks: { ca?: number; exam?: number }) =>
    request<void>('/api/grades', { method: 'PUT', body: { courseId, studentId, ...marks } }),
};

export const attendanceApi = {
  mine: () => request<(History & { courseId: string; courseTitle: string; rate: number })[]>('/api/attendance/mine'),
  meetings: (start: string, end: string) => request<Meeting[]>('/api/attendance/sessions', { query: { start, end } }),
  sheet: (sessionId: string) =>
    request<Meeting & { students: (Person & { present: boolean | null })[] }>(`/api/attendance/sessions/${sessionId}`),
  save: (sessionId: string, records: { studentId: string; present: boolean }[]) =>
    request<void>(`/api/attendance/sessions/${sessionId}`, { method: 'PUT', body: { records } }),
  ofCourse: (courseId: string) => request<(Person & History)[]>(`/api/attendance/courses/${courseId}`),
};

export const timetableApi = {
  sessions: (start: string, end: string) => request<Session[]>('/api/timetable/sessions', { query: { start, end } }),
  slots: () => request<Slot[]>('/api/timetable'),
  create: (body: SlotInput) => request<Slot & { sessions: number }>('/api/timetable', { method: 'POST', body }),
  removeSlot: (id: string) => request<void>(`/api/timetable/${id}`, { method: 'DELETE' }),
  cancelSession: (id: string) => request<void>(`/api/timetable/sessions/${id}`, { method: 'DELETE' }),
};

export const reportsApi = {
  summary: () => request<Report>('/api/reports/summary'),
  events: () => request<CampusEvent[]>('/api/reports/events'),
};

export const money = (amount: number) => `${amount.toLocaleString('fr-FR')} FCFA`;
