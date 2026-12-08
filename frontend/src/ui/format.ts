import type { Role } from '../api/types';

const dateTime = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
const date = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' });

export const formatDateTime = (iso: string | null) => (iso ? dateTime.format(new Date(iso)) : '—');
export const formatDate = (iso: string | null) => (iso ? date.format(new Date(iso)) : '—');

export const ROLE_LABELS: Record<Role, string> = {
  STUDENT: 'Compte personnel',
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

// Les jours du calendrier sont des dates locales « AAAA-MM-JJ », sans fuseau.
export function isoDay(value: Date = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${value.getFullYear()}-${two(value.getMonth() + 1)}-${two(value.getDate())}`;
}
export const parseDay = (day: string) => new Date(`${day}T12:00:00`);
export function addDays(day: string, count: number): string {
  const value = parseDay(day);
  value.setDate(value.getDate() + count);
  return isoDay(value);
}
export const mondayOf = (day: string) => addDays(day, -((parseDay(day).getDay() + 6) % 7));

const longDay = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const shortDay = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
export const formatLongDay = (day: string) => longDay.format(parseDay(day));
export const formatShortDay = (day: string) => shortDay.format(parseDay(day));
/** Une date « AAAA-MM-JJ » (échéance), au format court habituel. */
export const formatDay = (day: string | null) => (day ? date.format(parseDay(day)) : '—');

/** Dates habituelles d'un semestre de l'année universitaire en cours (modifiables à la planification). */
export function semesterDates(semester: 1 | 2, now = new Date()): { startsOn: string; endsOn: string } {
  const year = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
  return semester === 1
    ? { startsOn: `${year}-10-05`, endsOn: `${year + 1}-01-29` }
    : { startsOn: `${year + 1}-02-15`, endsOn: `${year + 1}-06-25` };
}

/** L'année universitaire commence en août (même règle qu'enrollment-service). */
export function academicYear(day = isoDay()) {
  const [year, month] = day.split('-').map(Number);
  const start = month >= 8 ? year : year - 1;
  return `${start}-${start + 1}`;
}
