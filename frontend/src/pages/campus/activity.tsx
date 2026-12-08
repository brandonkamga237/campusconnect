import { BadgeCheck, CalendarDays, CircleX, ClipboardList, CreditCard, GraduationCap, Library, Trophy, UserRound, UserX } from 'lucide-react';
import type { CampusEvent } from '../../api/campus';
import { formatDateTime } from '../../ui/format';

// Le journal parle le langage du campus, pas celui du système.
const ACTIVITY: Record<string, [string, typeof Library]> = {
  'user.registered': ['Nouveau compte', UserRound],
  'user.email-verified': ['Adresse confirmée', BadgeCheck],
  'user.updated': ['Compte modifié', UserRound],
  'course.created': ['Matière ajoutée', Library],
  'course.updated': ['Matière modifiée', Library],
  'enrollment.created': ['Dossier déposé', ClipboardList],
  'enrollment.approved': ['Dossier validé', BadgeCheck],
  'enrollment.rejected': ['Dossier refusé', CircleX],
  'enrollment.confirmed': ['Nouvel inscrit', GraduationCap],
  'enrollment.cancelled': ['Inscription annulée', CircleX],
  'payment.succeeded': ['Paiement reçu', CreditCard],
  'grade.published': ['Note publiée', Trophy],
  'attendance.absence-recorded': ['Absence signalée', UserX],
  'timetable.session-scheduled': ['Cours planifié', CalendarDays],
  'timetable.session-cancelled': ['Séance annulée', CircleX],
};

export function ActivityList({ events }: { events: CampusEvent[] }) {
  if (events.length === 0) return <p className="muted">Rien à signaler pour le moment.</p>;
  return (
    <ul className="activity">
      {events.map((e) => {
        const [label, Icon] = ACTIVITY[e.type] ?? ['Mise à jour', Library];
        return (
          <li key={e.id}>
            <Icon aria-hidden="true" />
            <span><strong>{label}</strong>{e.type.startsWith('user.') ? '' : e.detail}</span>
            <small>{formatDateTime(e.occurredAt)}</small>
          </li>
        );
      })}
    </ul>
  );
}
