import { useState } from 'react';
import type { CatalogInput } from '../../api/academic';
import type { CatalogRecord, Ref } from '../../api/types';
import { Button, Chips, ErrorNote, Muted, Sheet, TextField } from '../../ui';
import { useAction } from '../../ui/hooks';

const CODE = /^[A-Za-z0-9_-]{1,20}$/;
export const codeError = (code: string) => (code && !CODE.test(code) ? 'Lettres, chiffres, « - » et « _ » seulement.' : undefined);

interface Props {
  title: string;
  initial?: CatalogRecord;
  parent?: { label: string; options: Ref[]; initialId: string; emptyHint: string };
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
  const complete = code.trim() && !codeError(code.trim()) && name.trim() && (!parent || parentId);

  async function submit() {
    const input = { code: code.trim(), name: name.trim(), description: description.trim() || null };
    if (await run(() => onSave(input, parentId))) onClose();
  }

  return (
    <Sheet title={title} onClose={onClose}>
      {parent && (parent.options.length
        ? <Chips label={parent.label} options={parent.options.map((o) => ({ value: o.id, label: o.name }))} selected={[parentId]} onToggle={setParentId} />
        : <Muted>{parent.emptyHint}</Muted>)}
      <TextField label="Code" autoCapitalize="characters" autoCorrect={false} maxLength={20} value={code} onChangeText={setCode} error={codeError(code.trim())} hint="Enregistré en majuscules." />
      <TextField label="Nom" maxLength={150} value={name} onChangeText={setName} />
      <TextField label="Description (facultatif)" multiline maxLength={1000} value={description} onChangeText={setDescription} />
      <ErrorNote error={error} />
      <Button title={initial ? 'Enregistrer' : 'Créer'} busy={busy} disabled={!complete} onPress={() => void submit()} />
    </Sheet>
  );
}
