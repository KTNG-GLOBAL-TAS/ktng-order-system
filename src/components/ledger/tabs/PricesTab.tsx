'use client';

/** «Price list»: the three price levels of every product on a date, its base price history, the Excel file. */
import { useState, type ReactNode } from 'react';
import { Download, History, ListOrdered, Plus, Search, TrendingUp } from 'lucide-react';
import { useLedger, type LedgerKey } from '../context';
import { todayIso } from '../format';
import { Badge, Btn, dateCls, Field, inputCls, Panel, RowBtn, T, cx } from '../ui';
import { EmptyGuide, RulesExplainer, ToolBar } from './shared';

export default function PricesTab() {
  const ctx = useLedger();
  const { L, state, view, setView, prodList, priceAt, derive, fmt, vat, canWrite, open, toast } = ctx;
  const { pdate, q } = view;
  const [busy, setBusy] = useState(false);

  const download = async () => {
    setBusy(true);
    try {
      const r = await fetch('/api/ledger/export', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sheets: buildPriceSheets(ctx) }),
      });
      if (r.status === 401) {
        window.location.href = '/login';
        return;
      }
      if (!r.ok) throw { message: `HTTP ${r.status}` };
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = `price-list_${pdate}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      toast(L('dlSaved'));
    } catch (e: any) {
      toast(L('dlFail', { m: e?.message ? ': ' + e.message : '' }), 'bad');
    } finally {
      setBusy(false);
    }
  };

  const toolbar = (
    <ToolBar
      actions={
        <>
          <Btn variant="primary" icon={Download} busy={busy} onClick={download} title={L('dlTitle', { d: pdate })}>
            {L('dlBtn')}
          </Btn>
          {canWrite && (
            <Btn icon={TrendingUp} onClick={() => openChange(ctx)}>
              {L('changeReg')}
            </Btn>
          )}
        </>
      }
    >
      <Field label={L('fPdate')} className="w-full sm:w-44">
        <input type="date" className={dateCls} value={pdate} onChange={e => setView({ pdate: e.target.value || todayIso() })} />
      </Field>
      <Field label={L('fQ')} className="w-full sm:w-72">
        <span className="relative block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
          <input className={cx(inputCls, 'pl-10')} placeholder={L('fQPh')} value={q} onChange={e => setView({ q: e.target.value })} />
        </span>
      </Field>
    </ToolBar>
  );

  if (!state.products.length) {
    return (
      <>
        {toolbar}
        <EmptyGuide />
      </>
    );
  }

  const ps = prodList(true).filter(p => !q || `${p.code} ${p.name}`.toLowerCase().includes(q.toLowerCase()));
  const cell = (net: number, extra?: ReactNode) => (
    <>
      <span className="inline-flex items-center gap-2">
        {extra}
        <span className="font-bold text-slate-100">{fmt(net)}</span>
      </span>
      <span className={T.sub}>{L('cellSub', { v: fmt(vat(net)), g: fmt(net + vat(net)) })}</span>
    </>
  );
  const rule = (fixed: boolean, rate: number, isDefault: boolean) =>
    fixed ? (
      <Badge tone="warn">{L('fixed')}</Badge>
    ) : (
      <Badge tone={isDefault ? 'neutral' : 'acc'}>
        +{rate}%{isDefault ? ` ${L('dflt')}` : ''}
      </Badge>
    );
  const actions = (pid: string) => (
    <td className={cx(T.td, 'text-right whitespace-nowrap')}>
      <span className="inline-flex gap-2">
        <RowBtn icon={History} title={L('hist')} onClick={() => open({ kind: 'history', productId: pid })} />
        {canWrite && <RowBtn icon={Plus} title={L('priceReg')} onClick={() => open({ kind: 'price', productId: pid })} />}
      </span>
    </td>
  );

  return (
    <>
      {toolbar}
      <Panel title={L('plTitle', { d: pdate })} sub={L('plSub')} icon={ListOrdered}>
        <div className={T.wrap}>
          <table className={T.table}>
            <thead>
              <tr className={T.headRow}>
                <th className={T.th}>{L('cProduct')}</th>
                <th className={T.th}>{L('cUnit')}</th>
                <th className={T.th}>{L('cFrom')}</th>
                <th className={cx(T.th, 'text-right !whitespace-normal min-w-[130px]')}>{L('lvStd')}</th>
                <th className={cx(T.th, 'text-right !whitespace-normal min-w-[130px]')}>{L('lvDist')}</th>
                <th className={cx(T.th, 'text-right !whitespace-normal min-w-[130px]')}>{L('lvCons')}</th>
                <th className={T.th} aria-label={L('hist')} />
              </tr>
            </thead>
            <tbody className={T.body}>
              {ps.map(p => {
                const pr = priceAt(p.id, pdate);
                const name = (
                  <td className={cx(T.td, 'min-w-[200px]')}>
                    <span className={T.code}>{p.code}</span> <span className="font-semibold text-slate-200">{p.name}</span>
                    {p.active === false && (
                      <Badge tone="neutral" className="ml-1.5">
                        {L('inactive')}
                      </Badge>
                    )}
                  </td>
                );
                if (!pr) {
                  return (
                    <tr key={p.id} className={T.row}>
                      {name}
                      <td className={T.td}>{p.unit}</td>
                      <td className={T.td} colSpan={4}>
                        <Badge tone="bad">{L('noPriceOn')}</Badge>
                      </td>
                      {actions(p.id)}
                    </tr>
                  );
                }
                const d = derive(p, pr.supplyNet);
                return (
                  <tr key={p.id} className={T.row}>
                    {name}
                    <td className={T.td}>{p.unit}</td>
                    <td className={cx(T.td, 'tabular-nums whitespace-nowrap')}>{pr.validFrom}</td>
                    <td className={cx(T.td, T.num)}>{cell(pr.supplyNet)}</td>
                    <td className={cx(T.td, T.num)}>{cell(d.dist, rule(d.distFixed, d.dr, d.drDef))}</td>
                    <td className={cx(T.td, T.num)}>{cell(d.cons, rule(d.consFixed, d.cr, d.crDef))}</td>
                    {actions(p.id)}
                  </tr>
                );
              })}
              {!ps.length && (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-xs text-slate-500 font-semibold">
                    {L('noResults')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>
      <RulesExplainer />
    </>
  );
}

/** «Register price change»: needs at least one active product. */
export function openChange({ prodList, toast, L, open }: ReturnType<typeof useLedger>) {
  if (!prodList(false).length) {
    toast(L('needProd2'), 'bad');
    return;
  }
  open({ kind: 'change' });
}

/** The price list of the chosen date as two sheets (prices, settings) in the person's language; /api/ledger/export lays them out. */
export function buildPriceSheets({ L, view, prodList, priceAt, derive, vat, cfg, locale }: ReturnType<typeof useLedger>) {
  const d = view.pdate;
  const safeName = (s: string) => s.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31);
  const sub = [L('basisNet'), L('cVat'), L('cGross')];
  const rows: (string | number)[][] = [
    [L('cCode'), L('cName'), L('cUnit'), L('cState'), L('cFrom'), L('lvStd'), '', '', L('lvDist'), '', '', '', L('lvCons'), '', '', ''],
    ['', '', '', '', '', ...sub, L('xRule'), ...sub, L('xRule'), ...sub],
  ];
  const trio = (n: number) => [n, vat(n), n + vat(n)];
  const rule = (fixed: boolean, rate: number, isDefault: boolean) => (fixed ? L('fixed') : `+${rate}%${isDefault ? ` (${L('dflt')})` : ''}`);
  for (const p of prodList(true)) {
    const pr = priceAt(p.id, d);
    const st = p.active === false ? L('inactive') : L('active');
    if (!pr) {
      rows.push([p.code, p.name, p.unit || '', st, L('noPriceOn')]);
      continue;
    }
    const r = derive(p, pr.supplyNet);
    rows.push([p.code, p.name, p.unit || '', st, pr.validFrom, ...trio(pr.supplyNet), rule(r.distFixed, r.dr, r.drDef), ...trio(r.dist), rule(r.consFixed, r.cr, r.crDef), ...trio(r.cons)]);
  }
  const merges = [0, 1, 2, 3, 4].map(col => [0, col, 1, col]).concat([[0, 5, 0, 7], [0, 8, 0, 11], [0, 12, 0, 15]]);
  const k = (key: LedgerKey) => L(key);
  const info: (string | number)[][] = [
    [k('title')],
    [k('fPdate'), d],
    [k('xGen'), new Date().toLocaleString(locale)],
    [k('mCur'), 'UZS'],
    [k('sVat'), cfg.vatRate],
    [k('sDr'), cfg.distRate],
    [k('sCr'), cfg.consRate],
    [k('sRu'), cfg.roundUnit],
    [],
    [k('lvDist'), k('rDistF')],
    [k('lvCons'), k('rConsF')],
    [k('rVatH'), L('rVatF', { r: cfg.vatRate })],
  ];
  return [
    { name: safeName(L('tabPrices')), rows, merges, widths: [12, 30, 8, 10, 12, 14, 12, 14, 14, 14, 12, 14, 14, 14, 12, 14], numbers: { fromRow: 2, fromCol: 5, toCol: 15 }, headerRows: 2 },
    { name: safeName(L('setTitle')), rows: info, widths: [36, 64] },
  ];
}
