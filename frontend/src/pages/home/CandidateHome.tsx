import { ArrowRight, Bell, CalendarDays, Check, FileUp, Library, Lock, Trophy } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { fieldsApi, levelsApi } from '../../api/academic';
import {
  BAC_SERIES, coursesApi, DIPLOMAS, enrollmentsApi, MAX_DOCUMENT, money, paymentsApi,
  type Application, type Diploma, type DocumentUpload, type Invoice,
} from '../../api/campus';
import { Alert, Button, ConfirmModal, ErrorAlert, Loading, Modal, SelectField, TextField, useToast } from '../../ui';
import { useAction, useQuery } from '../../ui/hooks';
import { PayModal } from '../campus/PaymentsPage';
import { useRefresh } from '../campus/shared';

const OPEN = ['DRAFT', 'SUBMITTED', 'APPROVED'];

/** Le compte existe mais la personne n'est pas inscrite : on la guide, étape par étape. */
export function CandidateHome() {
  const [applying, setApplying] = useState(false);
  const [paying, setPaying] = useState<Invoice | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);
  const { data, error, reload } = useQuery('candidate', async () => {
    const [applications, fees, invoices] = await Promise.all([enrollmentsApi.mine(), paymentsApi.fees(), paymentsApi.mine()]);
    return { application: applications[0] as Application | undefined, fees, invoices };
  });
  useRefresh(reload, 5000);
  if (!data) return error ? <ErrorAlert error={error} onRetry={reload} /> : <Loading />;

  const { application } = data;
  const open = application && OPEN.includes(application.status) ? application : null;
  const status = open?.status;
  const fee = (kind: string) => data.fees.find((f) => f.kind === kind)?.amount ?? 0;
  // La facture naît d'un événement : elle peut arriver une ou deux secondes après le dossier.
  const bill = (kind: string) => open && data.invoices.find((i) => i.enrollmentId === open.id && i.kind === kind && i.status === 'PENDING');
  const dossierBill = bill('DOSSIER');
  const registrationBill = bill('REGISTRATION');

  const steps = [
    { title: 'Créer votre compte', text: 'C’est fait.', done: true },
    { title: 'Déposer votre dossier', text: open ? `${open.fieldName}, ${open.levelCode}` : 'Identité, diplôme et filière souhaitée.', done: !!open },
    { title: 'Frais d’étude', text: `${money(fee('DOSSIER'))}, non remboursables.`, done: status === 'SUBMITTED' || status === 'APPROVED' },
    { title: 'Validation', text: status === 'APPROVED' ? 'Dossier accepté.' : 'L’administration étudie votre dossier.', done: status === 'APPROVED' },
    { title: 'Frais d’inscription', text: `${money(fee('REGISTRATION'))} : ils ouvrent votre espace étudiant.`, done: false },
  ];
  const current = steps.findIndex((s) => !s.done);
  const intro = status === 'APPROVED' ? 'Votre dossier est accepté. Réglez les frais d’inscription pour entrer : la pension se paie ensuite, en deux tranches.'
    : status === 'SUBMITTED' ? 'Votre dossier est entre les mains de l’administration. Vous serez prévenu.'
    : status === 'DRAFT' ? 'Votre dossier est enregistré. Il sera transmis à l’administration dès le paiement des frais d’étude.'
    : 'Vous avez un compte. Pour devenir étudiant, déposez votre dossier de candidature.';

  return (
    <>
      {application?.status === 'REJECTED' && (
        <Alert>Votre précédent dossier n’a pas été retenu : {application.reason}. Vous pouvez en déposer un nouveau (les frais d’étude sont à régler de nouveau).</Alert>
      )}
      <section className="enrol">
        <header>
          <h2>Votre candidature</h2>
          <p>{intro}</p>
        </header>
        <ol className="enrol-steps">
          {steps.map((step, i) => (
            <li key={step.title} className={step.done ? 'is-done' : i === current ? 'is-current' : undefined} aria-current={i === current ? 'step' : undefined}>
              <span className="enrol-mark">{step.done ? <Check aria-label="Terminé" /> : i + 1}</span>
              <strong>{step.title}</strong>
              <small>{step.text}</small>
            </li>
          ))}
        </ol>
        <div className="enrol-actions">
          {!open && <Button className="btn-lg" onClick={() => setApplying(true)}>Déposer ma candidature<ArrowRight aria-hidden="true" /></Button>}
          {status === 'DRAFT' && (
            <>
              <Button className="btn-lg" busy={!dossierBill} onClick={() => dossierBill && setPaying(dossierBill)}>
                Payer les frais d’étude ({money(fee('DOSSIER'))})
              </Button>
              <Button variant="ghost" onClick={() => setWithdrawing(true)}>Retirer ce dossier</Button>
            </>
          )}
          {status === 'APPROVED' && (
            <Button className="btn-lg" busy={!registrationBill} onClick={() => registrationBill && setPaying(registrationBill)}>
              Payer les frais d’inscription ({money(fee('REGISTRATION'))})<ArrowRight aria-hidden="true" />
            </Button>
          )}
        </div>
      </section>

      <section className="locked">
        <h2><Lock aria-hidden="true" />Une fois inscrit</h2>
        <ul>
          <li><Library aria-hidden="true" /><strong>Vos matières</strong><span>Toutes celles de votre classe, avec leurs crédits, sans rien choisir.</span></li>
          <li><CalendarDays aria-hidden="true" /><strong>Emploi du temps</strong><span>Vos séances et vos salles, pour tout le semestre.</span></li>
          <li><Trophy aria-hidden="true" /><strong>Résultats</strong><span>Contrôle continu, session normale et crédits.</span></li>
          <li><Bell aria-hidden="true" /><strong>Suivi</strong><span>Absences, annonces de notes et échéances.</span></li>
        </ul>
      </section>
      {applying && <ApplicationForm onClose={() => setApplying(false)} onSent={reload} />}
      {paying && <PayModal invoice={paying} onClose={() => setPaying(null)} onPaid={reload} />}
      {withdrawing && open && (
        <ConfirmModal title="Retirer ce dossier ?" confirmLabel="Retirer le dossier" onClose={() => setWithdrawing(false)}
          onConfirm={async () => { await enrollmentsApi.cancel(open.id); reload(); }}>
          Vous pourrez en déposer un autre, par exemple pour corriger une information.
        </ConfirmModal>
      )}
    </>
  );
}

