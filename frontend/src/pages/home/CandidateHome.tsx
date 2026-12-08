import { ArrowRight, Bell, CalendarDays, Check, Library, Lock, Trophy } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { fieldsApi, levelsApi } from '../../api/academic';
import { enrollmentsApi, money, paymentsApi, type Application } from '../../api/campus';
import { Alert, Button, ErrorAlert, Loading, Modal, SelectField, TextField, useToast } from '../../ui';
import { displayName } from '../../ui/format';
import { useAction, useQuery } from '../../ui/hooks';
import { useAuth } from '../../auth/useAuth';
import { useRefresh } from '../campus/shared';

/** Le compte existe mais la personne n'est pas inscrite : on la guide, étape par étape. */
export function CandidateHome() {
  const [applying, setApplying] = useState(false);
  const { data, error, reload } = useQuery('candidate', async () => {
    const [applications, fees, invoices] = await Promise.all([enrollmentsApi.mine(), paymentsApi.fees(), paymentsApi.mine()]);
    return { application: applications[0] as Application | undefined, fees, invoices };
  });
  useRefresh(reload, 5000);
  if (!data) return error ? <ErrorAlert error={error} onRetry={reload} /> : <Loading />;

  const { application } = data;
  const open = application && (application.status === 'SUBMITTED' || application.status === 'APPROVED') ? application : null;
  const submitted = !!open;
  const approved = open?.status === 'APPROVED';
  // Pour entrer : les frais d'inscription et la 1re tranche.
  const entry = data.fees.filter((f) => f.kind !== 'TRANCHE_2').reduce((sum, f) => sum + f.amount, 0);

  const steps = [
    { title: 'Créer votre compte', text: 'C’est fait.', done: true },
    { title: 'Déposer votre dossier', text: open ? `${open.fieldName}, ${open.levelCode}` : 'Votre filière et votre niveau.', done: submitted },
    { title: 'Validation', text: approved ? 'Dossier accepté.' : 'L’administration étudie votre dossier.', done: approved },
    { title: 'Paiement', text: `${money(entry)} : inscription et 1re tranche.`, done: false },
    { title: 'Accès au campus', text: 'Matières, emploi du temps et notes.', done: false },
  ];
  const current = steps.findIndex((s) => !s.done);
  const intro = approved ? 'Votre dossier est accepté. Il ne reste qu’à payer.'
    : submitted ? 'Votre dossier est entre les mains de l’administration. Vous serez prévenu.'
    : 'Vous avez un compte. Pour devenir étudiant, déposez votre dossier d’inscription.';

  return (
    <>
      {application?.status === 'REJECTED' && (
        <Alert>Votre précédent dossier n’a pas été retenu : {application.reason}. Vous pouvez en déposer un nouveau.</Alert>
      )}
      <section className="enrol">
        <header>
          <h2>Votre inscription</h2>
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
        {!submitted && <Button className="btn-lg" onClick={() => setApplying(true)}>M’inscrire à l’université<ArrowRight aria-hidden="true" /></Button>}
        {approved && <Link to="/payments" className="btn btn-primary btn-lg">Régler mes frais<ArrowRight aria-hidden="true" /></Link>}
      </section>

      <section className="locked">
        <h2><Lock aria-hidden="true" />Une fois inscrit</h2>
        <ul>
          <li><Library aria-hidden="true" /><strong>Vos matières</strong><span>Toutes celles de votre classe, sans rien choisir.</span></li>
          <li><CalendarDays aria-hidden="true" /><strong>Emploi du temps</strong><span>Vos séances et vos salles.</span></li>
          <li><Trophy aria-hidden="true" /><strong>Résultats</strong><span>Contrôle continu, examen et crédits.</span></li>
          <li><Bell aria-hidden="true" /><strong>Suivi</strong><span>Absences et annonces de notes.</span></li>
        </ul>
      </section>
      {applying && <ApplicationForm onClose={() => setApplying(false)} onSent={reload} />}
    </>
  );
}

/** Le dossier d'inscription. Pour une réinscription, il reprend celui de l'année précédente (niveau à choisir). */
export function ApplicationForm({ previous, onClose, onSent }: { previous?: Application; onClose: () => void; onSent: () => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const action = useAction();
  const [form, setForm] = useState({
    fullName: previous?.fullName ?? displayName(user?.email), phone: previous?.phone ?? '', lastDiploma: previous?.lastDiploma ?? '',
    fieldId: previous?.fieldId ?? '', levelId: '',
  });
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm({ ...form, [key]: e.target.value, ...(key === 'fieldId' ? { levelId: '' } : {}) });

  const catalog = useQuery('application-catalog', async () => {
    const [fields, levels] = await Promise.all([fieldsApi.all({ status: 'ACTIVE' }), levelsApi.list()]);
    return { fields, levels };
  });
  // Seuls les niveaux des cycles proposés par la filière (tous si la filière n'en déclare aucun).
  const cycles = useQuery(`cycles:${form.fieldId}`, async () => (form.fieldId ? fieldsApi.cycles(form.fieldId) : []));
  const offered = new Set((cycles.data ?? []).filter((c) => c.status === 'ACTIVE').map((c) => c.academicCycle.id));
  const levels = (catalog.data?.levels ?? []).filter((l) => offered.size === 0 || offered.has(l.academicCycle.id));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const field = catalog.data!.fields.find((f) => f.id === form.fieldId)!;
    const level = levels.find((l) => l.id === form.levelId)!;
    if (await action.run(async () => { await enrollmentsApi.apply({ ...form, fieldName: field.name, levelCode: level.code }); })) {
      toast('Dossier envoyé à l’administration.');
      onSent();
      onClose();
    }
  }

  return (
    <Modal title={previous ? 'Ma réinscription' : 'Mon dossier d’inscription'} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="modal-body">
          <TextField label="Nom complet" required maxLength={200} value={form.fullName} onChange={set('fullName')} autoComplete="name" />
          <TextField label="Téléphone" type="tel" required maxLength={30} value={form.phone} onChange={set('phone')} autoComplete="tel" />
          <TextField label="Dernier diplôme obtenu" required maxLength={200} value={form.lastDiploma} onChange={set('lastDiploma')} placeholder="Baccalauréat C" />
          <SelectField label="Filière" required value={form.fieldId} onChange={set('fieldId')}>
            <option value="">Choisir…</option>
            {catalog.data?.fields.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </SelectField>
          <SelectField label="Niveau" required value={form.levelId} onChange={set('levelId')} disabled={!form.fieldId}>
            <option value="">Choisir…</option>
            {levels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </SelectField>
          <ErrorAlert error={catalog.error ?? action.error} />
        </div>
        <footer>
          <Button variant="secondary" onClick={onClose}>Annuler</Button>
          <Button type="submit" busy={action.busy}>Envoyer mon dossier</Button>
        </footer>
      </form>
    </Modal>
  );
}
