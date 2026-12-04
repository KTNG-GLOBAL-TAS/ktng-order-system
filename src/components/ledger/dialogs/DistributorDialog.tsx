'use client';

/** A distributor: name, the standard flag (only one at a time), reference discount, note. */
import { useState } from 'react';
import { Save, Trash2, Truck } from 'lucide-react';
import { useLedger } from '../context';
import { nowIso, parseNumber } from '../format';
import { Btn, Checkbox, Field, inputCls, Modal, cx } from '../ui';

export default function DistributorDialog({ id }: { id?: string }) {
  const { L, state, dists, distList, call, refresh, toast, fail, close, confirm } = useLedger();
  const d = id ? dists[id] || null : null;
  const [name, setName] = useState(d?.name || '');
  const [isStandard, setIsStandard] = useState(d ? d.isStandard : !distList().some(x => x.isStandard));
  const [refRate, setRefRate] = useState(d && typeof d.refRate === 'number' && isFinite(d.refRate) ? String(d.refRate) : '');
  const [note, setNote] = useState(d?.note || '');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const n = name.trim();
    if (!n) return setErr(L('dErr'));
    setErr('');
    const ref = parseNumber(refRate, true);
    const doc: Record<string, unknown> = { name: n, isStandard, refRate: isFinite(ref) ? ref : null, note: note.trim(), updatedBy: state.me?.id || null, updatedAt: nowIso() };
    if (d?.sample) doc.sample = true;
    setBusy(true);
    try {
      if (id) await call('PUT', '/distributors/' + id, doc);
      else await call('POST', '/distributors', doc);
      close();
      await refresh();
      toast(L('dSaved'));
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!d) return;
    const used = state.orders.filter(o => o.distributorId === d.id).length;
    if (used) return setErr(L('dUsed', { n: used }));
    if (!(await confirm(L('dDelT'), L('dDelM', { n: d.name }), L('del')))) return;
    try {
      await call('DELETE', '/distributors/' + d.id);
      close();
      await refresh();
      toast(L('deleted'));
    } catch (e) {
      fail(e);
    }
  };

  return (
    <Modal
      icon={Truck}
      title={d ? L('dEditT') : L('dNewT')}
      onClose={close}
      footer={
        <>
          {d && (
            <Btn variant="danger" icon={Trash2} onClick={remove}>
              {L('del')}
            </Btn>
          )}
          <span className="flex-1" />
          <Btn onClick={close}>{L('cancel')}</Btn>
          <Btn variant="primary" icon={Save} busy={busy} onClick={save}>
            {L('save')}
          </Btn>
        </>
      }
    >
      <Field label={L('dName')}>
        <input className={inputCls} value={name} onChange={e => setName(e.target.value)} />
      </Field>
      <Checkbox checked={isStandard} onChange={setIsStandard}>
        {L('dStd')}
      </Checkbox>
      <div className="grid gap-4 sm:grid-cols-2 items-end">
        <Field label={L('dRef')}>
          <input className={cx(inputCls, 'tabular-nums')} inputMode="decimal" value={refRate} placeholder={L('eg3')} onChange={e => setRefRate(e.target.value)} />
        </Field>
        <Field label={L('memo')}>
          <input className={inputCls} value={note} onChange={e => setNote(e.target.value)} />
        </Field>
      </div>
      {err && (
        <p role="alert" className="text-xs font-semibold text-red-400">
          {err}
        </p>
      )}
    </Modal>
  );
}
