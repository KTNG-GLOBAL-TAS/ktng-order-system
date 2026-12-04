'use client';

/**
 * A bulk increase / decrease of base prices from a date, for all active products or a chosen few, optionally moving the
 * fixed amounts in the same proportion. The preview uses calc.changeCalc — the same function the server applies.
 */
import { useMemo, useState } from 'react';
import { Check, TrendingUp } from 'lucide-react';
import { changeCalc } from '@/lib/ledger/calc';
import { useLedger } from '../context';
import { parseNumber, todayIso } from '../format';
import { Badge, Btn, Checkbox, dateCls, Field, inputCls, labelCls, Modal, selectCls, T, cx } from '../ui';

export default function ChangeDialog() {
  const { L, state, prodList, products, derive, fmt, fp, vat, cfg, call, refresh, toast, fail, close, tab, setTab } = useLedger();
  const ps = useMemo(() => prodList(false), [prodList]);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayIso());
  const [dir, setDir] = useState<'up' | 'down'>('up');
  const [method, setMethod] = useState<'pct' | 'amt'>('pct');
  const [value, setValue] = useState('');
  const [scope, setScope] = useState<'all' | 'sel'>('all');
  const [ids, setIds] = useState<string[]>([]);
  const [adjustFixed, setAdjustFixed] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const num = parseNumber(value, true);
  const targets = scope === 'sel' ? ids.map(i => products[i]).filter(Boolean) : ps;
  const rows = changeCalc({ date, dir, method, value: num, adjustFixed }, targets, state.prices, cfg).map(r => {
    if (r.next == null || r.base == null) return { ...r, before: null, after: null };
    const p2 = { ...r.product, distFixed: r.distFixed ?? null, consFixed: r.consFixed ?? null };
    return { ...r, before: derive(r.product, r.base), after: derive(p2, r.next) };
  });

  const toggle = (pid: string, on: boolean) => setIds(cur => (on ? [...cur, pid] : cur.filter(x => x !== pid)));
  const arrow = (a: number, b: number) =>
    a === b ? (
      fmt(b)
    ) : (
      <>
        <span className="text-slate-500">{fmt(a)} →</span> <span className="font-bold text-slate-100">{fmt(b)}</span>
      </>
    );

  const save = async () => {
    setErr('');
    if (!title.trim()) return setErr(L('chErrTitle'));
    if (!date) return setErr(L('chErrDate'));
    if (!(num > 0)) return setErr(L('chErrVal'));
    const ready = rows.filter(r => r.next != null);
    if (!ready.length) return setErr(L('chErrNone'));
    if (ready.some(r => !((r.next as number) > 0))) return setErr(L('chErrNeg'));
    setBusy(true);
    try {
      const r = await call('POST', '/changes', { title: title.trim(), date, dir, method, value: num, scope, ids, adjustFixed });
      close();
      await refresh();
      toast(L('chDone', { n: r.count, d: L(dir === 'down' ? 'down' : 'up') }));
      if (tab !== 'changes') setTab('changes');
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      wide
      icon={TrendingUp}
      title={L('changeReg')}
      onClose={close}
      footer={
        <>
          <span className="flex-1" />
          <Btn onClick={close}>{L('cancel')}</Btn>
          <Btn variant="primary" icon={Check} busy={busy} onClick={save}>
            {L('apply')}
          </Btn>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 items-end">
        <Field label={L('cTitle')} className="sm:col-span-2 lg:col-span-1">
          <input className={inputCls} value={title} placeholder={L('chTitlePh')} onChange={e => setTitle(e.target.value)} />
        </Field>
        <Field label={L('cEff')}>
          <input type="date" className={dateCls} value={date} onChange={e => setDate(e.target.value)} />
        </Field>
        <Field label={L('cType')}>
          <select className={selectCls} value={dir} onChange={e => setDir(e.target.value === 'down' ? 'down' : 'up')}>
            <option value="up">{L('up')}</option>
            <option value="down">{L('down')}</option>
          </select>
        </Field>
        <Field label={L('chMethod')}>
          <select className={selectCls} value={method} onChange={e => setMethod(e.target.value === 'amt' ? 'amt' : 'pct')}>
            <option value="pct">{L('mPct')}</option>
            <option value="amt">{L('mAmt')}</option>
          </select>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 items-end">
        <Field label={L('cChange')}>
          <input className={cx(inputCls, 'tabular-nums')} inputMode="decimal" value={value} placeholder={L('eg5')} onChange={e => setValue(e.target.value)} />
        </Field>
        <Field label={L('chScope')}>
          <select className={selectCls} value={scope} onChange={e => setScope(e.target.value === 'sel' ? 'sel' : 'all')}>
            <option value="all">{L('chAll', { n: ps.length })}</option>
            <option value="sel">{L('chSel')}</option>
          </select>
        </Field>
      </div>
      {scope === 'sel' && (
        <div>
          <span className={labelCls}>{L('chSel')}</span>
          <div className="max-h-52 overflow-y-auto rounded-xl border border-white/10 bg-slate-950/30 p-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {ps.map(p => (
              <Checkbox key={p.id} checked={ids.includes(p.id)} onChange={on => toggle(p.id, on)}>
                <span className={T.code}>{p.code}</span> {p.name}
              </Checkbox>
            ))}
          </div>
        </div>
      )}
      <Checkbox checked={adjustFixed} onChange={setAdjustFixed}>
        {L('chFixed')}
      </Checkbox>

      <div className="rounded-xl border border-white/5 overflow-hidden">
        <div className={T.wrap}>
          <table className={T.table}>
            <thead>
              <tr className={T.nestedHeadRow}>
                <th className={T.th}>{L('cProduct')}</th>
                <th className={cx(T.th, 'text-right')}>{L('cCur')}</th>
                <th className={cx(T.th, 'text-right')}>{L('cAfter')}</th>
                <th className={cx(T.th, 'text-right')}>{L('cDiff')}</th>
                <th className={cx(T.th, 'text-right')}>{L('lvDist')}</th>
                <th className={cx(T.th, 'text-right')}>{L('lvCons')}</th>
              </tr>
            </thead>
            <tbody className={T.body}>
              {!rows.length && (
                <tr>
                  <td colSpan={6} className="py-6 px-4 text-center text-xs text-slate-500 font-semibold">
                    {L('chNeedSel')}
                  </td>
                </tr>
              )}
              {rows.map(r => {
                const name = (
                  <td className={cx(T.td, 'min-w-[180px]')}>
                    <span className={T.code}>{r.product.code}</span> <span className="font-semibold text-slate-200">{r.product.name}</span>
                  </td>
                );
                if (r.next == null || r.base == null || !r.before || !r.after) {
                  return (
                    <tr key={r.product.id} className={T.row}>
                      {name}
                      <td className={T.td} colSpan={5}>
                        {r.skip ? <Badge tone="bad">{L('chSkip')}</Badge> : <span className="text-slate-500">{L('chNeedVal')}</span>}
                      </td>
                    </tr>
                  );
                }
                const up = r.next >= r.base;
                return (
                  <tr key={r.product.id} className={T.row}>
                    {name}
                    <td className={cx(T.td, T.num)}>{fmt(r.base)}</td>
                    <td className={cx(T.td, T.num)}>
                      <span className="font-bold text-slate-100">{fmt(r.next)}</span>
                      <span className={T.sub}>{L('grossV', { v: fmt(r.next + vat(r.next)) })}</span>
                    </td>
                    <td className={cx(T.td, T.num, 'font-bold', up ? 'text-red-400' : 'text-emerald-400')}>
                      {up ? '+' : ''}
                      {fmt(r.next - r.base)}
                      <span className={T.sub}>{fp(r.next / r.base - 1)}</span>
                    </td>
                    <td className={cx(T.td, T.num)}>
                      {arrow(r.before.dist, r.after.dist)}
                      {r.before.distFixed && <span className={T.sub}>{L('fixed')}</span>}
                    </td>
                    <td className={cx(T.td, T.num)}>
                      {arrow(r.before.cons, r.after.cons)}
                      {r.before.consFixed && <span className={T.sub}>{L('fixed')}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      {err && (
        <p role="alert" className="text-xs font-semibold text-red-400">
          {err}
        </p>
      )}
    </Modal>
  );
}

