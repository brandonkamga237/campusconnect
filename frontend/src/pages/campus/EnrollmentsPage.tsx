import { Check, Download, FileText, FolderOpen, X } from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { fieldsApi, levelsApi } from '../../api/academic';
import { enrollmentsApi, type Application, type ApplicationStatus } from '../../api/campus';
import type { StudyLevel } from '../../api/types';
import { Alert, Button, ConfirmModal, EmptyState, ErrorAlert, Loading, Modal, PageHeader, SelectField, TextField, useToast } from '../../ui';
import { formatDate, formatDateTime } from '../../ui/format';
import { useAction, useQuery, useTitle } from '../../ui/hooks';
import { Table, Tag, useRefresh } from './shared';

// Les brouillons (frais d'étude non payés) ne sont pas encore transmis : ils n'apparaissent pas ici.
const TABS: { status: ApplicationStatus; label: string }[] = [
  { status: 'SUBMITTED', label: 'À étudier' },
  { status: 'APPROVED', label: 'En attente des frais d’inscription' },
  { status: 'ENROLLED', label: 'Inscrits' },
  { status: 'REJECTED', label: 'Refusés' },
  { status: 'CANCELLED', label: 'Annulés' },
];
const STATUS_TAGS: Record<ApplicationStatus, ReactNode> = {
  DRAFT: <Tag tone="info">Brouillon</Tag>,
  SUBMITTED: <Tag tone="wait">À étudier</Tag>,
  APPROVED: <Tag tone="info">Validé, frais d’inscription attendus</Tag>,
  ENROLLED: <Tag tone="good">Inscrit</Tag>,
  REJECTED: <Tag tone="off">Refusé</Tag>,
  CANCELLED: <Tag tone="off">Annulé</Tag>,
};

/** L'administration étudie les dossiers : elle ouvre chacun, puis le valide, le refuse ou l'annule. */
export function EnrollmentsPage() {
  useTitle('Dossiers de candidature');
  const [tab, setTab] = useState<ApplicationStatus>('SUBMITTED');
  const [opened, setOpened] = useState<Application | null>(null);

  const { data, error, reload } = useQuery('applications', async () => {
    const [applications, fields, levels] = await Promise.all([enrollmentsApi.all(), fieldsApi.all(), levelsApi.list()]);
    return {
      applications,
      // Les libellés viennent du référentiel, pas de ce que le candidat a envoyé.
      fields: new Map(fields.map((f) => [f.id, f.name])),
      levels: new Map(levels.map((l) => [l.id, l.code])),
      levelList: levels,
    };
  });
  useRefresh(reload, 5000);

  const rows = data?.applications.filter((a) => a.status === tab) ?? [];
  const classOf = (a: Application) => ({ fieldName: data?.fields.get(a.fieldId), levelCode: data?.levels.get(a.levelId) });

  return (
    <>
      <PageHeader title="Dossiers de candidature">
        Ouvrez chaque dossier pour l’étudier. Les dossiers n’arrivent ici qu’une fois les frais d’étude payés.
      </PageHeader>
      <div className="segmented segmented-wrap">
        {TABS.map((t) => (
          <button key={t.status} type="button" aria-pressed={tab === t.status} onClick={() => setTab(t.status)}>
            {t.label} <span>{data?.applications.filter((a) => a.status === t.status).length ?? ''}</span>
          </button>
        ))}
      </div>
      <ErrorAlert error={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data && rows.length === 0 && <EmptyState title="Aucun dossier ici" />}
      {rows.length > 0 && (
        <Table head={['Candidat', 'Classe demandée', 'Dernier diplôme', 'Déposé le', '']}>
          {rows.map((a) => {
            const { fieldName, levelCode } = classOf(a);
            return (
              <tr key={a.id}>
                <td>
                  <strong>{a.lastName ? `${a.lastName.toUpperCase()} ${a.firstName}` : a.fullName}</strong>
                  <br /><small className="muted">{a.studentEmail}</small>
                  {a.matricule && <><br /><small>Matricule {a.matricule}</small></>}
                </td>
                <td>{fieldName ?? <em>Filière inconnue</em>} · {levelCode ?? '?'}{a.reason && <><br /><small className="muted">{a.reason}</small></>}</td>
                <td>{a.lastDiploma}{a.document && <FileText className="inline-icon" aria-label="justificatif joint" />}</td>
                <td className="nowrap">{formatDate(a.createdAt)}</td>
                <td className="row-actions">
                  <Button variant={a.status === 'SUBMITTED' ? 'primary' : 'secondary'} icon={<FolderOpen />} onClick={() => setOpened(a)}>Ouvrir</Button>
                </td>
              </tr>
            );
          })}
        </Table>
      )}
      {opened && data && (
        <DossierModal application={opened} {...classOf(opened)} levels={data.levelList} onClose={() => setOpened(null)} onChanged={reload} />
      )}
    </>
  );
}