/** Lit le fichier choisi et l'encode en base64 (sans le préfixe « data:…;base64, »). */
function readFile(file: File): Promise<DocumentUpload> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ fileName: file.name, contentType: file.type, data: String(reader.result).split(',')[1] });
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

const ACCEPTED = ['application/pdf', 'image/jpeg', 'image/png'];

/**
 * Le dossier de candidature. Une première candidature entre au niveau que donne le diplôme ; une réinscription
 * (`previous`) reprend l'identité et le diplôme, choisit son niveau et n'a pas de justificatif à fournir.
 */
export function ApplicationForm({ previous, onClose, onSent }: { previous?: Application; onClose: () => void; onSent: () => void }) {
  const toast = useToast();
  const action = useAction();
  const [form, setForm] = useState({
    lastName: previous?.lastName ?? previous?.fullName.split(' ').slice(1).join(' ') ?? '',
    firstName: previous?.firstName ?? previous?.fullName.split(' ')[0] ?? '',
    phone: previous?.phone ?? '', nationalId: previous?.nationalId ?? '',
    diploma: (previous?.diploma ?? '') as Diploma | '', diplomaSeries: previous?.diplomaSeries ?? '',
    fieldId: previous?.fieldId ?? '', levelId: '',
  });
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | undefined>();
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value, ...(key === 'fieldId' || key === 'diploma' ? { levelId: '' } : {}) }));

  // Une classe (filière + niveau) n'est proposée que si l'administration y a déjà publié des matières.
  const catalog = useQuery('application-catalog', async () => {
    const [fields, levels, courses] = await Promise.all([fieldsApi.all({ status: 'ACTIVE' }), levelsApi.list(), coursesApi.list()]);
    const ready = new Set(courses.map((c) => `${c.fieldId}:${c.levelId}`));
    return { fields, levels, ready };
  });
  const entry = form.diploma ? DIPLOMAS[form.diploma].level : null;
  const levelsOf = (fieldId: string) => (catalog.data?.levels ?? [])
    .filter((l) => catalog.data!.ready.has(`${fieldId}:${l.id}`) && (previous || l.code === entry));
  const fields = (catalog.data?.fields ?? []).filter((f) => levelsOf(f.id).length > 0);
  const levels = form.fieldId ? levelsOf(form.fieldId) : [];
  const level = previous ? levels.find((l) => l.id === form.levelId) : levels[0];

  function choose(chosen: File | undefined) {
    setFile(null);
    setFileError(undefined);
    if (!chosen) return;
    if (!ACCEPTED.includes(chosen.type)) setFileError('Choisissez un PDF, un JPEG ou un PNG.');
    else if (chosen.size > MAX_DOCUMENT) setFileError('Le fichier dépasse 2 Mo : réduisez-le ou scannez-le en qualité moindre.');
    else setFile(chosen);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!previous && !file) {
      setFileError('Joignez le justificatif de votre diplôme.');
      return;
    }
    const field = catalog.data!.fields.find((f) => f.id === form.fieldId)!;
    const sent = await action.run(async () => {
      await enrollmentsApi.apply({
        firstName: form.firstName, lastName: form.lastName, phone: form.phone, nationalId: form.nationalId,
        diploma: form.diploma as Diploma, diplomaSeries: form.diploma === 'BAC' ? form.diplomaSeries : null,
        fieldId: field.id, fieldName: field.name, levelId: level!.id, levelCode: level!.code,
        document: file ? await readFile(file) : undefined,
      });
    });
    if (sent) {
      toast(previous ? 'Dossier de réinscription envoyé à l’administration.' : 'Dossier enregistré. Réglez les frais d’étude pour le transmettre.');
      onSent();
      onClose();
    }
  }

  return (
    <Modal title={previous ? 'Ma réinscription' : 'Ma candidature'} onClose={onClose} wide>
      <form onSubmit={submit}>
        <div className="modal-body stack">
          <fieldset className="form-section">
            <legend>Identité</legend>
            <div className="form-pair">
              <TextField label="Nom" required maxLength={100} value={form.lastName} onChange={set('lastName')} autoComplete="family-name" autoFocus />
              <TextField label="Prénom(s)" required maxLength={100} value={form.firstName} onChange={set('firstName')} autoComplete="given-name" />
            </div>
            <div className="form-pair">
              <TextField label="N° de CNI" required minLength={6} maxLength={24} value={form.nationalId} onChange={set('nationalId')}
                hint="Le numéro inscrit sur votre carte nationale d’identité." />
              <TextField label="Téléphone" type="tel" required maxLength={30} value={form.phone} onChange={set('phone')} autoComplete="tel" />
            </div>
          </fieldset>

          <fieldset className="form-section">
            <legend>Dernier diplôme obtenu</legend>
            <div className="form-pair">
              <SelectField label="Diplôme" required value={form.diploma} onChange={set('diploma')}>
                <option value="">Choisir…</option>
                {Object.entries(DIPLOMAS).map(([code, d]) => <option key={code} value={code}>{d.label}</option>)}
              </SelectField>
              {form.diploma === 'BAC' && (
                <SelectField label="Série" required value={form.diplomaSeries} onChange={set('diplomaSeries')}>
                  <option value="">Choisir…</option>
                  {BAC_SERIES.map((s) => <option key={s} value={s}>Série {s}</option>)}
                </SelectField>
              )}
            </div>
            {!previous && (
              <label className={`file-pick ${fileError ? 'is-invalid' : ''}`}>
                <FileUp aria-hidden="true" />
                <span>
                  <strong>{file ? file.name : 'Joindre le justificatif du diplôme'}</strong>
                  <small>{file ? `${(file.size / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 0 })} Ko` : 'Diplôme, attestation de réussite ou relevé de notes · PDF, JPEG ou PNG, 2 Mo au plus'}</small>
                </span>
                <input type="file" accept={ACCEPTED.join(',')} className="sr-only" onChange={(e) => choose(e.target.files?.[0])} />
              </label>
            )}
            {fileError && <p className="field-error" role="alert">{fileError}</p>}
          </fieldset>

          <fieldset className="form-section">
            <legend>Formation</legend>
            <div className="form-pair">
              <SelectField label="Filière souhaitée" required value={form.fieldId} onChange={set('fieldId')} disabled={!form.diploma}
                hint={!form.diploma ? 'Choisissez d’abord votre diplôme.' : fields.length === 0 && catalog.data ? 'Aucune filière n’accueille encore ce niveau.' : undefined}>
                <option value="">Choisir…</option>
                {fields.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </SelectField>
              {previous ? (
                <SelectField label="Niveau" required value={form.levelId} onChange={set('levelId')} disabled={!form.fieldId}>
                  <option value="">Choisir…</option>
                  {levels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </SelectField>
              ) : (
                <TextField label="Niveau d’entrée" readOnly value={entry ? level?.name ?? entry : ''}
                  hint={entry ? `Fixé par votre diplôme : ${DIPLOMAS[form.diploma as Diploma].label} → ${entry}.` : 'Déduit de votre diplôme.'} />
              )}
            </div>
          </fieldset>
          <ErrorAlert error={catalog.error ?? action.error} />
        </div>
        <footer>
          <Button variant="secondary" onClick={onClose}>Annuler</Button>
          <Button type="submit" busy={action.busy} disabled={!catalog.data || !level}>{previous ? 'Envoyer ma réinscription' : 'Enregistrer mon dossier'}</Button>
        </footer>
      </form>
    </Modal>
  );
}
