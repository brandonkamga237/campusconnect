import { Pencil, Plus, Power, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { cyclesApi, levelsApi } from '../../api/academic';
import { errorMessage } from '../../api/errors';
import type { AcademicCycle, StudyLevel } from '../../api/types';
import { useAuth } from '../../auth/useAuth';
import { Button, Code, ConfirmModal, EmptyState, ErrorAlert, IconButton, Loading, Modal, PageHeader, StatusBadge, TextField, useToast } from '../../ui';
import { useAction, useQuery, useTitle } from '../../ui/hooks';
import { CatalogForm, CODE_HINT, CODE_PATTERN } from './CatalogForm';

type Dialog =
  | { kind: 'cycle'; cycle?: AcademicCycle }
  | { kind: 'level'; cycle: AcademicCycle; level?: StudyLevel; nextPosition: number }
  | { kind: 'deleteCycle'; cycle: AcademicCycle }
  | { kind: 'deleteLevel'; level: StudyLevel };

export function CyclesPage() {
  useTitle('Cycles et niveaux');
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);
  const { data, error, reload } = useQuery('cycles', async () => {
    const [cycles, levels] = await Promise.all([cyclesApi.list(), levelsApi.list()]);
    return { cycles, levels };
  });

  async function toggle(cycle: AcademicCycle) {
    try {
      await cyclesApi.setStatus(cycle.id, cycle.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE');
      reload();
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  }

  const done = (message: string) => { toast(message); reload(); };
  const createButton = isAdmin && <Button icon={<Plus />} onClick={() => setDialog({ kind: 'cycle' })}>Nouveau cycle</Button>;

  return (
    <>
      <PageHeader title="Cycles et niveaux" actions={createButton}>Les cycles d’études et leurs niveaux, dans l’ordre du parcours.</PageHeader>
      <ErrorAlert error={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data?.cycles.length === 0 && <EmptyState title="Aucun cycle pour le moment" action={createButton} />}

      <div className="cycles">
        {data?.cycles.map((cycle) => {
          const levels = data.levels.filter((l) => l.academicCycle.id === cycle.id);
          const nextPosition = Math.min(20, Math.max(0, ...levels.map((l) => l.position)) + 1);
          return (
            <section key={cycle.id} className={`card cycle ${cycle.status === 'ACTIVE' ? '' : 'is-inactive'}`}>
              <header className="card-header">
                <div><Code>{cycle.code}</Code><h2>{cycle.name}</h2></div>
                <div className="row-actions">
                  <StatusBadge status={cycle.status} />
                  {isAdmin && (
                    <>
                      <IconButton label={`Modifier ${cycle.name}`} onClick={() => setDialog({ kind: 'cycle', cycle })}><Pencil /></IconButton>
                      <IconButton label={`${cycle.status === 'ACTIVE' ? 'Désactiver' : 'Activer'} ${cycle.name}`} onClick={() => toggle(cycle)}><Power /></IconButton>
                      <IconButton label={`Supprimer ${cycle.name}`} className="text-danger" onClick={() => setDialog({ kind: 'deleteCycle', cycle })}><Trash2 /></IconButton>
                    </>
                  )}
                </div>
              </header>
              {cycle.description && <p className="muted">{cycle.description}</p>}
              <ol className="steps">
                {levels.map((level) => (
                  <li key={level.id} style={{ '--step': level.position } as React.CSSProperties}>
                    <span className="step-position">{level.position}</span>
                    <span><strong>{level.name}</strong><Code>{level.code}</Code></span>
                    {isAdmin && (
                      <span className="row-actions">
                        <IconButton label={`Modifier ${level.name}`} onClick={() => setDialog({ kind: 'level', cycle, level, nextPosition })}><Pencil /></IconButton>
                        <IconButton label={`Supprimer ${level.name}`} className="text-danger" onClick={() => setDialog({ kind: 'deleteLevel', level })}><Trash2 /></IconButton>
                      </span>
                    )}
                  </li>
                ))}
              </ol>
              {levels.length === 0 && <p className="muted">Aucun niveau dans ce cycle.</p>}
              {isAdmin && <Button variant="ghost" icon={<Plus />} onClick={() => setDialog({ kind: 'level', cycle, nextPosition })}>Ajouter un niveau</Button>}
            </section>
          );
        })}
      </div>

      {dialog?.kind === 'cycle' && (
        <CatalogForm
          title={dialog.cycle ? 'Modifier le cycle' : 'Nouveau cycle'} initial={dialog.cycle} onClose={close}
          onSave={async (input) => {
            if (dialog.cycle) await cyclesApi.update(dialog.cycle.id, input);
            else await cyclesApi.create(input);
            done(dialog.cycle ? 'Modifications enregistrées.' : `${input.name} : création réussie.`);
          }}
        />
      )}
      {dialog?.kind === 'level' && <LevelForm {...dialog} onClose={close} onSaved={() => done('Niveau enregistré.')} />}
      {dialog?.kind === 'deleteCycle' && (
        <ConfirmModal title={`Supprimer ${dialog.cycle.name} ?`} confirmLabel="Supprimer" onClose={close} onConfirm={async () => { await cyclesApi.remove(dialog.cycle.id); done('Cycle supprimé.'); }}>
          La suppression est définitive. Elle est refusée si le cycle a des niveaux ou si une filière le propose.
        </ConfirmModal>
      )}
      {dialog?.kind === 'deleteLevel' && (
        <ConfirmModal title={`Supprimer ${dialog.level.name} ?`} confirmLabel="Supprimer" onClose={close} onConfirm={async () => { await levelsApi.remove(dialog.level.id); done('Niveau supprimé.'); }}>
          La suppression est définitive.
        </ConfirmModal>
      )}
    </>
  );
}

function LevelForm({ cycle, level, nextPosition, onClose, onSaved }: {
  cycle: AcademicCycle; level?: StudyLevel; nextPosition: number; onClose: () => void; onSaved: () => void;
}) {
  const [code, setCode] = useState(level?.code ?? '');
  const [name, setName] = useState(level?.name ?? '');
  const [position, setPosition] = useState(String(level?.position ?? nextPosition));
  const { busy, error, run } = useAction();

  async function submit(e: FormEvent) {
    e.preventDefault();
    const body = { academicCycleId: cycle.id, code: code.trim(), name: name.trim(), position: Number(position) };
    const ok = await run(async () => {
      if (level) await levelsApi.update(level.id, body);
      else await levelsApi.create(body);
      onSaved();
    });
    if (ok) onClose();
  }

  return (
    <Modal title={level ? 'Modifier le niveau' : `Nouveau niveau de ${cycle.name}`} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="modal-body stack">
          <TextField label="Code" required autoFocus maxLength={20} pattern={CODE_PATTERN} title={CODE_HINT} hint={CODE_HINT} className="input-code" value={code} onChange={(e) => setCode(e.target.value)} />
          <TextField label="Nom" required maxLength={150} value={name} onChange={(e) => setName(e.target.value)} />
          <TextField label="Position" type="number" required min={1} max={20} step={1} hint="Rang dans le cycle, de 1 à 20. Deux niveaux ne peuvent pas avoir le même." value={position} onChange={(e) => setPosition(e.target.value)} />
          <ErrorAlert error={error} />
        </div>
        <footer>
          <Button variant="secondary" onClick={onClose}>Annuler</Button>
          <Button type="submit" busy={busy}>{level ? 'Enregistrer' : 'Créer'}</Button>
        </footer>
      </form>
    </Modal>
  );
}