/** Le justificatif : téléchargé avec le jeton de l'administrateur, puis affiché depuis la mémoire du navigateur. */
function DocumentPreview({ application }: { application: Application }) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    let objectUrl: string | null = null;
    enrollmentsApi.document(application.id).then(
      (blob) => { objectUrl = URL.createObjectURL(blob); setUrl(objectUrl); },
      setError,
    );
    return () => { if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [application.id]);

  const doc = application.document;
  if (!doc) return <p className="muted">Aucun justificatif : dossier de réinscription d’un étudiant déjà connu.</p>;
  if (error) return <ErrorAlert error={error} />;
  if (!url) return <Loading />;
  return (
    <figure className="doc-preview">
      {doc.contentType === 'application/pdf'
        ? <iframe src={url} title={`Justificatif : ${doc.fileName}`} />
        : <img src={url} alt={`Justificatif : ${doc.fileName}`} />}
      <figcaption>
        <span>{doc.fileName}</span>
        <a className="btn btn-ghost" href={url} download={doc.fileName}><Download aria-hidden="true" />Télécharger</a>
      </figcaption>
    </figure>
  );
}

interface DossierProps {
  application: Application; fieldName?: string; levelCode?: string; levels: StudyLevel[]; onClose: () => void; onChanged: () => void;
}

