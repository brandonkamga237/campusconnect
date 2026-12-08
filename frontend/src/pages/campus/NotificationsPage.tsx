import { CheckCheck } from 'lucide-react';
import { notificationsApi } from '../../api/campus';
import { Button, EmptyState, ErrorAlert, Loading, PageHeader } from '../../ui';
import { formatDateTime } from '../../ui/format';
import { useQuery, useTitle } from '../../ui/hooks';
import { Tag, useRefresh } from './shared';

export function NotificationsPage() {
  useTitle('Notifications');
  const { data, error, reload } = useQuery('notifications', notificationsApi.mine);
  useRefresh(reload, 5000);
  return (
    <>
      <PageHeader title="Notifications" actions={
        <Button variant="secondary" icon={<CheckCheck />} disabled={!data?.some((n) => !n.read)}
          onClick={() => void notificationsApi.readAll().then(reload)}>Tout marquer comme lu</Button>}>
        Inscriptions, paiements, notes et absences.
      </PageHeader>
      <ErrorAlert error={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data?.length === 0 && <EmptyState title="Rien de nouveau" />}
      {data && data.length > 0 && (
        <section className="card">
          <ul className="simple-list">
            {data.map((n) => (
              <li key={n.id}>
                <span><strong>{n.title}</strong> {!n.read && <Tag tone="wait">Nouveau</Tag>}<br />{n.message}</span>
                <small>{formatDateTime(n.createdAt)}</small>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
