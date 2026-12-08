import type { Role } from '../api/types';

const dateTime = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
const date = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' });

export const formatDateTime = (iso: string | null) => (iso ? dateTime.format(new Date(iso)) : '—');
export const formatDate = (iso: string | null) => (iso ? date.format(new Date(iso)) : '—');

export const ROLE_LABELS: Record<Role, string> = {
  STUDENT: 'Étudiant',
  LECTURER: 'Enseignant',
  ADMIN: 'Administrateur',
};
export const ALL_ROLES: Role[] = ['STUDENT', 'LECTURER', 'ADMIN'];

/** « 3 filières », « 1 filière », « aucune filière ». */
export function plural(count: number, word: string, feminine = false): string {
  if (count === 0) return `${feminine ? 'aucune' : 'aucun'} ${word}`;
  return `${count} ${word}${count > 1 ? 's' : ''}`;
}
