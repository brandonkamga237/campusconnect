// Services métier du campus, tous appelés à travers la gateway.
import { request } from './client';

export interface Course {
  id: string; code: string; title: string; description: string; capacity: number; fee: number;
  teacherId: string | null; teacherEmail: string | null; status: 'OPEN' | 'CLOSED';
}
export type CourseInput = Omit<Course, 'id'>;
export interface Performance { graded: number; average: number | null; successRate: number | null }
export interface Enrollment {
  id: string; studentEmail: string; courseId: string; courseCode: string; courseTitle: string; fee: number;
  status: 'PENDING_PAYMENT' | 'CONFIRMED' | 'CANCELLED'; createdAt: string;
}
export interface Invoice {
  id: string; enrollmentId: string; studentEmail: string; courseTitle: string; amount: number;
  status: 'PENDING' | 'PAID' | 'CANCELLED' | 'REFUND_DUE'; reference: string | null;
}
export type PaymentMethod = 'MOBILE_MONEY' | 'CARD';
export interface Notification { id: string; title: string; message: string; read: boolean; createdAt: string }
export interface CourseStudent { studentId: string; studentEmail: string }
export interface Session {
  id: string; courseId: string; courseCode: string; courseTitle: string;
  weekday: number; startsAt: string; endsAt: string; room: string;
}
export interface Report {
  students: number; lecturers: number; courses: number; revenue: number; averageScore: number | null; absences: number;
  enrollments: { PENDING_PAYMENT: number; CONFIRMED: number; CANCELLED: number };
  byCourse: { courseId: string; title: string; confirmed: number; revenue: number; average: number | null; absences: number }[];
}
export interface CampusEvent { id: number; type: string; occurredAt: string; detail: string }

export const coursesApi = {
  list: (mine = false) => request<Course[]>('/api/courses', { query: { mine: mine ? 'true' : null } }),
  create: (body: CourseInput) => request<Course>('/api/courses', { method: 'POST', body }),
  update: (id: string, body: CourseInput) => request<Course>(`/api/courses/${id}`, { method: 'PUT', body }),
  performance: (id: string) => request<Performance>(`/api/courses/${id}/performance`),
};

export const enrollmentsApi = {
  mine: () => request<Enrollment[]>('/api/enrollments/mine'),
  all: () => request<Enrollment[]>('/api/enrollments'),
  seats: () => request<{ courseId: string; taken: number }[]>('/api/enrollments/seats'),
  enroll: (courseId: string) => request<Enrollment>('/api/enrollments', { method: 'POST', body: { courseId } }),
  cancel: (id: string) => request<void>(`/api/enrollments/${id}`, { method: 'DELETE' }),
};

export const paymentsApi = {
  mine: () => request<Invoice[]>('/api/payments/mine'),
  all: () => request<Invoice[]>('/api/payments'),
  pay: (id: string, method: PaymentMethod) => request<Invoice>(`/api/payments/${id}/pay`, { method: 'POST', body: { method } }),
};

export const notificationsApi = {
  mine: () => request<Notification[]>('/api/notifications/mine'),
  readAll: () => request<void>('/api/notifications/read-all', { method: 'POST' }),
};

export const gradesApi = {
  mine: () => request<{ courseId: string; courseTitle: string; score: number }[]>('/api/grades/mine'),
  ofCourse: (courseId: string) => request<(CourseStudent & { score: number | null })[]>(`/api/grades/courses/${courseId}`),
  publish: (courseId: string, studentId: string, score: number) =>
    request<void>('/api/grades', { method: 'PUT', body: { courseId, studentId, score } }),
};

export const attendanceApi = {
  mine: () => request<{ courseId: string; courseTitle: string; sessions: number; present: number; rate: number }[]>('/api/attendance/mine'),
  sheet: (courseId: string, day: string) =>
    request<(CourseStudent & { present: boolean | null })[]>(`/api/attendance/courses/${courseId}`, { query: { day } }),
  save: (courseId: string, day: string, records: { studentId: string; present: boolean }[]) =>
    request<void>('/api/attendance', { method: 'PUT', body: { courseId, day, records } }),
};

export const timetableApi = {
  all: () => request<Session[]>('/api/timetable'),
  mine: () => request<Session[]>('/api/timetable/mine'),
  create: (body: { courseId: string; weekday: number; startsAt: string; endsAt: string; room: string }) =>
    request<Session>('/api/timetable', { method: 'POST', body }),
  remove: (id: string) => request<void>(`/api/timetable/${id}`, { method: 'DELETE' }),
};

export const reportsApi = {
  summary: () => request<Report>('/api/reports/summary'),
  events: () => request<CampusEvent[]>('/api/reports/events'),
};

export const money = (amount: number) => (amount === 0 ? 'Gratuit' : `${amount.toLocaleString('fr-FR')} FCFA`);
