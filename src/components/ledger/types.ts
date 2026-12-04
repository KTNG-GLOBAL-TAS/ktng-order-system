/**
 * Price & discount ledger — what GET /api/ledger/state returns (src/lib/ledger/service.ts getState + `me`).
 * The calculation documents come from src/lib/ledger/calc.ts; the page adds who changed what and when.
 */
import type {
  LedgerConfig,
  LedgerDistributorDoc,
  LedgerOrderDoc,
  LedgerPriceDoc,
  LedgerProductDoc,
} from '@/lib/ledger/calc';

export type LedgerProduct = LedgerProductDoc & { linked?: boolean; updatedBy?: string | null; updatedAt?: string };
export type LedgerPrice = LedgerPriceDoc;
export type LedgerDistributor = LedgerDistributorDoc & { linked?: boolean; updatedBy?: string | null; updatedAt?: string };

export interface LedgerChange {
  id: string;
  title: string;
  date: string;
  dir: 'up' | 'down';
  method: 'pct' | 'amt';
  value: number;
  adjustFixed: boolean;
  count: number;
  createdAt: string;
  createdBy: string | null;
  sample?: boolean;
}

export type LedgerOrder = LedgerOrderDoc & {
  id: string;
  updatedBy: string | null;
  updatedAt: string;
  createdAt: string;
  sample?: boolean;
};

export interface LedgerMe {
  id: string;
  name: string;
  canWrite: boolean;
  dashboard: string;
}

export interface LedgerState {
  config: LedgerConfig;
  products: LedgerProduct[];
  prices: LedgerPrice[];
  distributors: LedgerDistributor[];
  changes: LedgerChange[];
  orders: LedgerOrder[];
  names: Record<string, string>;
  me: LedgerMe;
}

export type LedgerTab = 'orders' | 'prices' | 'changes' | 'products' | 'dists' | 'settings';
export const LEDGER_TABS: LedgerTab[] = ['orders', 'prices', 'changes', 'products', 'dists', 'settings'];

/** An error of /api/ledger as the page handles it. */
export interface LedgerApiError {
  code: string;
  message: string;
  params?: Record<string, any>;
}

/** Which console the ledger is shown in: the colours of the console's own controls. */
export type LedgerVariant = 'admin' | 'seller';
