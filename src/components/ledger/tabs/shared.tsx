'use client';

/** Pieces several ledger tabs show: the first-steps guide, the pricing rules, the result chips, the tool bar. */
import { useState, type ReactNode } from 'react';
import { Calculator, FlaskConical, Inbox, Receipt, Truck, Package, ClipboardCheck } from 'lucide-react';
import type { Flag } from '@/lib/ledger/calc';
import { FLAG_KEY, useLedger, type LedgerKey } from '../context';
import { Badge, Btn } from '../ui';

export function Flags({ flags }: { flags: Flag[] }) {
  const { L } = useLedger();
  return (
    <span className="flex flex-wrap gap-1">
      {flags.map(([tone, key], i) => (
        <Badge key={i} tone={tone} className="!whitespace-normal leading-tight">
          {L(FLAG_KEY[key] || 'stOk')}
        </Badge>
      ))}
    </span>
  );
}

export function SampleBadge({ on }: { on?: boolean }) {
  const { L } = useLedger();
  if (!on) return null;
  return (
    <Badge tone="neutral" className="ml-1.5 align-middle">
      {L('sample')}
    </Badge>
  );
}

/** «{t}» in a text replaced by a highlighted tab name. */
export function withTab(text: string, tabName: string): ReactNode {
  const [before, after] = text.split('{t}');
  if (after === undefined) return text;
  return (
    <>
      {before}
      <span className="font-bold text-slate-200">{tabName}</span>
      {after}
    </>
  );
}

/** The bar above a tab's content: a hint or the filters on the left, the tab's actions on the right. */
export function ToolBar({ children, actions, center }: { children?: ReactNode; actions?: ReactNode; center?: boolean }) {
  return (
    <div className={`glass-panel rounded-2xl p-4 flex flex-col lg:flex-row gap-4 justify-between ${center ? 'lg:items-center' : 'lg:items-end'}`}>
      <div className="flex flex-wrap items-end gap-3 min-w-0 flex-1">{children}</div>
      {actions != null && <div className="flex flex-wrap items-center gap-2 lg:justify-end">{actions}</div>}
    </div>
  );
}

export function Hint({ children }: { children: ReactNode }) {
  return <p className="text-xs text-slate-400 font-semibold leading-relaxed max-w-3xl">{children}</p>;
}

/** No products and no orders yet: the three first steps and the sample data. */
export function EmptyGuide() {
  const { L, canWrite, call, refresh, setView, setTab, toast, fail } = useLedger();
  const [busy, setBusy] = useState(false);
  const steps: { icon: typeof Truck; text: LedgerKey; tab: LedgerKey }[] = [
    { icon: Truck, text: 'empty1', tab: 'tabDists' },
    { icon: Package, text: 'empty2', tab: 'tabProducts' },
    { icon: ClipboardCheck, text: 'empty3', tab: 'tabOrders' },
  ];
  const loadSample = async () => {
    setBusy(true);
    await loadSampleData({ L, call, refresh, setView, setTab, toast, fail });
    setBusy(false);
  };
  return (
    <div className="glass-panel rounded-3xl border border-white/5 p-8 sm:p-10">
      <div className="flex items-center gap-3">
        <Inbox className="h-8 w-8 text-slate-600 flex-shrink-0" />
        <h3 className="text-base font-bold text-slate-200">{L('emptyT')}</h3>
      </div>
      <ol className="mt-6 space-y-3">
        {steps.map((s, i) => (
          <li key={s.text} className="flex items-start gap-3 text-xs text-slate-400 font-semibold leading-relaxed">
            <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-[10px] font-extrabold text-slate-300">{i + 1}</span>
            <span className="pt-1">{withTab(L(s.text), L(s.tab))}</span>
          </li>
        ))}
      </ol>
      {canWrite && (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Btn icon={FlaskConical} busy={busy} onClick={loadSample}>
            {L('sampleTry')}
          </Btn>
          <span className="text-[11px] text-slate-500 font-semibold">{L('sampleHint')}</span>
        </div>
      )}
    </div>
  );
}

/** Sample data in the person's language (the server keeps the labels it is given). */
export async function loadSampleData({
  L,
  call,
  refresh,
  setView,
  setTab,
  toast,
  fail,
}: Pick<ReturnType<typeof useLedger>, 'L' | 'call' | 'refresh' | 'setView' | 'setTab' | 'toast' | 'fail'>) {
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  try {
    await call('POST', '/sample', {
      month,
      labels: {
        prodA: L('spProd', { x: 'A' }),
        prodB: L('spProd', { x: 'B' }),
        prodC: L('spProd', { x: 'C' }),
        unitPack: L('pUnitDef'),
        unitCarton: (L('pUnitPh').split(',')[1] || '').trim(),
        distStd: L('sample') + ' · ' + L('stdDist'),
        distB: L('spDistB'),
        sample: L('sample'),
        firstNote: L('pFirst'),
        changeTitle: L('spChange'),
        note1: L('spNote1'),
        note2: L('spNote2'),
      },
    });
    setView({ month });
    await refresh();
    setTab('orders');
    toast(L('sampleLoaded'));
  } catch (e: any) {
    if (e?.code === 'sample_exists') {
      await refresh().catch(() => {});
      toast(L('sampleLoaded'));
      return;
    }
    fail(e);
  }
}

/** How the distributor and consumer prices follow the base price (with the current settings). */
export function RulesExplainer() {
  const { L, cfg, fmt } = useLedger();
  const rules: { title: string; formula: string; text: string; icon: typeof Truck; iconCls: string }[] = [
    { title: L('lvDist'), formula: L('rDistF'), text: L('rDistP', { r: cfg.distRate, u: fmt(cfg.roundUnit) }), icon: Truck, iconCls: 'text-cyan-400' },
    { title: L('lvCons'), formula: L('rConsF'), text: L('rConsP', { r: cfg.consRate }), icon: Receipt, iconCls: 'text-emerald-400' },
    { title: L('rVatH'), formula: L('rVatF', { r: cfg.vatRate }), text: L('rVatP'), icon: Calculator, iconCls: 'text-amber-400' },
  ];
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {rules.map(r => (
        <div key={r.title} className="glass-panel rounded-2xl p-5 space-y-3 min-w-0">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-200">
            <r.icon className={`h-4 w-4 ${r.iconCls}`} />
            <span>{r.title}</span>
          </div>
          <div className="p-3 rounded-xl bg-slate-800/50 border border-white/5 text-xs font-mono text-slate-200 overflow-x-auto whitespace-nowrap">{r.formula}</div>
          <p className="text-xs text-slate-400 leading-relaxed">{r.text}</p>
        </div>
      ))}
    </div>
  );
}
