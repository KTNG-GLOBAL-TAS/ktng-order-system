'use client';

/** «Order check»: SAP orders of a month against the base prices of their dates — totals, by distributor, by order. */
import { Fragment } from 'react';
import { BarChart3, CalendarDays, ChevronDown, ChevronRight, ClipboardCheck, Coins, Percent, Pencil, Plus, Receipt, Scale, Truck } from 'lucide-react';
import type { EvalResult } from '@/lib/ledger/calc';
import { useLedger } from '../context';
import type { LedgerOrder } from '../types';
import { todayIso } from '../format';
import { Badge, Btn, dateCls, Field, Kpi, Panel, RowBtn, selectCls, T, cx } from '../ui';
import { EmptyGuide, Flags, SampleBadge, ToolBar } from './shared';
import { openOrderDialog } from '../dialogs/OrderDialog';

export default function OrdersTab() {
  const ctx = useLedger();
  const { L, state, view, setView, distList, dists, evalOrder, fmt, fp, vat, nameOf, canWrite, cfg } = ctx;
  const { month, fdist } = view;

  const toolbar = (
    <ToolBar
      actions={
        canWrite && (
          <Btn variant="primary" icon={Plus} onClick={() => openOrderDialog(ctx)}>
            {L('orderNew')}
          </Btn>
        )
      }
    >
      <Field label={L('fMonth')} className="w-full sm:w-44">
        <input type="month" className={dateCls} value={month} onChange={e => setView({ month: e.target.value })} />
      </Field>
      <Field label={L('dist')} className="w-full sm:w-64">
        <select className={selectCls} value={fdist} onChange={e => setView({ fdist: e.target.value })}>
          <option value="">{L('allDists')}</option>
          {distList().map(d => (
            <option key={d.id} value={d.id}>
              {d.name}
              {d.isStandard ? ` (${L('stdTag')})` : ''}
            </option>
          ))}
        </select>
      </Field>
      <Btn icon={CalendarDays} onClick={() => setView({ month: month ? '' : todayIso().slice(0, 7) })}>
        {month ? L('allPeriodBtn') : L('thisMonthBtn')}
      </Btn>
    </ToolBar>
  );

  if (!state.products.length && !state.orders.length) {
    return (
      <>
        {toolbar}
        <EmptyGuide />
      </>
    );
  }

  const list = state.orders
    .filter(o => (!month || (o.date || '').startsWith(month)) && (!fdist || o.distributorId === fdist))
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.orderNo || '').localeCompare(a.orderNo || ''));
  const ev = list.map(o => ({ o, r: evalOrder(o) }));
  const tot = ev.reduce((s, { r }) => ({ std: s.std + r.std, act: s.act + r.act, actGross: s.actGross + r.actGross }), { std: 0, act: 0, actGross: 0 });
  const disc = tot.std - tot.act;
  const rate = tot.std > 0 ? disc / tot.std : NaN;
  const issues = ev.filter(x => x.r.status[0][0] !== 'ok').length;
  const period = month || L('periodAll');

  const byDist: Record<string, { n: number; std: number; act: number }> = {};
  for (const { o, r } of ev) {
    const k = o.distributorId || '';
    (byDist[k] = byDist[k] || { n: 0, std: 0, act: 0 }).n++;
    byDist[k].std += r.std;
    byDist[k].act += r.act;
  }
  const distRows = Object.entries(byDist).sort((a, b) => b[1].std - a[1].std);

  const toggle = (id: string) => setView({ open: view.open.includes(id) ? view.open.filter(x => x !== id) : [...view.open, id] });

  return (
    <>
      {toolbar}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <Kpi
          tone="indigo"
          icon={ClipboardCheck}
          label={L('kpiOrders', { p: period })}
          value={L('nOrders', { n: list.length })}
          sub={<span className={issues ? 'text-amber-400' : 'text-emerald-400'}>{issues ? L('needCheck', { n: issues }) : L('allOk')}</span>}
        />
        <Kpi tone="cyan" icon={Scale} label={L('kpiStd')} value={fmt(tot.std)} sub={L('grossV', { v: fmt(tot.std + vat(tot.std)) })} />
        <Kpi tone="emerald" icon={Receipt} label={L('kpiAct')} value={fmt(tot.act)} sub={L('grossV', { v: fmt(tot.actGross) })} />
        <Kpi tone="amber" icon={Coins} label={L('kpiDisc')} value={fmt(disc)} sub={L('inclVatV', { v: fmt(tot.std + vat(tot.std) - tot.actGross) })} />
        <Kpi tone="primary" icon={Percent} label={L('kpiRate')} value={fp(rate)} sub={L('vsBase')} />
      </div>

      {distRows.length > 0 && (
        <Panel title={L('byDist')} sub={period} icon={Truck} iconCls="text-cyan-400">
          <div className={T.wrap}>
            <table className={T.table}>
              <thead>
                <tr className={T.headRow}>
                  <th className={T.th}>{L('dist')}</th>
                  <th className={cx(T.th, 'text-right')}>{L('cOrders')}</th>
                  <th className={cx(T.th, 'text-right')}>{L('cStd')}</th>
                  <th className={cx(T.th, 'text-right')}>{L('cAct')}</th>
                  <th className={cx(T.th, 'text-right')}>{L('cDisc')}</th>
                  <th className={cx(T.th, 'text-right')}>{L('cRate')}</th>
                  <th className={cx(T.th, 'text-right')}>{L('cRef')}</th>
                  <th className={cx(T.th, 'text-right')}>{L('cDiff')}</th>
                </tr>
              </thead>
              <tbody className={T.body}>
                {distRows.map(([k, v]) => {
                  const d = dists[k];
                  const r = v.std > 0 ? (v.std - v.act) / v.std : NaN;
                  const ref = d && typeof d.refRate === 'number' && isFinite(d.refRate) ? d.refRate : null;
                  const diff = ref != null && isFinite(r) ? r * 100 - ref : null;
                  return (
                    <tr key={k} className={T.row}>
                      <td className={cx(T.td, 'font-bold text-slate-200')}>
                        {d ? d.name : <span className="text-slate-500">{L('deletedDist')}</span>}
                        {d?.isStandard && (
                          <Badge tone="acc" className="ml-2">
                            {L('stdTag')}
                          </Badge>
                        )}
                      </td>
                      <td className={cx(T.td, T.num)}>{v.n}</td>
                      <td className={cx(T.td, T.num)}>{fmt(v.std)}</td>
                      <td className={cx(T.td, T.num)}>{fmt(v.act)}</td>
                      <td className={cx(T.td, T.num, 'font-bold text-slate-200')}>{fmt(v.std - v.act)}</td>
                      <td className={cx(T.td, T.num)}>{fp(r)}</td>
                      <td className={cx(T.td, T.num, 'text-slate-400')}>{ref != null ? ref.toFixed(2) + '%' : '—'}</td>
                      <td className={cx(T.td, T.num, diff != null && diff > cfg.tol ? 'text-red-400 font-bold' : 'text-slate-400')}>
                        {diff != null ? (diff > 0.005 ? '+' : '') + (Math.abs(diff) < 0.005 ? 0 : diff).toFixed(2) + '%p' : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      <Panel title={L('byOrder')} sub={L('byOrderSub')} icon={BarChart3}>
        {!list.length ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-400 font-semibold">{L('noOrders', { p: period })}</p>
            {canWrite && (
              <div className="mt-4 flex justify-center">
                <Btn variant="primary" icon={Plus} onClick={() => openOrderDialog(ctx)}>
                  {L('orderNew')}
                </Btn>
              </div>
            )}
          </div>
        ) : (
          <div className={T.wrap}>
            <table className={T.table}>
              <thead>
                <tr className={T.headRow}>
                  <th className={cx(T.th, 'w-8 pr-0')} aria-hidden />
                  <th className={T.th}>{L('cDate')}</th>
                  <th className={T.th}>{L('cNo')}</th>
                  <th className={T.th}>{L('dist')}</th>
                  <th className={cx(T.th, 'text-right')}>{L('cStd')}</th>
                  <th className={cx(T.th, 'text-right')}>{L('cAct')}</th>
                  <th className={cx(T.th, 'text-right')}>{L('cGross')}</th>
                  <th className={cx(T.th, 'text-right')}>{L('cDisc')}</th>
                  <th className={cx(T.th, 'text-right')}>{L('cRate')}</th>
                  <th className={T.th}>{L('cStatus')}</th>
                </tr>
              </thead>
              <tbody className={T.body}>
                {ev.map(({ o, r }) => {
                  const d = dists[o.distributorId];
                  const isOpen = view.open.includes(o.id);
                  return (
                    <Fragment key={o.id}>
                      <tr
                        className={cx(T.row, 'cursor-pointer', isOpen && 'bg-white/[0.04]')}
                        onClick={() => toggle(o.id)}
                        aria-expanded={isOpen}
                      >
                        <td className={cx(T.td, 'pr-0')}>
                          {isOpen ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-500" />}
                        </td>
                        <td className={cx(T.td, 'tabular-nums whitespace-nowrap')}>{o.date}</td>
                        <td className={cx(T.td, 'whitespace-nowrap')}>
                          <span className="font-mono font-semibold text-slate-200">{o.orderNo || '—'}</span>
                          <SampleBadge on={o.sample} />
                          {nameOf(o.updatedBy) && (
                            <span className={T.sub} title={L('cBy')}>
                              {L('cBy')}: {nameOf(o.updatedBy)}
                            </span>
                          )}
                        </td>
                        <td className={cx(T.td, 'font-semibold text-slate-200 min-w-[120px]')}>{d ? d.name : '—'}</td>
                        <td className={cx(T.td, T.num)}>{fmt(r.std)}</td>
                        <td className={cx(T.td, T.num)}>{fmt(r.act)}</td>
                        <td className={cx(T.td, T.num)}>
                          {fmt(r.actGross)}
                          <span className={T.sub}>
                            {L('cVat')} {fmt(r.vat)}
                          </span>
                        </td>
                        <td className={cx(T.td, T.num, 'font-bold', r.disc < -0.5 ? 'text-red-400' : 'text-slate-200')}>{fmt(r.disc)}</td>
                        <td className={cx(T.td, T.num)}>{fp(r.rate)}</td>
                        <td className={cx(T.td, 'min-w-[130px]')}>
                          <Flags flags={r.status} />
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-slate-950/30">
                          <td colSpan={10} className="px-4 sm:px-6 py-5">
                            <OrderDetail order={o} result={r} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className={T.foot}>
                  <td className={T.td} />
                  <td className={T.td} colSpan={3}>
                    {L('totalN', { n: list.length })}
                  </td>
                  <td className={cx(T.td, T.num)}>{fmt(tot.std)}</td>
                  <td className={cx(T.td, T.num)}>{fmt(tot.act)}</td>
                  <td className={cx(T.td, T.num)}>
                    {fmt(tot.actGross)}
                    <span className={T.sub}>
                      {L('cVat')} {fmt(tot.actGross - tot.act)}
                    </span>
                  </td>
                  <td className={cx(T.td, T.num)}>{fmt(disc)}</td>
                  <td className={cx(T.td, T.num)}>{fp(rate)}</td>
                  <td className={T.td} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}

function OrderDetail({ order: o, result: r }: { order: LedgerOrder; result: EvalResult }) {
  const ctx = useLedger();
  const { L, fmt, fp, canWrite } = ctx;
  return (
    <div className="space-y-3 animate-fade-in">
      <div className="rounded-xl border border-white/5 overflow-hidden">
        <div className={T.wrap}>
          <table className={T.table}>
            <thead>
              <tr className={T.nestedHeadRow}>
                <th className={T.th}>{L('cProduct')}</th>
                <th className={cx(T.th, 'text-right')}>{L('cQty')}</th>
                <th className={cx(T.th, 'text-right')}>{L('cBaseApplied')}</th>
                <th className={cx(T.th, 'text-right')}>{L('cStd')}</th>
                <th className={cx(T.th, 'text-right')}>{L('cAct')}</th>
                <th className={cx(T.th, 'text-right')}>{L('cUnitAct')}</th>
                <th className={cx(T.th, 'text-right')}>{L('cDisc')}</th>
                <th className={cx(T.th, 'text-right')}>{L('cRate')}</th>
                <th className={T.th}>{L('cStatus')}</th>
              </tr>
            </thead>
            <tbody className={T.body}>
              {r.lines.map((l, i) => (
                <tr key={i} className={T.row}>
                  <td className={cx(T.td, 'min-w-[180px]')}>
                    {l.prod ? (
                      <>
                        <span className={T.code}>{l.prod.code}</span> <span className="text-slate-200 font-semibold">{l.prod.name}</span>
                      </>
                    ) : (
                      <span className="text-red-400 font-semibold">{L('deletedProd')}</span>
                    )}
                  </td>
                  <td className={cx(T.td, T.num)}>{fmt(l.qty)}</td>
                  <td className={cx(T.td, T.num)}>
                    {l.pr ? (
                      <>
                        {fmt(l.pr.supplyNet)}
                        <span className={T.sub}>{L('fromD', { d: l.pr.validFrom })}</span>
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className={cx(T.td, T.num)}>{fmt(l.std)}</td>
                  <td className={cx(T.td, T.num)}>{fmt(l.act)}</td>
                  <td className={cx(T.td, T.num)}>{fmt(l.unit)}</td>
                  <td className={cx(T.td, T.num, 'font-bold', l.disc < -0.5 ? 'text-red-400' : 'text-slate-200')}>{fmt(l.disc)}</td>
                  <td className={cx(T.td, T.num)}>{fp(l.rate)}</td>
                  <td className={T.td}>
                    <Flags flags={l.flags} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-semibold">
        {canWrite && (
          <RowBtn icon={Pencil} onClick={() => openOrderDialog(ctx, o.id)}>
            {L('edit')}
          </RowBtn>
        )}
        {o.note && (
          <span className="text-slate-300">
            {L('memo')}: {o.note}
          </span>
        )}
        <span className="text-slate-500">
          {L('basisLbl')}: {o.basis === 'gross' ? L('basisGross') : L('basisNet')}
          {o.updatedAt ? ` · ${L('lastUpd')} ${o.updatedAt.slice(0, 16).replace('T', ' ')}` : ''}
        </span>
      </div>
    </div>
  );
}
