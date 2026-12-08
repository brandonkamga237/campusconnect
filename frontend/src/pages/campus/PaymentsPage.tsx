import { Check, Settings2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { enrollmentsApi, money, paymentsApi, type Fee, type FeeKind, type Invoice, type PaymentMethod } from '../../api/campus';
import { useAuth } from '../../auth/useAuth';
import { Button, EmptyState, ErrorAlert, Loading, Modal, PageHeader, SearchInput, SelectField, TextField, useToast } from '../../ui';
import { formatDate } from '../../ui/format';
import { useAction, useQuery, useTitle } from '../../ui/hooks';
import { Table, Tag, useRefresh } from './shared';

const STATUS = {
  PENDING: <Tag tone="wait">À payer</Tag>,
  PAID: <Tag tone="good">Payé</Tag>,
  CANCELLED: <Tag tone="off">Annulé</Tag>,
  REFUND_DUE: <Tag tone="wait">À rembourser</Tag>,
};

export function PaymentsPage() {
  const { isAdmin } = useAuth();
  return isAdmin ? <CashDesk /> : <MyFees />;
}

/** L'étudiant : trois versements, l'un après l'autre. */
function MyFees() {
  useTitle('Frais et paiements');
  const [paying, setPaying] = useState<Invoice | null>(null);
  const { data, error, reload } = useQuery('my-fees', async () => {
    const [fees, invoices, applications] = await Promise.all([paymentsApi.fees(), paymentsApi.mine(), enrollmentsApi.mine()]);
    return { fees, invoices: invoices.filter((i) => i.status !== 'CANCELLED'), applications };
  });
  useRefresh(reload);
  // Une liste par inscription, la plus récente d'abord ; avant validation du dossier, les tarifs seuls.
  const ids = [...new Set(data?.invoices.map((i) => i.enrollmentId))];
  const groups: { id: string; lines: (Fee & Partial<Invoice>)[] }[] = !data ? [] : ids.length
    ? ids.map((id) => ({ id, lines: data.invoices.filter((i) => i.enrollmentId === id) }))
    : [{ id: 'tarifs', lines: data.fees }];

  return (
    <>
      <PageHeader title="Frais et paiements">
        L’inscription et la 1re tranche ouvrent l’accès au campus. La 2e tranche se règle ensuite.
      </PageHeader>
      <ErrorAlert error={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data && data.invoices.length === 0 && <p className="muted">Vos factures seront créées dès que votre dossier sera validé. Voici les montants.</p>}
      {groups.map((group) => {
        const application = data!.applications.find((a) => a.id === group.id);
        const firstPaid = group.lines.some((l) => l.kind === 'TRANCHE_1' && l.status === 'PAID');
        return (
          <section key={group.id}>
            {groups.length > 1 && application && <h2>Année {application.academicYear} · {application.levelCode}</h2>}
            <ol className="fees">
              {group.lines.map((line, index) => (
                <li key={line.kind} className={line.status === 'PAID' ? 'is-paid' : undefined}>
                  <span className="enrol-mark" aria-hidden="true">{line.status === 'PAID' ? <Check /> : index + 1}</span>
                  <div>
                    <h2>{line.label}</h2>
                    <p>{line.status === 'PAID' ? `Payé le ${formatDate(line.paidAt!)} · reçu ${line.reference}` : line.status === 'REFUND_DUE' ? 'À rembourser' : line.id ? 'À payer' : ''}</p>
                  </div>
                  <strong>{money(line.amount)}</strong>
                  {line.status === 'PENDING' && (
                    <Button disabled={line.kind === 'TRANCHE_2' && !firstPaid} onClick={() => setPaying(line as Invoice)}>Payer</Button>
                  )}
                </li>
              ))}
            </ol>
          </section>
        );
      })}
      {paying && <PayModal invoice={paying} onClose={() => setPaying(null)} onPaid={reload} />}
    </>
  );
}

/** L'administration : toutes les factures, l'encaissement au guichet et les montants. */
function CashDesk() {
  useTitle('Paiements');
  const [search, setSearch] = useState('');
  const [pendingOnly, setPendingOnly] = useState(true);
  const [paying, setPaying] = useState<Invoice | null>(null);
  const [editing, setEditing] = useState(false);
  const { data, error, reload } = useQuery('cash-desk', paymentsApi.all);
  useRefresh(reload, 5000);
  const rows = (data ?? []).filter((i) =>
    (!pendingOnly || i.status === 'PENDING') && `${i.studentName} ${i.studentEmail}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <>
      <PageHeader title="Paiements" actions={<Button variant="secondary" icon={<Settings2 />} onClick={() => setEditing(true)}>Montants</Button>}>
        Encaissez au guichet et suivez ce qui reste à payer.
      </PageHeader>
      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Rechercher un étudiant" />
        <div className="segmented">
          <button type="button" aria-pressed={pendingOnly} onClick={() => setPendingOnly(true)}>À payer</button>
          <button type="button" aria-pressed={!pendingOnly} onClick={() => setPendingOnly(false)}>Toutes</button>
        </div>
      </div>
      <ErrorAlert error={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data && rows.length === 0 && <EmptyState title="Aucune facture ici" />}
      {rows.length > 0 && (
        <Table head={['Étudiant', 'Versement', 'Montant', 'État', '']}>
          {rows.map((i) => (
            <tr key={i.id}>
              <td><strong>{i.studentName}</strong><br /><small className="muted">{i.studentEmail}</small></td>
              <td>{i.label}</td>
              <td className="nowrap">{money(i.amount)}</td>
              <td>{STATUS[i.status]}{i.reference && <><br /><small className="muted">{i.reference}</small></>}</td>
              <td className="row-actions">{i.status === 'PENDING' && <Button variant="secondary" onClick={() => setPaying(i)}>Encaisser</Button>}</td>
            </tr>
          ))}
        </Table>
      )}
      {paying && <PayModal invoice={paying} counter onClose={() => setPaying(null)} onPaid={reload} />}
      {editing && <FeesForm onClose={() => setEditing(false)} />}
    </>
  );
}

function PayModal({ invoice, counter, onClose, onPaid }: { invoice: Invoice; counter?: boolean; onClose: () => void; onPaid: () => void }) {
  const [method, setMethod] = useState<PaymentMethod>(counter ? 'CASH' : 'MOBILE_MONEY');
  const action = useAction();
  const toast = useToast();
  const pay = async () => {
    if (await action.run(async () => { await paymentsApi.pay(invoice.id, method); })) {
      toast('Paiement enregistré.');
      onPaid();
      onClose();
    }
  };
  return (
    <Modal title={counter ? `Encaisser : ${invoice.studentName}` : 'Payer'} onClose={onClose}>
      <div className="modal-body">
        <p>{invoice.label} : <strong>{money(invoice.amount)}</strong></p>
        <SelectField label="Moyen de paiement" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} hint="Paiement simulé : aucune somme n’est débitée.">
          {counter && <option value="CASH">Espèces au guichet</option>}
          <option value="MOBILE_MONEY">Mobile Money</option>
          <option value="CARD">Carte bancaire</option>
        </SelectField>
        <ErrorAlert error={action.error} />
      </div>
      <footer>
        <Button variant="secondary" onClick={onClose}>Annuler</Button>
        <Button busy={action.busy} onClick={() => void pay()}>{counter ? 'Encaisser' : 'Payer'}</Button>
      </footer>
    </Modal>
  );
}

function FeesForm({ onClose }: { onClose: () => void }) {
  const fees = useQuery('fees', paymentsApi.fees);
  const [values, setValues] = useState<Partial<Record<FeeKind, string>>>({});
  const action = useAction();
  const toast = useToast();
  const value = (f: Fee) => values[f.kind] ?? String(f.amount);
  async function submit(event: FormEvent) {
    event.preventDefault();
    const body = Object.fromEntries(fees.data!.map((f) => [f.kind, Number(value(f))])) as Record<FeeKind, number>;
    if (await action.run(async () => { await paymentsApi.setFees(body); })) {
      toast('Montants enregistrés.');
      onClose();
    }
  }
  return (
    <Modal title="Montants de la scolarité" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="modal-body">
          {!fees.data && <Loading />}
          {fees.data?.map((f) => (
            <TextField key={f.kind} label={`${f.label} (FCFA)`} type="number" min={1} required value={value(f)}
              onChange={(e) => setValues({ ...values, [f.kind]: e.target.value })} />
          ))}
          <p className="muted">Les factures déjà émises ne changent pas.</p>
          <ErrorAlert error={fees.error ?? action.error} />
        </div>
        <footer>
          <Button variant="secondary" onClick={onClose}>Annuler</Button>
          <Button type="submit" busy={action.busy} disabled={!fees.data}>Enregistrer</Button>
        </footer>
      </form>
    </Modal>
  );
}
