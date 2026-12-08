import { ArrowRight, CalendarDays, MapPin } from 'lucide-react';
import { Link } from 'react-router';
import type { Session } from '../../api/campus';
import { formatLongDay, isoDay } from '../../ui/format';

/** La première séance qui n'est pas terminée (la liste arrive triée par date et heure). */
export function nextSession(sessions: Session[]): Session | undefined {
  const today = isoDay();
  const now = new Date().toTimeString().slice(0, 5);
  return sessions.find((s) => !s.cancelled && (s.day > today || (s.day === today && s.endsAt > now)));
}

export function NextSession({ session }: { session: Session | undefined }) {
  return (
    <section className="ticket">
      <p className="ticket-label"><CalendarDays aria-hidden="true" />Prochaine séance</p>
      {session ? (
        <>
          <h2>{session.courseTitle}</h2>
          <p className="ticket-when">{session.day === isoDay() ? 'Aujourd’hui' : formatLongDay(session.day)} · {session.startsAt} – {session.endsAt}</p>
          <p className="ticket-room"><MapPin aria-hidden="true" />{session.room}</p>
        </>
      ) : <h2>Rien de planifié pour l’instant</h2>}
      <Link to="/timetable">Voir le calendrier<ArrowRight aria-hidden="true" /></Link>
    </section>
  );
}
