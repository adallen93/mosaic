import { useRef, useState } from 'react';
import type { Area } from '../../types';
import { AREA_COLORS, MAX_AREAS, MIN_AREAS } from '../../constants';
import { useMosaic } from '../../hooks/useMosaicStore';
import { addArea, clearSample, setArchived } from '../../lib/actions';
import { activeAreas, hasSample } from '../../lib/selectors';
import { Modal } from './Modal';
import { ConfirmButton } from './Controls';

function AreaRow({ area, canArchive }: { area: Area; canArchive: boolean }) {
  const { store, update } = useMosaic();
  const [name, setName] = useState(area.name);
  const [picking, setPicking] = useState(false);
  const taken = activeAreas(store).filter(a => a.id !== area.id).map(a => a.color);

  function change(fields: Partial<Area>) {
    update(s => {
      const target = s.areas.find(a => a.id === area.id);
      if (target) Object.assign(target, fields);
    });
  }

  return (
    <div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setPicking(p => !p)}
          aria-label={`Color for ${area.name}`}
          aria-expanded={picking}
          className="w-9 h-9 rounded-lg flex-shrink-0 cursor-pointer"
          style={{ backgroundColor: area.color }}
        />
        <input
          className="field !py-2"
          value={name}
          aria-label={`Name of ${area.name}`}
          onChange={e => {
            setName(e.target.value);
            if (e.target.value.trim()) change({ name: e.target.value.trim() });
          }}
          onBlur={() => setName(area.name)}
        />
        <button type="button" className="btn-quiet" disabled={!canArchive} onClick={() => update(s => setArchived(s, area.id, true))}>
          Archive
        </button>
      </div>
      {picking && (
        <div className="flex flex-wrap gap-2 py-3" role="group" aria-label="Colors">
          {AREA_COLORS.map(color => (
            <button
              key={color}
              type="button"
              aria-label={color}
              aria-pressed={color === area.color}
              disabled={taken.includes(color)}
              onClick={() => { change({ color }); setPicking(false); }}
              className={`w-9 h-9 rounded-lg cursor-pointer disabled:opacity-20 disabled:cursor-not-allowed ${color === area.color ? 'ring-2 ring-stone-100 ring-offset-2 ring-offset-stone-900' : ''}`}
              style={{ backgroundColor: color }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function Settings({ onClose }: { onClose: () => void }) {
  const { store, update, exportData, importData } = useMosaic();
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const active = activeAreas(store);
  const archived = store.areas.filter(a => a.archived);

  async function chooseFile(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    setMessage(null);
    if (file) setPending(await file.text());
    input.value = '';
  }

  return (
    <Modal onClose={onClose} title="Settings">
      <div className="space-y-6">
        <section className="space-y-2">
          <p className="section-label">Life areas</p>
          {active.map(a => <AreaRow key={a.id} area={a} canArchive={active.length > MIN_AREAS} />)}
          <div className="flex items-center justify-between">
            <p className="text-xs text-stone-400">These are your tags. Keep {MIN_AREAS} to {MAX_AREAS}. Archived areas keep their history.</p>
            {active.length < MAX_AREAS && (
              <button
                type="button"
                className="btn-quiet"
                onClick={() => update(s => {
                  const used = activeAreas(s).map(a => a.color);
                  addArea(s, 'New area', AREA_COLORS.find(c => !used.includes(c)) ?? AREA_COLORS[0]);
                })}
              >
                Add area
              </button>
            )}
          </div>
          {archived.map(a => (
            <div key={a.id} className="flex items-center gap-2 text-sm text-stone-400">
              <span className="w-3 h-3 rounded" style={{ backgroundColor: a.color }} />
              <span className="flex-1 truncate">{a.name}</span>
              <button type="button" className="btn-quiet" disabled={active.length >= MAX_AREAS} onClick={() => update(s => setArchived(s, a.id, false))}>
                Restore
              </button>
            </div>
          ))}
        </section>

        <section className="space-y-2">
          <p className="section-label">Your data</p>
          <p className="text-xs text-stone-400">Everything stays in this browser. A backup file moves it to another one.</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn btn-plain" onClick={() => { exportData(); setMessage('Backup exported.'); }}>Export</button>
            <button type="button" className="btn btn-plain" onClick={() => fileRef.current?.click()}>Import</button>
          </div>
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={chooseFile} />
          {pending !== null && (
            <div className="bg-stone-800 rounded-xl p-3 space-y-2">
              <p className="text-sm text-stone-300">Replace everything here with that backup?</p>
              <div className="flex gap-2">
                <button type="button" className="btn btn-main" onClick={() => { setMessage(importData(pending).message); setPending(null); }}>Replace</button>
                <button type="button" className="btn-quiet" onClick={() => setPending(null)}>Cancel</button>
              </div>
            </div>
          )}
          {hasSample(store) && (
            <ConfirmButton
              label="Clear sample data"
              confirm="Tap again to clear"
              className="btn btn-plain w-full"
              onConfirm={() => { update(clearSample); setMessage('Sample data cleared. Anything you added or changed is still here.'); }}
            />
          )}
          {message && <p role="status" className="text-sm text-stone-300">{message}</p>}
        </section>
      </div>
    </Modal>
  );
}
