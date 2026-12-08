import { Check, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { fieldsApi, levelsApi } from '../../api/academic';
import { enrollmentsApi, type Application, type ApplicationStatus } from '../../api/campus';
import { Button, ConfirmModal, EmptyState, ErrorAlert, Loading, Modal, PageHeader, TextField, useToast } from '../../ui';
import { formatDate } from '../../ui/format';
import { useAction, useQuery, useTitle } from '../../ui/hooks';
import { Table, useRefresh } from './shared';

const TABS: { status: ApplicationStatus; label: string }[] = [
  { status: 'SUBMITTED', label: 'À valider' },
  { status: 'APPROVED', label: 'En attente de paiement' },
  { status: 'ENROLLED', label: 'Inscrits' },
  { status: 'REJECTED', label: 'Refusés' },
  { status: 'CANCELLED', label: 'Annulés' },
];

/** L'administration examine les dossiers : elle valide, refuse ou annule. */
export function EnrollmentsPage() {
  useTitle('Dossiers d’inscription');
  const [tab, setTab] = useState<ApplicationStatus>('SUBMITTED');
  const [rejecting, setRejecting] = useState<Application | null>(null);
  const [cancelling, setCancelling] = useState<Application | null>(null);
  const action = useAction();
  const toast = useToast();

  const { data, error, reload } = useQuery('applications', async () => {
    const [applications, fields, levels] = await Promise.all([enrollmentsApi.all(), fieldsApi.all(), levelsApi.list()]);
    return {
      applications,
      // Les libellés viennent du référentiel, pas de ce que le candidat a envoyé.
      fields: new Map(fields.map((f) => [f.id, f.name])),
      levels: new Map(levels.map((l) => [l.id, l.code])),
    };
  });
  useRefresh(reload, 5000);

  const rows = data?.applications.filter((a) => a.status === tab) ?? [];
  const classOf = (a: Application) => ({ fieldName: data?.fields.get(a.fieldId), levelCode: data?.levels.get(a.levelId) });
  const approve = (a: Application) => action.run(async () => {
    const { fieldName, levelCode } = classOf(a);
    await enrollmentsApi.approve(a.id, { fieldName: fieldName ?? a.fieldName, levelCode: levelCode ?? a.levelCode });
    toast(`Dossier de ${a.fullName} validé.`);
    reload();
  });

  return (
    <>
      <PageHeader title="Dossiers d’inscription">Validez les dossiers : les factures sont alors créées automatiquement.</PageHeader>
      <div className="segmented segmented-wrap">
        {TABS.map((t) => (
          <button key={t.status} type="button" aria-pressed={tab === t.status} onClick={() => setTab(t.status)}>
            {t.label} <span>{data?.applications.filter((a) => a.status === t.status).length ?? ''}</span>
          </button>
        ))}
      </div>
      <ErrorAlert error={error ?? action.error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data && rows.length === 0 && <EmptyState title="Aucun dossier ici" />}
      {rows.length > 0 && (
        <Table head={['Personne', 'Classe demandée', 'Dernier diplôme', 'Déposé le', '']}>
          {rows.map((a) => {
            const { fieldName, levelCode } = classOf(a);
            return (
              <tr key={a.id}>
                <td><strong>{a.fullName}</strong><br /><small className="muted">{a.studentEmail} · {a.phone}</small>{a.matricule && <><br /><small>Matricule {a.matricule}</small></>}</td>
                <td>{fieldName ?? <em>Filière inconnue</em>} · {levelCode ?? '?'}{a.reason && <><br /><small className="muted">{a.reason}</small></>}</td>
                <td>{a.lastDiploma}</td>
                <td className="nowrap">{formatDate(a.createdAt)}</td>
                <td className="row-actions">
                  {a.status === 'SUBMITTED' && (
                    <>
                      <Button icon={<Check />} busy={action.busy} disabled={!fieldName || !levelCode} onClick={() => void approve(a)}>Valider</Button>
                      <Button variant="ghost" icon={<X />} onClick={() => setRejecting(a)}>Refuser</Button>
                    </>
                  )}
                  {(a.status === 'APPROVED' || a.status === 'ENROLLED') && <Button variant="ghost" onClick={() => setCancelling(a)}>Annuler</Button>}
                </td>
              </tr>
            );
          })}
        </Table>
      )}
      {rejecting && <RejectForm application={rejecting} onClose={() => setRejecting(null)} onDone={reload} />}
      {cancelling && (
        <ConfirmModal title="Annuler l’inscription" confirmLabel="Annuler l’inscription" onClose={() => setCancelling(null)}
          onConfirm={async () => { await enrollmentsApi.cancel(cancelling.id); reload(); }}>
          {cancelling.fullName} perdra son accès au campus. Les sommes déjà payées seront à rembourser.
        </ConfirmModal>
      )}
    </>
  );
}

function RejectForm({ application, onClose, onDone }: { application: Application; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const action = useAction();
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await action.run(async () => { await enrollmentsApi.reject(application.id, reason); })) {
      onDone();
      onClose();
    }
  }
  return (
    <Modal title={`Refuser le dossier de ${application.fullName}`} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="modal-body">
          <TextField label="Motif communiqué au candidat" required maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />
          <ErrorAlert error={action.error} />
        </div>
        <footer>
          <Button variant="secondary" onClick={onClose}>Annuler</Button>
          <Button type="submit" variant="danger" busy={action.busy}>Refuser</Button>
        </footer>
      </form>
    </Modal>
  );
}
