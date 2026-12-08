import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, Eye, EyeOff, Info, Search, X } from 'lucide-react';
import {
  createContext, useCallback, useContext, useEffect, useId, useRef, useState,
  type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes,
} from 'react';
import { errorMessage } from '../api/errors';
import type { Page, RecordStatus, Role, UserStatus } from '../api/types';
import { ROLE_LABELS } from './format';
import { Seats } from './Seats';

// --- boutons ----------------------------------------------------------------------------------

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  busy?: boolean;
  icon?: ReactNode;
}

export function Button({ variant = 'primary', busy, icon, children, className = '', type = 'button', disabled, ...rest }: ButtonProps) {
  return (
    <button {...rest} type={type} disabled={disabled || busy} aria-busy={busy || undefined} className={`btn btn-${variant} ${className}`}>
      {busy ? <span className="spinner" aria-hidden="true" /> : icon}
      {children}
    </button>
  );
}

export function IconButton({ label, children, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" {...rest} aria-label={label} title={label} className={`icon-btn ${className}`}>
      {children}
    </button>
  );
}

// --- champs -----------------------------------------------------------------------------------

interface FieldShell {
  label: string;
  hint?: ReactNode;
  error?: string;
}

function Shell({ id, label, hint, error, children }: FieldShell & { id: string; children: ReactNode }) {
  return (
    <div className={`field ${error ? 'field-invalid' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? <p id={`${id}-help`} className="field-error">{error}</p>
        : hint ? <p id={`${id}-help`} className="field-hint">{hint}</p> : null}
    </div>
  );
}

const describe = (id: string, error?: string, hint?: ReactNode) => ({
  'aria-invalid': error ? true : undefined,
  'aria-describedby': error || hint ? `${id}-help` : undefined,
});

export function TextField({ label, hint, error, ...input }: FieldShell & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <Shell {...{ id, label, hint, error }}>
      <input id={id} {...describe(id, error, hint)} {...input} />
    </Shell>
  );
}

export function PasswordField({ label, hint, error, ...input }: FieldShell & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <Shell {...{ id, label, hint, error }}>
      <div className="input-group">
        <input id={id} {...describe(id, error, hint)} {...input} type={visible ? 'text' : 'password'} />
        <IconButton label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} onClick={() => setVisible(!visible)}>
          {visible ? <EyeOff /> : <Eye />}
        </IconButton>
      </div>
    </Shell>
  );
}

export function TextArea({ label, hint, error, value, onChange, maxLength }: FieldShell & {
  value: string; onChange: (value: string) => void; maxLength?: number;
}) {
  const id = useId();
  return (
    <Shell {...{ id, label, hint, error }}>
      <textarea id={id} rows={3} value={value} maxLength={maxLength} {...describe(id, error, hint)} onChange={(e) => onChange(e.target.value)} />
    </Shell>
  );
}

export function SelectField({ label, hint, error, children, ...select }: FieldShell & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <Shell {...{ id, label, hint, error }}>
      <select id={id} {...describe(id, error, hint)} {...select}>{children}</select>
    </Shell>
  );
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="search">
      <Search aria-hidden="true" />
      <input type="search" value={value} placeholder={placeholder} aria-label={placeholder} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

// --- messages ---------------------------------------------------------------------------------

export function Alert({ tone = 'error', children }: { tone?: 'error' | 'success' | 'info'; children: ReactNode }) {
  const Icon = tone === 'error' ? AlertCircle : tone === 'success' ? CheckCircle2 : Info;
  return (
    <div className={`alert alert-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

export function ErrorAlert({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  if (!error) return null;
  return (
    <Alert>
      {errorMessage(error)}
      {onRetry && <button type="button" className="link" onClick={onRetry}>Réessayer</button>}
    </Alert>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <Seats rows={5} lit={1} />
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function Loading() {
  return <div className="loading" role="status"><span className="spinner" aria-hidden="true" />Chargement…</div>;
}

interface Toast { id: number; tone: 'success' | 'error'; text: string }
const ToastContext = createContext<(text: string, tone?: Toast['tone']) => void>(() => undefined);
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);
  const push = useCallback((text: string, tone: Toast['tone'] = 'success') => {
    const id = nextId.current++;
    setToasts((all) => [...all, { id, tone, text }]);
    setTimeout(() => setToasts((all) => all.filter((t) => t.id !== id)), tone === 'error' ? 7000 : 4000);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.tone}`}>
            {t.tone === 'success' ? <CheckCircle2 aria-hidden="true" /> : <AlertCircle aria-hidden="true" />}
            {t.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// --- badges -----------------------------------------------------------------------------------

export function StatusBadge({ status }: { status: RecordStatus | UserStatus }) {
  const label = { ACTIVE: 'Actif', INACTIVE: 'Inactif', DISABLED: 'Désactivé' }[status];
  return <span className={`badge badge-${status.toLowerCase()}`}>{label}</span>;
}

/** Un compte personnel ne devient « Étudiant » qu'avec un matricule, donc une inscription confirmée. */
export function RoleBadge({ role, matricule }: { role: Role; matricule?: string | null }) {
  const label = role === 'STUDENT' && matricule ? `Étudiant · ${matricule}` : ROLE_LABELS[role];
  return <span className={`badge role-${role.toLowerCase()}`}>{label}</span>;
}

export const Code = ({ children }: { children: ReactNode }) => <span className="code">{children}</span>;

// --- fenêtres ---------------------------------------------------------------------------------

/** <dialog> natif : piège à focus, touche Échap et fond inerte fournis par le navigateur. */
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref} aria-labelledby={titleId} className={`modal ${wide ? 'modal-wide' : ''}`}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
    >
      <header>
        <h2 id={titleId}>{title}</h2>
        <IconButton label="Fermer" onClick={onClose}><X /></IconButton>
      </header>
      {children}
    </dialog>
  );
}

interface ConfirmProps {
  title: string;
  confirmLabel: string;
  children: ReactNode;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

export function ConfirmModal({ title, confirmLabel, children, onConfirm, onClose }: ConfirmProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  }
  return (
    <Modal title={title} onClose={onClose}>
      <div className="modal-body">
        <p>{children}</p>
        <ErrorAlert error={error} />
      </div>
      <footer>
        <Button variant="secondary" onClick={onClose}>Annuler</Button>
        <Button variant="danger" busy={busy} onClick={confirm}>{confirmLabel}</Button>
      </footer>
    </Modal>
  );
}

// --- mise en page -----------------------------------------------------------------------------

export function PageHeader({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {children && <p>{children}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function Pagination({ page, onChange }: { page: Page<unknown>['page']; onChange: (page: number) => void }) {
  if (page.totalElements === 0) return null;
  const first = page.number * page.size + 1;
  const last = Math.min(first + page.size - 1, page.totalElements);
  return (
    <nav className="pagination" aria-label="Pagination">
      <span>{first}–{last} sur {page.totalElements}</span>
      <div>
        <IconButton label="Page précédente" disabled={page.number === 0} onClick={() => onChange(page.number - 1)}><ChevronLeft /></IconButton>
        <span>{page.number + 1} / {page.totalPages}</span>
        <IconButton label="Page suivante" disabled={page.number + 1 >= page.totalPages} onClick={() => onChange(page.number + 1)}><ChevronRight /></IconButton>
      </div>
    </nav>
  );
}
