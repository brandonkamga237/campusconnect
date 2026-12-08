import { useState, type FormEvent, type ReactNode } from 'react';
import type { CatalogInput } from '../../api/academic';
import type { CatalogRecord, Ref } from '../../api/types';
import { Button, ErrorAlert, Modal, SelectField, TextArea, TextField } from '../../ui';
import { useAction } from '../../ui/hooks';

export const CODE_PATTERN = '[A-Za-z0-9_\\-]+';
export const CODE_HINT = 'Lettres, chiffres, « - » et « _ ». Enregistré en majuscules.';

interface Props {
  title: string;
  initial?: CatalogRecord;
  /** Élément auquel rattacher l'enregistrement (faculté d'un département…). */
  parent?: { label: string; options: Ref[]; initialId: string; emptyHint: ReactNode };
  onSave: (input: CatalogInput, parentId: string) => Promise<void>;
  onClose: () => void;
}

/** Formulaire commun : faculté, département, filière et cycle. */
export function CatalogForm({ title, initial, parent, onSave, onClose }: Props) {
  const [code, setCode] = useState(initial?.code ?? '');
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [parentId, setParentId] = useState(parent?.initialId ?? '');
  const { busy, error, run } = useAction();

  async function submit(e: FormEvent) {
    e.preventDefault();
    const input = { code: code.trim(), name: name.trim(), description: description.trim() || null };
    if (await run(() => onSave(input, parentId))) onClose();
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="modal-body stack">
          {parent && (
            <SelectField label={parent.label} required value={parentId} hint={parent.options.length === 0 ? parent.emptyHint : undefined} onChange={(e) => setParentId(e.target.value)}>
              <option value="">Choisir…</option>
              {parent.options.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.code})</option>)}
            </SelectField>
          )}
          <TextField label="Code" required autoFocus maxLength={20} pattern={CODE_PATTERN} title={CODE_HINT} hint={CODE_HINT} className="input-code" value={code} onChange={(e) => setCode(e.target.value)} />
          <TextField label="Nom" required maxLength={150} value={name} onChange={(e) => setName(e.target.value)} />
          <TextArea label="Description (facultatif)" maxLength={1000} value={description} onChange={setDescription} />
          <ErrorAlert error={error} />
        </div>
        <footer>
          <Button variant="secondary" onClick={onClose}>Annuler</Button>
          <Button type="submit" busy={busy}>{initial ? 'Enregistrer' : 'Créer'}</Button>
        </footer>
      </form>
    </Modal>
  );
}
