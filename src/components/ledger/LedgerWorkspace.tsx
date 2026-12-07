'use client';

/**
 * Price & discount ledger — the page inside the order system's shell (/admin/ledger in the admin console, /seller/ledger in
 * the seller console). Data: /api/ledger (src/lib/ledger); rules: src/lib/ledger/calc.ts; texts: the `ledger` section of
 * the order system's dictionaries, in the language chosen in the shell.
 *
 * The whole ledger is small: one read brings everything. It is repeated every 15 s (while the tab is visible) and after
 * every save, so several people see each other's entries.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BadgePercent, ClipboardCheck, ListOrdered, Package, RefreshCw, SlidersHorizontal, TrendingUp, Truck } from 'lucide-react';
import { useTranslation } from '@/i18n/context';
import { DEFAULT_CONFIG, derive as deriveRule, evalOrder as evalRule, isNum, priceAt as priceAtRule, vatOf, type LedgerConfig } from '@/lib/ledger/calc';
import { LedgerContext, ledgerApi, type DialogSpec, type LedgerCtx, type LedgerKey, type LedgerView, type Params } from './context';
import { formatAmount, formatShare, localeOf, todayIso } from './format';
import { LEDGER_TABS, type LedgerApiError, type LedgerState, type LedgerTab, type LedgerVariant } from './types';
import { Banner, Btn, ConfirmDialog, Loading, Segmented, Toast } from './ui';
import OrdersTab from './tabs/OrdersTab';
import PricesTab from './tabs/PricesTab';
import ChangesTab from './tabs/ChangesTab';
import ProductsTab from './tabs/ProductsTab';
import DistributorsTab from './tabs/DistributorsTab';
import SettingsTab from './tabs/SettingsTab';
import OrderDialog from './dialogs/OrderDialog';
import ProductDialog from './dialogs/ProductDialog';
import DistributorDialog from './dialogs/DistributorDialog';
import PriceDialog from './dialogs/PriceDialog';
import HistoryDialog from './dialogs/HistoryDialog';
import ChangeDialog from './dialogs/ChangeDialog';

const TAB_KEY = 'pl-tab';
const TAB_META: Record<LedgerTab, { label: LedgerKey; icon: typeof ClipboardCheck }> = {
  orders: { label: 'tabOrders', icon: ClipboardCheck },
  prices: { label: 'tabPrices', icon: ListOrdered },
  changes: { label: 'tabChanges', icon: TrendingUp },
  products: { label: 'tabProducts', icon: Package },
  dists: { label: 'tabDists', icon: Truck },
  settings: { label: 'tabSettings', icon: SlidersHorizontal },
};

type LoadIssue = { kind: 'forbidden' } | { kind: 'error'; message: string } | null;

export default function LedgerWorkspace({ variant }: { variant: LedgerVariant }) {
  const { t, language } = useTranslation();
  const L = useCallback((key: LedgerKey, params?: Params) => t(`ledger.${key}`, params), [t]);
  const locale = localeOf(language);

  /* ── data ── */
  const [state, setState] = useState<LedgerState | null>(null);
  const [issue, setIssue] = useState<LoadIssue>(null);
  const [slow, setSlow] = useState(false);
  const lastKey = useRef('');

  const refresh = useCallback(async () => {
    const s: LedgerState = await ledgerApi('GET', '/state');
    setIssue(null);
    setSlow(false);
    const key = JSON.stringify(s);
    if (key !== lastKey.current) {
      lastKey.current = key;
      setState(s);
    }
  }, []);

  const load = useCallback(async () => {
    try {
      await refresh();
    } catch (e) {
      const err = e as LedgerApiError;
      setSlow(false);
      if (err?.code === 'unauthenticated') return;
      setIssue(err?.code === 'forbidden' ? { kind: 'forbidden' } : { kind: 'error', message: err?.message || '' });
    }
  }, [refresh]);

  useEffect(() => {
    const slowTimer = setTimeout(() => setSlow(true), 10000);
    load().finally(() => clearTimeout(slowTimer));
    const timer = setInterval(() => {
      if (!document.hidden) refresh().catch(() => {});
    }, 15000);
    const onVisible = () => {
      if (!document.hidden) refresh().catch(() => {});
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(slowTimer);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load, refresh]);

  /* ── tab and filters ── */
  const [tab, setTabState] = useState<LedgerTab>('orders');
  useEffect(() => {
    try {
      const saved = localStorage.getItem(TAB_KEY) as LedgerTab | null;
      if (saved && LEDGER_TABS.includes(saved)) setTabState(saved);
    } catch {
      /* storage unavailable */
    }
  }, []);
  const setTab = useCallback((next: LedgerTab) => {
    setTabState(next);
    try {
      localStorage.setItem(TAB_KEY, next);
    } catch {
      /* storage unavailable */
    }
  }, []);

  const [view, setViewState] = useState<LedgerView>(() => ({ month: todayIso().slice(0, 7), fdist: '', pdate: todayIso(), q: '', open: [] }));
  const setView = useCallback((patch: Partial<LedgerView>) => setViewState(v => ({ ...v, ...patch })), []);

  /* ── toast, confirm, dialogs ── */
  const [toastState, setToastState] = useState<{ message: string; kind: 'ok' | 'bad'; n: number } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();
  const toast = useCallback((message: string, kind: 'ok' | 'bad' = 'ok') => {
    clearTimeout(toastTimer.current);
    setToastState(s => ({ message, kind, n: (s?.n || 0) + 1 }));
    toastTimer.current = setTimeout(() => setToastState(null), 3200);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const [confirmState, setConfirmState] = useState<{ title: string; message: string; okLabel: string; resolve: (v: boolean) => void } | null>(null);
  const confirm = useCallback(
    (title: string, message: string, okLabel?: string) =>
      new Promise<boolean>(resolve => setConfirmState({ title, message, okLabel: okLabel || L('ok'), resolve })),
    [L]
  );
  const answer = (yes: boolean) => {
    confirmState?.resolve(yes);
    setConfirmState(null);
  };

  const [dialog, setDialog] = useState<DialogSpec | null>(null);
  const close = useCallback(() => setDialog(null), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (confirmState) {
        confirmState.resolve(false);
        setConfirmState(null);
      } else if (dialog) setDialog(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [confirmState, dialog]);

  const fail = useCallback(
    (e: unknown) => {
      const err = (e || {}) as LedgerApiError;
      const p = err.params || {};
      switch (err.code) {
        case 'unauthenticated':
          return;
        case 'forbidden':
          toast(L('eRo'), 'bad');
          refresh().catch(() => {});
          return;
        case 'network':
          return toast(L('eNoconn'), 'bad');
        case 'dup_order':
          return toast(L('oErrDup', { n: p.n || '' }), 'bad');
        case 'dup_code':
          return toast(L('pErrDup', { c: p.code || '' }), 'bad');
        case 'in_use':
          return toast(L('eInUse', { n: p.n || '' }), 'bad');
        default:
          toast(L('eSave', { m: err.message ? ': ' + err.message : '' }), 'bad');
      }
    },
    [L, refresh, toast]
  );

  /* ── the rules bound to the current state ── */
  const ctx = useMemo<LedgerCtx | null>(() => {
    if (!state) return null;
    const cfg: LedgerConfig = { ...DEFAULT_CONFIG };
    for (const k of Object.keys(DEFAULT_CONFIG) as (keyof LedgerConfig)[]) {
      if (isNum(state.config?.[k])) cfg[k] = state.config[k];
    }
    const products = Object.fromEntries(state.products.map(p => [p.id, p]));
    const dists = Object.fromEntries(state.distributors.map(d => [d.id, d]));
    const calcCtx = { cfg, products, prices: state.prices, distributors: dists };
    return {
      state,
      cfg,
      canWrite: state.me?.canWrite === true,
      variant,
      L,
      locale,
      fmt: v => formatAmount(v, locale),
      fp: formatShare,
      vat: net => vatOf(net, cfg),
      products,
      dists,
      prodList: all =>
        state.products
          .filter(p => all || p.active !== false)
          .sort((a, b) => (a.code || '').localeCompare(b.code || '', undefined, { numeric: true })),
      distList: () =>
        [...state.distributors].sort((a, b) => (b.isStandard ? 1 : 0) - (a.isStandard ? 1 : 0) || (a.name || '').localeCompare(b.name || '')),
      priceAt: (productId, date) => priceAtRule(state.prices, productId, date),
      derive: (prod, supply) => deriveRule(prod, supply, cfg),
      evalOrder: o => evalRule(o, calcCtx),
      nameOf: id => (id && state.names?.[id]) || '',
      view,
      setView,
      tab,
      setTab,
      call: ledgerApi,
      refresh,
      toast,
      fail,
      confirm,
      open: setDialog,
      close,
    };
  }, [state, variant, L, locale, view, setView, tab, setTab, refresh, toast, fail, confirm, close]);

  /* ── render ── */
  const header = (
    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
      <div className="min-w-0">
        <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
          <BadgePercent className={variant === 'seller' ? 'h-5 w-5 text-cyan-400' : 'h-5 w-5 text-primary'} />
          <span>{L('title')}</span>
        </h2>
        <span className="block text-xs text-slate-400 mt-1 font-semibold">
          {L('mCur')} <span className="text-slate-200">UZS</span> · {L('mVat')}{' '}
          <span className="text-slate-200 tabular-nums">{ctx ? ctx.cfg.vatRate : DEFAULT_CONFIG.vatRate}%</span> · {L('mBasis')}:{' '}
          <span className="text-slate-200">{L('lvStd')}</span>
        </span>
      </div>
    </div>
  );

  if (!ctx) {
    return (
      <div className="space-y-6 animate-fade-in">
        {header}
        {issue ? (
          <Banner
            tone="bad"
            action={
              <Btn icon={RefreshCw} onClick={() => { setIssue(null); load(); }}>
                {t('common.refresh')}
              </Btn>
            }
          >
            {issue.kind === 'forbidden' ? L('bNoconn') : L('bLoadfail', { m: issue.message ? ': ' + issue.message : '' })}
          </Banner>
        ) : (
          <>
            {slow && <Banner tone="warn">{L('bSlow')}</Banner>}
            <Loading label={t('common.loading')} />
          </>
        )}
      </div>
    );
  }

  return (
    <LedgerContext.Provider value={ctx}>
      <div className="space-y-6 animate-fade-in pb-16">
        {toastState && <Toast key={toastState.n} message={toastState.message} kind={toastState.kind} />}
        {header}
        <Segmented
          label={L('title')}
          variant={variant}
          active={tab}
          onSelect={setTab}
          items={LEDGER_TABS.map(k => ({ key: k, label: L(TAB_META[k].label), icon: TAB_META[k].icon }))}
        />
        {!ctx.canWrite && <Banner tone="info">{L('bRo')}</Banner>}
        {tab === 'orders' && <OrdersTab />}
        {tab === 'prices' && <PricesTab />}
        {tab === 'changes' && <ChangesTab />}
        {tab === 'products' && <ProductsTab />}
        {tab === 'dists' && <DistributorsTab />}
        {tab === 'settings' && <SettingsTab />}
      </div>

      {dialog?.kind === 'order' && <OrderDialog id={dialog.id} />}
      {dialog?.kind === 'product' && <ProductDialog id={dialog.id} />}
      {dialog?.kind === 'dist' && <DistributorDialog id={dialog.id} />}
      {dialog?.kind === 'price' && <PriceDialog productId={dialog.productId} />}
      {dialog?.kind === 'history' && <HistoryDialog productId={dialog.productId} />}
      {dialog?.kind === 'change' && <ChangeDialog />}
      {confirmState && (
        <ConfirmDialog
          title={confirmState.title}
          message={confirmState.message}
          okLabel={confirmState.okLabel}
          cancelLabel={L('cancel')}
          onAnswer={answer}
        />
      )}
    </LedgerContext.Provider>
  );
}
