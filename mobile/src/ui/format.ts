import type { Role } from '../api/types';

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

export function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${formatDate(iso)}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export const ROLE_LABELS: Record<Role, string> = {
  STUDENT: 'Étudiant',
  LECTURER: 'Enseignant',
  ADMIN: 'Administrateur',
};
export const ALL_ROLES: Role[] = ['STUDENT', 'LECTURER', 'ADMIN'];
