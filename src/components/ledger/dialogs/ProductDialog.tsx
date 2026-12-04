'use client';

/** A product: code, name, unit, own markups / fixed amounts; a new one gets its first base price. */
import { useState } from 'react';
import { Package, Save, Trash2 } from 'lucide-react';
import { useLedger } from '../context';
import { nowIso, parseNumber, todayIso } from '../format';
import { Btn, Checkbox, dateCls, Field, inputCls, Modal, Stats, cx } from '../ui';

export default function ProductDialog({ id }: { id?: string }) {
  const { L, state, products, priceAt, derive, cfg, fmt, vat, call, refresh, toast, fail, close, confirm } = useLedger();
  const p = id ? products[id] || null : null;
  const isNum = (v: unknown): v is number => typeof v === 'number' && isFinite(v);

  const [code, setCode] = useState(p?.code || '');
  const [name, setName] = useState(p?.name || '');
  const [unit, setUnit] = useState(p ? p.unit : L('pUnitDef'));
  const [distRate, setDistRate] = useState(isNum(p?.distRate) ? String(p!.distRate) : '');
  const [consRate, setConsRate] = useState(isNum(p?.consRate) ? String(p!.consRate) : '');
  const [distFixed, setDistFixed] = useState(isNum(p?.distFixed) ? fmt(p!.distFixed) : '');
  const [consFixed, setConsFixed] = useState(isNum(p?.consFixed) ? fmt(p!.consFixed) : '');
  const [activeFlag, setActiveFlag] = useState(p ? p.active !== false : true);
  const [sp, setSp] = useState('');
  const [from, setFrom] = useState(todayIso());
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const orNull = (v: string, decimal: boolean) => {
    const n = parseNumber(v, decimal);
    return isFinite(n) ? n : null;
  };
  const form = {
    distRate: orNull(distRate, true),
    consRate: orNull(consRate, true),
    distFixed: orNull(distFixed, false),
    consFixed: orNull(consFixed, false),
  };
  const supply = p ? priceAt(p.id, todayIso())?.supplyNet ?? NaN : parseNumber(sp);
  const d = isFinite(supply) ? derive(form, supply) : null;

  const save = async () => {
    setErr('');
    const c = code.trim();
    const n = name.trim();
    if (!c || !n) return setErr(L('pErrReq'));
    if (state.products.some(x => x.id !== id && String(x.code).toLowerCase() === c.toLowerCase())) return setErr(L('pErrDup', { c }));
    const first = parseNumber(sp);
    if (!id && (!(first > 0) || !from)) return setErr(L('pErrSp'));
    const doc: Record<string, unknown> = {
      code: c,
      name: n,
      unit: unit.trim(),
      ...form,
      active: p ? activeFlag : true,
      updatedBy: state.me?.id || null,
      updatedAt: nowIso(),
    };
    if (p?.sample) doc.sample = true;
    setBusy(true);
    try {
      if (id) await call('PUT', '/products/' + id, doc);
      else await call('POST', '/products', { ...doc, firstPrice: { supplyNet: first, validFrom: from, note: L('pFirst') } });
      close();
      await refresh();
      toast(L('pSaved'));
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!p) return;
    const used = state.orders.filter(o => (o.lines || []).some(l => l.productId === p.id)).length;
    if (used) return setErr(L('pUsed', { n: used }));
    if (!(await confirm(L('pDelT'), L('pDelM', { p: `${p.code} ${p.name}` }), L('del')))) return;
    try {
      await call('DELETE', '/products/' + p.id);
      close();
      await refresh();
      toast(L('deleted'));
    } catch (e) {
      fail(e);
    }
  };

  return (
    <Modal
      icon={Package}
      title={p ? L('pEditT') : L('pNewT')}
      onClose={close}
      footer={
        <>
          {p && (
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
      <div className="grid gap-4 sm:grid-cols-4 items-end">
        <Field label={L('pCode')}>
          <input className={cx(inputCls, 'font-mono')} value={code} autoComplete="off" onChange={e => setCode(e.target.value)} />
        </Field>
        <Field label={L('cName')} className="sm:col-span-2">
          <input className={inputCls} value={name} onChange={e => setName(e.target.value)} />
        </Field>
        <Field label={L('cUnit')}>
          <input className={inputCls} value={unit} placeholder={L('pUnitPh')} onChange={e => setUnit(e.target.value)} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 items-end">
        <Field label={L('pDr')}>
          <input className={cx(inputCls, 'tabular-nums')} inputMode="decimal" value={distRate} placeholder={L('pBlankDef', { r: cfg.distRate })} onChange={e => setDistRate(e.target.value)} />
        </Field>
        <Field label={L('pCr')}>
          <input className={cx(inputCls, 'tabular-nums')} inputMode="decimal" value={consRate} placeholder={L('pBlankDef', { r: cfg.consRate })} onChange={e => setConsRate(e.target.value)} />
        </Field>
        <Field label={L('pDf')}>
          <input className={cx(inputCls, 'tabular-nums')} inputMode="numeric" value={distFixed} placeholder={L('pFixedPh')} onChange={e => setDistFixed(e.target.value)} />
        </Field>
        <Field label={L('pCf')}>
          <input className={cx(inputCls, 'tabular-nums')} inputMode="numeric" value={consFixed} placeholder={L('pFixedPh')} onChange={e => setConsFixed(e.target.value)} />
        </Field>
      </div>
      {p ? (
        <Checkbox checked={activeFlag} onChange={setActiveFlag}>
          {L('pActive')}
        </Checkbox>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 items-end">
          <Field label={L('pSp')}>
            <input className={cx(inputCls, 'tabular-nums')} inputMode="numeric" value={sp} onChange={e => setSp(e.target.value)} />
          </Field>
          <Field label={L('pFrom')}>
            <input type="date" className={dateCls} value={from} onChange={e => setFrom(e.target.value)} />
          </Field>
        </div>
      )}
      {d ? (
        <Stats
          items={[
            { label: L('lvStd'), value: fmt(supply) },
            { label: L('lvDist'), value: fmt(d.dist) },
            { label: L('lvCons'), value: fmt(d.cons) },
            { label: L('consGross'), value: fmt(d.cons + vat(d.cons)), tone: 'accent' },
          ]}
        />
      ) : (
        <div className="rounded-xl bg-slate-950/40 border border-white/5 px-3 py-2.5">
          <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500">{L('preview')}</div>
          <div className="mt-0.5 text-xs font-semibold text-slate-400">{L('pPrevEmpty')}</div>
        </div>
      )}
      {err && (
        <p role="alert" className="text-xs font-semibold text-red-400">
          {err}
        </p>
      )}
    </Modal>
  );
}
