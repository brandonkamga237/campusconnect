import { Plus, Power, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { cyclesApi, fieldsApi, levelsApi } from '../../api/academic';
import { errorMessage } from '../../api/errors';
import type { FieldCycle } from '../../api/types';
import { useAuth } from '../../auth/useAuth';
import { Button, Code, ConfirmModal, ErrorAlert, IconButton, Loading, StatusBadge, useToast } from '../../ui';
import { useAction, useQuery } from '../../ui/hooks';

/** Cycles proposés par une filière, avec leurs niveaux. Modifiable seulement si `editable`. */
export function FieldCycles({ fieldId, editable }: { fieldId: string; editable?: boolean }) {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [chosen, setChosen] = useState('');
  const [removing, setRemoving] = useState<FieldCycle | null>(null);
  const { busy, error: actionError, run } = useAction();
  const canEdit = editable && isAdmin;

  const { data, error, reload } = useQuery(fieldId, async () => {
    const [offered, cycles, levels] = await Promise.all([fieldsApi.cycles(fieldId), cyclesApi.list('ACTIVE'), levelsApi.list()]);
    return { offered, cycles, levels };
  });
  if (error) return <ErrorAlert error={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const available = data.cycles.filter((c) => !data.offered.some((o) => o.academicCycle.id === c.id));

  async function toggle(item: FieldCycle) {
    try {
      await fieldsApi.setCycleStatus(fieldId, item.academicCycle.id, item.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE');
      reload();
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  }

  return (
    <>
      {data.offered.length === 0 && <p className="muted">Cette filière ne propose encore aucun cycle.</p>}
      <ul className="field-cycles">
        {data.offered.map((item) => (
          <li key={item.id} className={item.status === 'ACTIVE' ? '' : 'is-inactive'}>
            <div className="field-cycle-head">
              <strong>{item.academicCycle.name}</strong>
              <StatusBadge status={item.status} />
              {canEdit && (
                <span className="row-actions">
                  <IconButton label={`${item.status === 'ACTIVE' ? 'Désactiver' : 'Activer'} ${item.academicCycle.name}`} onClick={() => toggle(item)}><Power /></IconButton>
                  <IconButton label={`Retirer ${item.academicCycle.name}`} className="text-danger" onClick={() => setRemoving(item)}><Trash2 /></IconButton>
                </span>
              )}
            </div>
            <div className="badges">
              {data.levels.filter((l) => l.academicCycle.id === item.academicCycle.id).map((l) => <span key={l.id} title={l.name}><Code>{l.code}</Code></span>)}
            </div>
          </li>
        ))}
      </ul>

      {canEdit && available.length > 0 && (
        <form className="inline-form" onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await fieldsApi.addCycle(fieldId, chosen);
            setChosen('');
            toast('Cycle ajouté à la filière.');
            reload();
          });
        }}>
          <select aria-label="Cycle à ajouter" required value={chosen} onChange={(e) => setChosen(e.target.value)}>
            <option value="">Ajouter un cycle…</option>
            {available.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <Button type="submit" variant="secondary" icon={<Plus />} busy={busy} disabled={!chosen}>Ajouter</Button>
        </form>
      )}
      <ErrorAlert error={actionError} />

      {removing && (
        <ConfirmModal
          title={`Retirer ${removing.academicCycle.name} ?`} confirmLabel="Retirer" onClose={() => setRemoving(null)}
          onConfirm={async () => {
            await fieldsApi.removeCycle(fieldId, removing.academicCycle.id);
            toast('Cycle retiré de la filière.');
            reload();
          }}
        >
          La filière ne proposera plus ce cycle. Le cycle lui-même n’est pas supprimé.
        </ConfirmModal>
      )}
    </>
  );
}
