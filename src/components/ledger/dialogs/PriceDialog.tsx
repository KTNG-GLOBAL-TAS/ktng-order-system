'use client';

/** A new base price of one product from a date (the price before it stays in force until then). */
import { useState } from 'react';
import { Save, Tag } from 'lucide-react';
import { useLedger } from '../context';
import { parseNumber, todayIso } from '../format';
import { Btn, dateCls, Field, inputCls, Modal, Stats, cx } from '../ui';

export default function PriceDialog({ productId }: { productId: string }) {
  const { L, products, priceAt, derive, fmt, fp, vat, call, refresh, toast, fail, close } = useLedger();
  const p = products[productId];
  const cur = p ? priceAt(p.id, todayIso()) : null;
  const [sp, setSp] = useState('');
  const [from, setFrom] = useState(todayIso());
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (!p) return null;

  const value = parseNumber(sp);
  const d = isFinite(value) ? derive(p, value) : null;

  const save = async () => {
    if (!(value > 0) || !from) return setErr(L('rErr'));
    setErr('');
    setBusy(true);
    try {
      await call('POST', '/prices', { productId, supplyNet: value, validFrom: from, note: note.trim() });
      close();
      await refresh();
      toast(L('rSaved'));
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      icon={Tag}
      title={L('priceReg')}
      onClose={close}
      footer={
        <>
          <span className="flex-1" />
          <Btn onClick={close}>{L('cancel')}</Btn>
          <Btn variant="primary" icon={Save} busy={busy} onClick={save}>
            {L('save')}
          </Btn>
        </>
      }
    >
      <p className="text-xs text-slate-400 font-semibold">
        {L('rCur', { p: `${p.code} ${p.name}`, v: cur ? `${fmt(cur.supplyNet)} (${L('fromD', { d: cur.validFrom })})` : L('none') })}
      </p>
      <div className="grid gap-4 sm:grid-cols-2 items-end">
        <Field label={L('rSp')}>
          <input className={cx(inputCls, 'tabular-nums')} inputMode="numeric" value={sp} onChange={e => setSp(e.target.value)} />
        </Field>
        <Field label={L('pFrom')}>
          <input type="date" className={dateCls} value={from} onChange={e => setFrom(e.target.value)} />
        </Field>
      </div>
      <Field label={L('rNote')}>
        <input className={inputCls} value={note} placeholder={L('rNotePh')} onChange={e => setNote(e.target.value)} />
      </Field>
      {d && (
        <Stats
          items={[
            { label: L('rNetGross'), value: `${fmt(value)} / ${fmt(value + vat(value))}` },
            { label: L('lvDist'), value: fmt(d.dist) },
            { label: L('lvCons'), value: fmt(d.cons) },
            ...(cur ? [{ label: L('rChg'), value: fp(value / cur.supplyNet - 1), tone: 'accent' as const }] : []),
          ]}
        />
      )}
      {err && (
        <p role="alert" className="text-xs font-semibold text-red-400">
          {err}
        </p>
      )}
    </Modal>
  );
}
