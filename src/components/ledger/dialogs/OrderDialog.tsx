'use client';

/** A SAP order typed or pasted line by line (code TAB qty TAB amount): the discount against the base prices of its date, live. */
import { useMemo, useRef, useState } from 'react';
import { ClipboardCheck, ClipboardPaste, Plus, Save, Trash2, X } from 'lucide-react';
import { useLedger } from '../context';
import { nowIso, parseNumber, todayIso } from '../format';
import { Badge, Btn, cellInputCls, dateCls, Field, inputCls, Modal, selectCls, Stats, T, cx } from '../ui';
import { Flags } from '../tabs/shared';

/** «New order» / «Edit»: there must be a distributor and an active product to choose from first. */
export function openOrderDialog({ distList, prodList, toast, L, setTab, open }: ReturnType<typeof useLedger>, id?: string) {
  if (!distList().length) {
    toast(L('needDist'), 'bad');
    setTab('dists');
    return;
  }
  if (!prodList(false).length) {
    toast(L('needProd'), 'bad');
    setTab('products');
    return;
  }
  open({ kind: 'order', id });
}

interface Line {
  key: number;
  productId: string;
  qty: string;
  amount: string;
}

export default function OrderDialog({ id }: { id?: string }) {
  const { L, state, products, prodList, distList, evalOrder, fmt, fp, call, refresh, toast, fail, close, confirm, view, setView } = useLedger();
  const order = id ? state.orders.find(o => o.id === id) || null : null;
  const seq = useRef(0);
  const blank = (): Line => ({ key: ++seq.current, productId: '', qty: '', amount: '' });

  const [orderNo, setOrderNo] = useState(order?.orderNo || '');
  const [date, setDate] = useState(order ? order.date : todayIso());
  const [distributorId, setDistributorId] = useState(order ? order.distributorId : distList()[0]?.id || '');
  const [basis, setBasis] = useState<'net' | 'gross'>(order?.basis === 'gross' ? 'gross' : 'net');
  const [note, setNote] = useState(order?.note || '');
  const [lines, setLines] = useState<Line[]>(() =>
    order?.lines?.length
      ? order.lines.map(l => ({ key: ++seq.current, productId: l.productId, qty: l.qty != null ? String(l.qty) : '', amount: isFinite(l.amount) ? fmt(l.amount) : '' }))
      : [blank(), blank(), blank()]
  );
  const [paste, setPaste] = useState('');
  const [pasteMsg, setPasteMsg] = useState('');
  const [pasteOpen, setPasteOpen] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const active = useMemo(() => prodList(false), [prodList]);
  const options = (sel: string) => (sel && products[sel] && products[sel].active === false ? [...active, products[sel]] : active);

  const parsed = lines.map(l => ({ productId: l.productId, qty: parseNumber(l.qty), amount: parseNumber(l.amount) }));
  const preview = evalOrder({ orderNo, date, distributorId, basis, note, lines: parsed.map(l => ({ ...l, qty: isFinite(l.qty) ? l.qty : 0 })) });
  const validIdx = parsed.map((l, i) => (l.productId && l.qty > 0 && isFinite(l.amount) ? i : -1)).filter(i => i >= 0);
  const summary = evalOrder({ orderNo, date, distributorId, basis, note, lines: validIdx.map(i => parsed[i]) });

  const setLine = (key: number, patch: Partial<Line>) => setLines(ls => ls.map(l => (l.key === key ? { ...l, ...patch } : l)));
  const removeLine = (key: number) => setLines(ls => (ls.length > 1 ? ls.filter(l => l.key !== key) : [blank()]));

  const applyPaste = () => {
    const rows = paste.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const byCode: Record<string, (typeof active)[number]> = {};
    for (const p of prodList(true)) {
      byCode[String(p.code).toLowerCase()] = p;
      byCode[String(p.name).toLowerCase()] = p;
    }
    const kept = lines.filter(l => l.productId || l.qty || l.amount);
    const added: Line[] = [];
    const miss: string[] = [];
    for (const ln of rows) {
      let parts = ln.split('\t');
      if (parts.length < 3) parts = ln.split(/;|\s{2,}/);
      if (parts.length < 3) parts = ln.split(/\s+/);
      parts = parts.map(s => s.trim()).filter(Boolean);
      if (parts.length < 3) {
        miss.push(ln);
        continue;
      }
      const amount = parseNumber(parts[parts.length - 1]);
      const qty = parseNumber(parts[parts.length - 2]);
      const key = parts.slice(0, parts.length - 2).join(' ').toLowerCase();
      const p = byCode[key] || byCode[parts[0].toLowerCase()];
      if (!p || !isFinite(qty) || !isFinite(amount)) {
        miss.push(ln);
        continue;
      }
      added.push({ key: ++seq.current, productId: p.id, qty: String(qty), amount: fmt(amount) });
    }
    const next = [...kept, ...added];
    setLines(next.length ? next : [blank()]);
    setPasteMsg(L('pasteRes', { n: added.length }) + (miss.length ? L('pasteMiss', { n: miss.length, s: miss.slice(0, 3).join(' / ') }) : ''));
    if (added.length) setPaste('');
  };

  const save = async () => {
    setErr('');
    if (!date) return setErr(L('oErrDate'));
    if (!distributorId) return setErr(L('oErrDist'));
    const bad = parsed.findIndex(l => (l.productId || isFinite(l.qty) || isFinite(l.amount)) && !(l.productId && l.qty > 0 && isFinite(l.amount) && l.amount >= 0));
    if (bad >= 0) return setErr(L('oErrLine', { n: bad + 1 }));
    const out = parsed.filter(l => l.productId).map(l => ({ productId: l.productId, qty: l.qty, amount: l.amount }));
    if (!out.length) return setErr(L('oErrNone'));
    const no = orderNo.trim();
    if (no && state.orders.some(o => o.id !== id && o.orderNo === no)) return setErr(L('oErrDup', { n: no }));
    const doc: Record<string, unknown> = {
      orderNo: no,
      date,
      distributorId,
      basis,
      note: note.trim(),
      lines: out,
      updatedBy: state.me?.id || null,
      updatedAt: nowIso(),
      createdAt: order?.createdAt || nowIso(),
    };
    if (order?.sample) doc.sample = true;
    setBusy(true);
    try {
      const r = id ? await call('PUT', '/orders/' + id, doc) : await call('POST', '/orders', doc);
      close();
      setView({
        open: view.open.includes(r.id) ? view.open : [...view.open, r.id],
        ...(view.month && !date.startsWith(view.month) ? { month: date.slice(0, 7) } : {}),
      });
      await refresh();
      toast(L('oSaved'));
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!order) return;
    if (!(await confirm(L('oDelT'), L('oDelM', { n: order.orderNo || L('noNumber'), d: order.date }), L('del')))) return;
    try {
      await call('DELETE', '/orders/' + order.id);
      close();
      await refresh();
      toast(L('deleted'));
    } catch (e) {
      fail(e);
    }
  };

  return (
    <Modal
      wide
      icon={ClipboardCheck}
      title={order ? L('orderEditT') : L('orderNewT')}
      onClose={close}
      footer={
        <>
          {order && (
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
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 items-end">
        <Field label={L('cNo')}>
          <input className={cx(inputCls, 'font-mono')} value={orderNo} autoComplete="off" onChange={e => setOrderNo(e.target.value)} />
        </Field>
        <Field label={L('cDate')}>
          <input type="date" className={dateCls} value={date} onChange={e => setDate(e.target.value)} />
        </Field>
        <Field label={L('dist')}>
          <select className={selectCls} value={distributorId} onChange={e => setDistributorId(e.target.value)}>
            {distList().map(d => (
              <option key={d.id} value={d.id}>
                {d.name}
                {d.isStandard ? ` (${L('stdTag')})` : ''}
              </option>
            ))}
          </select>
        </Field>
        <Field label={L('basisLbl')}>
          <select className={selectCls} value={basis} onChange={e => setBasis(e.target.value === 'gross' ? 'gross' : 'net')}>
            <option value="net">{L('basisNet')}</option>
            <option value="gross">{L('basisGross')}</option>
          </select>
        </Field>
      </div>

      <div className="rounded-xl border border-white/5 overflow-hidden">
        <div className={T.wrap}>
          <table className={T.table}>
            <thead>
              <tr className={T.nestedHeadRow}>
                <th className={T.th}>{L('cProduct')}</th>
                <th className={cx(T.th, 'text-right')}>{L('cQty')}</th>
                <th className={cx(T.th, 'text-right')}>{L('cAmt')}</th>
                <th className={cx(T.th, 'text-right')}>{L('cBp')}</th>
                <th className={cx(T.th, 'text-right')}>{L('cStd')}</th>
                <th className={cx(T.th, 'text-right')}>{L('cDisc')}</th>
                <th className={cx(T.th, 'text-right')}>{L('cRate')}</th>
                <th className={T.th} aria-label={L('rmLine')} />
              </tr>
            </thead>
            <tbody className={T.body}>
              {lines.map((line, i) => {
                const l = preview.lines[i];
                const p = parsed[i];
                const has = Boolean(p.productId && p.qty > 0 && isFinite(p.amount) && l?.pr);
                return (
                  <tr key={line.key} className="text-slate-300">
                    <td className="py-2 px-3 min-w-[230px]">
                      <select className={cx(cellInputCls, 'focus:bg-slate-900')} aria-label={L('cProduct')} value={line.productId} onChange={e => setLine(line.key, { productId: e.target.value })}>
                        <option value="">{L('selProd')}</option>
                        {options(line.productId).map(o => (
                          <option key={o.id} value={o.id}>
                            {o.code} · {o.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2 px-3 w-28 min-w-[96px]">
                      <input className={cx(cellInputCls, 'text-right tabular-nums')} inputMode="numeric" aria-label={L('cQty')} value={line.qty} onChange={e => setLine(line.key, { qty: e.target.value })} />
                    </td>
                    <td className="py-2 px-3 w-40 min-w-[140px]">
                      <input className={cx(cellInputCls, 'text-right tabular-nums')} inputMode="numeric" aria-label={L('cAmt')} value={line.amount} onChange={e => setLine(line.key, { amount: e.target.value })} />
                    </td>
                    <td className={cx('py-2 px-3', T.num)}>{l?.pr ? fmt(l.pr.supplyNet) : line.productId ? <Badge tone="bad">{L('none')}</Badge> : ''}</td>
                    <td className={cx('py-2 px-3', T.num)}>{has ? fmt(l.std) : ''}</td>
                    <td className={cx('py-2 px-3 font-bold', T.num, has && l.disc < -0.5 ? 'text-red-400' : 'text-slate-200')}>{has ? fmt(l.disc) : ''}</td>
                    <td className={cx('py-2 px-3', T.num)}>{has ? fp(l.rate) : ''}</td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => removeLine(line.key)}
                        className="p-1.5 rounded-lg border border-red-500/20 bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-all inline-flex"
                        aria-label={L('rmLine')}
                        title={L('rmLine')}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Btn icon={Plus} onClick={() => setLines(ls => [...ls, blank()])}>
          {L('addLine')}
        </Btn>
        <Btn icon={ClipboardPaste} onClick={() => setPasteOpen(v => !v)} aria-expanded={pasteOpen}>
          {L('pasteSum')}
        </Btn>
      </div>

      {pasteOpen && (
        <div className="rounded-xl border border-white/5 bg-slate-950/30 p-4 space-y-3 animate-fade-in">
          <textarea
            className="w-full rounded-xl px-4 py-3 text-xs glass-input font-mono min-h-[110px] resize-y"
            placeholder={`${L('pastePh')}\nEX-001\t500\t7,650,000`}
            value={paste}
            onChange={e => setPaste(e.target.value)}
            data-autofocus
          />
          <div className="flex flex-wrap items-center gap-3">
            <Btn icon={ClipboardPaste} onClick={applyPaste}>
              {L('pasteApply')}
            </Btn>
            {pasteMsg && <span className="text-[11px] font-semibold text-slate-400">{pasteMsg}</span>}
          </div>
        </div>
      )}

      <Field label={L('memo')}>
        <input className={inputCls} value={note} onChange={e => setNote(e.target.value)} />
      </Field>

      <Stats
        items={[
          { label: L('cStd'), value: fmt(summary.std) },
          { label: L('cAct'), value: fmt(summary.act) },
          { label: L('cVat'), value: fmt(summary.vat) },
          { label: L('cGross'), value: fmt(summary.actGross) },
          { label: L('cDisc'), value: fmt(summary.disc), tone: 'accent' },
          { label: L('cRate'), value: fp(summary.rate), tone: 'accent' },
        ]}
      />
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{L('cStatus')}</span>
        {validIdx.length ? <Flags flags={summary.status} /> : <span className="text-xs text-slate-500">—</span>}
      </div>
      {err && (
        <p role="alert" className="text-xs font-semibold text-red-400">
          {err}
        </p>
      )}
    </Modal>
  );
}
