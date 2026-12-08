import { useState } from 'react';
import { enrollmentsApi, money, paymentsApi, type Enrollment, type Invoice, type PaymentMethod } from '../../api/campus';
import { useAuth } from '../../auth/useAuth';
import { Button, ConfirmModal, EmptyState, ErrorAlert, Loading, Modal, PageHeader, SelectField, useToast } from '../../ui';
import { displayName, formatDate } from '../../ui/format';
import { useAction, useQuery, useTitle } from '../../ui/hooks';
import { Table, Tag, useRefresh } from './shared';

const STATUS = {
  PENDING_PAYMENT: <Tag tone="wait">Paiement attendu</Tag>,
  CONFIRMED: <Tag tone="good">Confirmée</Tag>,
  CANCELLED: <Tag tone="off">Annulée</Tag>,
};
const PAID = { PENDING: 'À payer', PAID: 'Payé', CANCELLED: 'Annulé', REFUND_DUE: 'À rembourser' };

export function EnrollmentsPage() {
  const { isAdmin } = useAuth();
  const title = isAdmin ? 'Inscriptions et paiements' : 'Mes inscriptions';
  useTitle(title);
  const [paying, setPaying] = useState<Invoice | null>(null);
  const [cancelling, setCancelling] = useState<Enrollment | null>(null);

  const { data, error, reload } = useQuery('enrollments', async () => {
    const [enrollments, invoices] = await Promise.all(
      isAdmin ? [enrollmentsApi.all(), paymentsApi.all()] : [enrollmentsApi.mine(), paymentsApi.mine()]);
    return { enrollments, invoices: new Map(invoices.map((i) => [i.enrollmentId, i])) };
  });
  useRefresh(reload);

  return (
    <>
      <PageHeader title={title}>{isAdmin ? 'Qui suit quoi, et ce qui reste à encaisser.' : 'Réglez vos frais pour confirmer votre place.'}</PageHeader>
      <ErrorAlert error={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data?.enrollments.length === 0 && <EmptyState title="Aucune inscription">Choisissez un cours dans le catalogue.</EmptyState>}
      {data && data.enrollments.length > 0 && (
        <Table head={['Cours', ...(isAdmin ? ['Étudiant'] : []), 'Date', 'Frais', 'Facture', 'Inscription', '']}>
          {data.enrollments.map((e) => {
            const invoice = data.invoices.get(e.id);
            return (
              <tr key={e.id}>
                <td><strong>{e.courseTitle}</strong></td>
                {isAdmin && <td>{displayName(e.studentEmail)}</td>}
                <td className="nowrap">{formatDate(e.createdAt)}</td>
                <td className="nowrap">{money(e.fee)}</td>
                <td>{invoice ? <>{PAID[invoice.status]}{invoice.reference && <small> · {invoice.reference}</small>}</> : '—'}</td>
                <td>{STATUS[e.status]}</td>
                <td className="row-actions">
                  {!isAdmin && invoice?.status === 'PENDING' && <Button onClick={() => setPaying(invoice)}>Payer</Button>}
                  {e.status !== 'CANCELLED' && <Button variant="ghost" onClick={() => setCancelling(e)}>Annuler</Button>}
                </td>
              </tr>
            );
          })}
        </Table>
      )}
      {paying && <PayModal invoice={paying} onClose={() => setPaying(null)} onPaid={reload} />}
      {cancelling && (
        <ConfirmModal title="Annuler l’inscription" confirmLabel="Annuler l’inscription" onClose={() => setCancelling(null)}
          onConfirm={async () => { await enrollmentsApi.cancel(cancelling.id); reload(); }}>
          L’inscription à « {cancelling.courseTitle} » sera annulée et la place libérée.
        </ConfirmModal>
      )}
    </>
  );
}

function PayModal({ invoice, onClose, onPaid }: { invoice: Invoice; onClose: () => void; onPaid: () => void }) {
  const [method, setMethod] = useState<PaymentMethod>('MOBILE_MONEY');
  const action = useAction();
  const toast = useToast();
  const pay = async () => {
    if (await action.run(async () => { await paymentsApi.pay(invoice.id, method); })) {
      toast('Paiement accepté.');
      onPaid();
      onClose();
    }
  };
  return (
    <Modal title="Payer les frais" onClose={onClose}>
      <div className="modal-body">
        <p>{invoice.courseTitle} : <strong>{money(invoice.amount)}</strong></p>
        <SelectField label="Moyen de paiement" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} hint="Paiement simulé : aucune somme n’est débitée.">
          <option value="MOBILE_MONEY">Mobile Money</option>
          <option value="CARD">Carte bancaire</option>
        </SelectField>
        <ErrorAlert error={action.error} />
      </div>
      <footer>
        <Button variant="secondary" onClick={onClose}>Annuler</Button>
        <Button busy={action.busy} onClick={() => void pay()}>Payer</Button>
      </footer>
    </Modal>
  );
}
