import type { Meeting } from '../api/campus';
import { Tag } from '../pages/campus/shared';

const hour = (iso: string) => new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

/** Où en est l'appel d'une séance, d'après le calendrier (calculé par attendance-service). */
export function RollTag({ meeting: m }: { meeting: Meeting }) {
  if (m.called) return <Tag tone="good">{m.state === 'OPEN' ? 'Appel fait, modifiable ce jour' : 'Appel fait'}</Tag>;
  if (m.state === 'OPEN') return <Tag tone="wait">Appel à faire</Tag>;
  if (m.state === 'UPCOMING') return <Tag tone="info">Ouvre à {hour(m.opensAt)}</Tag>;
  return <Tag tone="late">Appel manqué</Tag>;
}

/** L'enseignant peut faire ou corriger l'appel ; l'administration peut aussi corriger une séance close. */
export const canCall = (m: Meeting, admin = false) => m.state === 'OPEN' || (admin && m.state === 'CLOSED');