/** Le dossier complet : identité, diplôme et justificatif, classe demandée ; et la décision. */
function DossierModal({ application: a, fieldName, levelCode, levels, onClose, onChanged }: DossierProps) {
  const [rejecting, setRejecting] = useState(false);
  // Par défaut, le niveau demandé (donné par le diplôme) ; un autre niveau = admission par équivalence.
  const [granted, setGranted] = useState(a.levelId);
  const grantedLevel = levels.find((l) => l.id === granted);
  const [cancelling, setCancelling] = useState(false);
  const action = useAction();
  const toast = useToast();
  const name = a.lastName ? `${a.lastName.toUpperCase()} ${a.firstName}` : a.fullName;

  const approve = () => action.run(async () => {
    await enrollmentsApi.approve(a.id, granted !== a.levelId && grantedLevel
      ? { fieldName: fieldName ?? a.fieldName, levelCode: grantedLevel.code, levelId: grantedLevel.id }
      : { fieldName: fieldName ?? a.fieldName, levelCode: levelCode ?? a.levelCode });
    toast(`Dossier de ${a.fullName} validé : ses frais d’inscription sont à payer.`);
    onChanged();
    onClose();
  });

  if (rejecting) return <RejectForm application={a} onClose={() => setRejecting(false)} onDone={() => { onChanged(); onClose(); }} />;
  if (cancelling) {
    return (
      <ConfirmModal title="Annuler l’inscription" confirmLabel="Annuler l’inscription" onClose={() => setCancelling(false)}
        onConfirm={async () => { await enrollmentsApi.cancel(a.id); onChanged(); onClose(); }}>
        {a.fullName} perdra son accès au campus. Les sommes déjà payées, sauf les frais d’étude de dossier, seront à rembourser.
      </ConfirmModal>
    );
  }

  return (
    <Modal title={`Dossier de ${name}`} onClose={onClose} wide>
      <div className="modal-body dossier">
        <div className="dossier-facts">
          <p>{STATUS_TAGS[a.status]}</p>
          {a.status === 'REJECTED' && a.reason && <Alert tone="info">Motif du refus : {a.reason}</Alert>}
          <section>
            <h3>Identité</h3>
            <dl>
              <div><dt>Nom</dt><dd>{a.lastName ?? '—'}</dd></div>
              <div><dt>Prénom(s)</dt><dd>{a.firstName ?? '—'}</dd></div>
              <div><dt>N° de CNI</dt><dd>{a.nationalId ?? '—'}</dd></div>
              <div><dt>Téléphone</dt><dd>{a.phone}</dd></div>
              <div><dt>Email</dt><dd>{a.studentEmail}</dd></div>
              {a.matricule && <div><dt>Matricule</dt><dd>{a.matricule}</dd></div>}
            </dl>
          </section>
          <section>
            <h3>Candidature</h3>
            <dl>
              <div><dt>Dernier diplôme</dt><dd>{a.lastDiploma}</dd></div>
              <div><dt>Filière souhaitée</dt><dd>{fieldName ?? <em>Filière inconnue</em>}</dd></div>
              <div><dt>Niveau demandé</dt><dd>{levelCode ?? '?'}</dd></div>
              <div><dt>Année</dt><dd>{a.academicYear}</dd></div>
              <div><dt>Déposé le</dt><dd>{formatDateTime(a.createdAt)}</dd></div>
            </dl>
          </section>
        </div>
        {a.status === 'SUBMITTED' && (
          <SelectField label="Niveau accordé" value={granted} onChange={(e) => setGranted(e.target.value)}
            hint={granted === a.levelId ? 'Le niveau donné par le diplôme.' : 'Admission par équivalence : le dossier entre à ce niveau.'}>
            {levels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </SelectField>
        )}
        <section className="dossier-document">
          <h3>Justificatif du diplôme</h3>
          <DocumentPreview application={a} />
        </section>
        <ErrorAlert error={action.error} />
      </div>
      <footer>
        {a.status === 'SUBMITTED' && (
          <>
            <Button variant="ghost" icon={<X />} onClick={() => setRejecting(true)}>Refuser</Button>
            <Button icon={<Check />} busy={action.busy} disabled={!fieldName || !levelCode} onClick={() => void approve()}>Valider le dossier</Button>
          </>
        )}
        {(a.status === 'APPROVED' || a.status === 'ENROLLED') && (
          <Button variant="ghost" onClick={() => setCancelling(true)}>Annuler l’inscription</Button>
        )}
        {a.status !== 'SUBMITTED' && <Button variant="secondary" onClick={onClose}>Fermer</Button>}
      </footer>
    </Modal>
  );
}

function RejectForm({ application, onClose, onDone }: { application: Application; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const action = useAction();
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await action.run(async () => { await enrollmentsApi.reject(application.id, reason); })) {
      onDone();
    }
  }
  return (
    <Modal title={`Refuser le dossier de ${application.fullName}`} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="modal-body">
          <TextField label="Motif communiqué au candidat" required autoFocus maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)}
            hint="Le candidat pourra déposer un nouveau dossier ; les frais d’étude seront à repayer." />
          <ErrorAlert error={action.error} />
        </div>
        <footer>
          <Button variant="secondary" onClick={onClose}>Retour au dossier</Button>
          <Button type="submit" variant="danger" busy={action.busy}>Refuser</Button>
        </footer>
      </form>
    </Modal>
  );
}
