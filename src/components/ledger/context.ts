'use client';

/**
 * Price & discount ledger — what every tab and dialog of the page shares: the state read from /api/ledger/state, the
 * rules of src/lib/ledger/calc.ts bound to the current settings, the texts of the order system's dictionary (`ledger`
 * section), the filters, and the toast / confirm / dialog helpers.
 */
import { createContext, useContext } from 'react';
import type { Derived, EvalResult, LedgerConfig, LedgerOrderDoc, LedgerProductDoc } from '@/lib/ledger/calc';
import type { LedgerTranslations } from '@/i18n/types';
import type { LedgerApiError, LedgerDistributor, LedgerPrice, LedgerProduct, LedgerState, LedgerTab, LedgerVariant } from './types';

export type LedgerKey = keyof LedgerTranslations;
export type Params = Record<string, string | number>;

export interface LedgerView {
  /** Orders: the month shown (YYYY-MM), '' = all periods. */
  month: string;
  /** Orders: one distributor, '' = all. */
  fdist: string;
  /** Price list: the date (YYYY-MM-DD). */
  pdate: string;
  /** Price list: search by code or name. */
  q: string;
  /** Orders whose product lines are open. */
  open: string[];
}

export type DialogSpec =
  | { kind: 'order'; id?: string }
  | { kind: 'product'; id?: string }
  | { kind: 'dist'; id?: string }
  | { kind: 'price'; productId: string }
  | { kind: 'history'; productId: string }
  | { kind: 'change' };

export interface LedgerCtx {
  state: LedgerState;
  cfg: LedgerConfig;
  canWrite: boolean;
  variant: LedgerVariant;
  L: (key: LedgerKey, params?: Params) => string;
  locale: string;
  fmt: (v: number) => string;
  fp: (v: number) => string;
  vat: (net: number) => number;
  products: Record<string, LedgerProduct>;
  dists: Record<string, LedgerDistributor>;
  /** Products sorted by code; `all` = with the inactive ones. */
  prodList: (all: boolean) => LedgerProduct[];
  /** Distributors: the standard one first, then by name. */
  distList: () => LedgerDistributor[];
  priceAt: (productId: string, date: string) => LedgerPrice | null;
  derive: (prod: Pick<LedgerProductDoc, 'distRate' | 'consRate' | 'distFixed' | 'consFixed'>, supply: number) => Derived;
  evalOrder: (o: LedgerOrderDoc) => EvalResult;
  nameOf: (userId?: string | null) => string;
  view: LedgerView;
  setView: (patch: Partial<LedgerView>) => void;
  tab: LedgerTab;
  setTab: (tab: LedgerTab) => void;
  call: (method: string, path: string, body?: unknown) => Promise<any>;
  refresh: () => Promise<void>;
  toast: (message: string, kind?: 'ok' | 'bad') => void;
  fail: (e: unknown) => void;
  confirm: (title: string, message: string, okLabel?: string) => Promise<boolean>;
  open: (dialog: DialogSpec) => void;
  close: () => void;
}

export const LedgerContext = createContext<LedgerCtx | null>(null);

export function useLedger(): LedgerCtx {
  const ctx = useContext(LedgerContext);
  if (!ctx) throw new Error('useLedger outside LedgerWorkspace');
  return ctx;
}

/** /api/ledger: JSON in and out; 401 goes to the sign-in page as everywhere in the order system. */
export async function ledgerApi(method: string, path: string, body?: unknown): Promise<any> {
  let r: Response;
  try {
    r = await fetch('/api/ledger' + path, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw { code: 'network', message: '' } satisfies LedgerApiError;
  }
  let j: any = null;
  try {
    j = await r.json();
  } catch {
    /* not JSON */
  }
  if (r.status === 401) {
    window.location.href = j?.code === 'SESSION_EXPIRED_ANOTHER_DEVICE' ? '/login?reason=session_expired' : '/login';
    throw { code: 'unauthenticated', message: '' } satisfies LedgerApiError;
  }
  if (!r.ok) {
    throw { code: j?.code || (r.status === 403 ? 'forbidden' : 'error'), message: j?.error || `HTTP ${r.status}`, params: j?.params || {} } satisfies LedgerApiError;
  }
  return j;
}

/** The order-line flags of calc.ts (snake keys of the old page) → the dictionary keys. */
export const FLAG_KEY: Record<string, LedgerKey> = {
  st_missing: 'stMissing',
  st_over: 'stOver',
  st_over_line: 'stOverLine',
  st_dev: 'stDev',
  st_ref: 'stRef',
  st_ok: 'stOk',
};
