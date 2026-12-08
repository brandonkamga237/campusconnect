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

/** Nom affichable déduit de l'adresse : « awa.ndiaye@… » devient « Awa Ndiaye ». */
export function displayName(email: string | null | undefined): string {
  if (!email) return '';
  return email.split('@')[0].split(/[._-]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
}
export const initials = (email: string) => displayName(email).split(' ').slice(0, 2).map((w) => w[0]).join('');

export const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
/** 0 = lundi, comme dans l'emploi du temps. */
export const todayIndex = () => (new Date().getDay() + 6) % 7;
