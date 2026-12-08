import { useSyncExternalStore } from 'react';
import { coursesApi, type Course } from '../api/campus';
import { useAuth } from '../auth/useAuth';
import { useQuery } from '../ui/hooks';

/** Une classe de l'enseignant : une filière et un niveau, avec les matières qu'il y enseigne. */
export interface TeacherClass { key: string; label: string; fieldId: string; levelId: string; courses: Course[] }

// La classe choisie est partagée par toutes les pages de l'enseignant et gardée d'une visite à l'autre.
const STORAGE = 'campusconnect.classe';
const CHANGED = 'campusconnect:classe';
const read = () => localStorage.getItem(STORAGE);
const subscribe = (notify: () => void) => {
  window.addEventListener(CHANGED, notify);
  window.addEventListener('storage', notify);
  return () => { window.removeEventListener(CHANGED, notify); window.removeEventListener('storage', notify); };
};
export function chooseClass(key: string) {
  localStorage.setItem(STORAGE, key);
  window.dispatchEvent(new Event(CHANGED));
}

export function classesOf(courses: Course[]): TeacherClass[] {
  const byKey = new Map<string, TeacherClass>();
  for (const c of courses) {
    const key = `${c.fieldId}:${c.levelId}`;
    if (!byKey.has(key)) byKey.set(key, { key, label: `${c.fieldName} ${c.levelCode}`, fieldId: c.fieldId, levelId: c.levelId, courses: [] });
    byKey.get(key)!.courses.push(c);
  }
  return [...byKey.values()].sort((a, b) => a.label.localeCompare(b.label, 'fr'));
}

/** Les classes de l'enseignant connecté et celle qu'il a choisie (la première par défaut). */
export function useTeacherClasses() {
  const { user } = useAuth();
  const stored = useSyncExternalStore(subscribe, read);
  const { data, error, reload } = useQuery(`teacher-classes:${user?.id}`, () => coursesApi.list({ mine: true }));
  const classes = data ? classesOf(data) : undefined;
  const current = classes?.find((c) => c.key === stored) ?? classes?.[0];
  return { classes, current, error, reload };
}

/** Le choix de la classe, dans la barre latérale : tout l'espace enseignant suit. */
export function ClassSwitcher() {
  const { classes, current } = useTeacherClasses();
  if (!classes?.length || !current) return null;
  return (
    <label className="class-switcher">
      <span>Ma classe</span>
      <select value={current.key} onChange={(e) => chooseClass(e.target.value)}>
        {classes.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
      </select>
    </label>
  );
}
