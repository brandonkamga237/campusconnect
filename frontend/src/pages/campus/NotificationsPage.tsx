import {
  Bell, CalendarX, Check, CheckCheck, ClipboardList, CreditCard, Trash2, Trophy, UserRound, UserX, Users,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { notificationsApi, type Notification, type NotificationKind } from '../../api/campus';
import { Button, ConfirmModal, EmptyState, ErrorAlert, IconButton, Loading, PageHeader } from '../../ui';
import { isoDay, addDays, formatLongDay } from '../../ui/format';
import { useAction, useQuery, useTitle } from '../../ui/hooks';
import { NOTIFICATIONS_CHANGED } from '../AppLayout';
import { useRefresh } from './shared';

const KINDS: Record<NotificationKind, { icon: LucideIcon; label: string; tone: string }> = {
  enrollment: { icon: ClipboardList, label: 'Inscription', tone: 'brand' },
  payment: { icon: CreditCard, label: 'Paiement', tone: 'sun' },
  grade: { icon: Trophy, label: 'Note', tone: 'sky' },
  attendance: { icon: UserX, label: 'Présence', tone: 'danger' },
  timetable: { icon: CalendarX, label: 'Emploi du temps', tone: 'violet' },
  class: { icon: Users, label: 'Classe', tone: 'brand' },
  account: { icon: UserRound, label: 'Compte', tone: 'neutral' },
  info: { icon: Bell, label: 'Information', tone: 'neutral' },
};

const time = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

/** « Aujourd'hui », « Hier », puis la date. */
function dayLabel(day: string) {
  if (day === isoDay()) return 'Aujourd’hui';
  if (day === addDays(isoDay(), -1)) return 'Hier';
  return formatLongDay(day);
}

const changed = () => window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));

export function NotificationsPage() {
  useTitle('Notifications');
  const navigate = useNavigate();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [clearing, setClearing] = useState<'read' | 'all' | null>(null);
  const action = useAction();
  // La liste montre les 200 plus récentes ; le nombre de non lues, lui, compte tout.
  const { data, error, reload } = useQuery('notifications', async () => {
    const [items, { count }] = await Promise.all([notificationsApi.mine(), notificationsApi.unread()]);
    return Object.assign(items, { unread: count });
  });
  useRefresh(reload, 10000);

  const run = (work: () => Promise<unknown>) => action.run(async () => { await work(); reload(); changed(); });
  const unread = data?.unread ?? 0;
  const total = data ? `${data.length}${data.length >= 200 ? '+' : ''}` : '';
  const shown = (data ?? []).filter((n) => !unreadOnly || !n.read);
  const groups = new Map<string, Notification[]>();
  for (const n of shown) {
    const day = isoDay(new Date(n.createdAt));
    groups.set(day, [...(groups.get(day) ?? []), n]);
  }

  async function open(n: Notification) {
    if (!n.read) await run(() => notificationsApi.read(n.id));
    if (n.link) navigate(n.link);
  }

  return (
    <>
      <PageHeader title="Notifications" actions={
        <>
          <Button variant="secondary" icon={<CheckCheck />} disabled={!unread} onClick={() => void run(notificationsApi.readAll)}>Tout marquer comme lu</Button>
          <Button variant="ghost" icon={<Trash2 />} disabled={!data?.length} onClick={() => setClearing(data?.some((n) => n.read) ? 'read' : 'all')}>Vider</Button>
        </>
      }>
        {unread ? `${unread} non lue${unread > 1 ? 's' : ''}. ` : 'Tout est lu. '}Cliquez sur une notification pour ouvrir la page concernée.
      </PageHeader>
      <div className="segmented">
        <button type="button" aria-pressed={!unreadOnly} onClick={() => setUnreadOnly(false)}>Toutes <span>{total}</span></button>
        <button type="button" aria-pressed={unreadOnly} onClick={() => setUnreadOnly(true)}>Non lues <span>{unread || ''}</span></button>
      </div>
      <ErrorAlert error={error ?? action.error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data && shown.length === 0 && (
        <EmptyState title={unreadOnly ? 'Aucune notification non lue' : 'Rien de nouveau'}>
          {unreadOnly ? 'Vous êtes à jour.' : 'Les inscriptions, paiements, notes, absences et changements de séances s’afficheront ici.'}
        </EmptyState>
      )}
      {[...groups].map(([day, items]) => (
        <section key={day} className="notif-day">
          <h2>{dayLabel(day)}</h2>
          <ul className="notifs">
            {items.map((n) => {
              const kind = KINDS[n.kind] ?? KINDS.info;
              const Icon = kind.icon;
              return (
                <li key={n.id} className={n.read ? undefined : 'is-unread'}>
                  <button type="button" className="notif-main" onClick={() => void open(n)}>
                    <span className={`notif-icon tone-${kind.tone}`}><Icon aria-hidden="true" /></span>
                    <span className="notif-text">
                      <strong>{n.title}</strong>
                      <span>{n.message}</span>
                      <small>{kind.label}{n.forRole ? ' · administration' : ''} · {time.format(new Date(n.createdAt))}</small>
                    </span>
                    {!n.read && <span className="notif-dot" aria-label="Non lue" />}
                  </button>
                  <span className="notif-actions">
                    {!n.read && <IconButton label="Marquer comme lue" onClick={() => void run(() => notificationsApi.read(n.id))}><Check /></IconButton>}
                    <IconButton label="Supprimer" onClick={() => void run(() => notificationsApi.remove(n.id))}><Trash2 /></IconButton>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {clearing && (
        <ClearModal hasRead={!!data?.some((n) => n.read)} choice={clearing} onChoice={setClearing} onClose={() => setClearing(null)}
          onConfirm={async () => { await notificationsApi.clear(clearing === 'read'); reload(); changed(); }} />
      )}
    </>
  );
}

function ClearModal({ hasRead, choice, onChoice, onConfirm, onClose }: {
  hasRead: boolean; choice: 'read' | 'all'; onChoice: (c: 'read' | 'all') => void; onConfirm: () => Promise<void>; onClose: () => void;
}) {
  return (
    <ConfirmModal title="Vider les notifications" confirmLabel={choice === 'read' ? 'Supprimer les lues' : 'Tout supprimer'} onClose={onClose} onConfirm={onConfirm}>
      <span className="checks clear-choice">
        <label><input type="radio" name="clear" checked={choice === 'read'} disabled={!hasRead} onChange={() => onChoice('read')} />Seulement les notifications déjà lues</label>
        <label><input type="radio" name="clear" checked={choice === 'all'} onChange={() => onChoice('all')} />Toutes les notifications, lues ou non</label>
      </span>
      Elles disparaissent pour vous seul ; cette action est définitive.
    </ConfirmModal>
  );
}
