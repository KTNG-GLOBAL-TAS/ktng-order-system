'use client';

import Link from 'next/link';
import { BadgePercent, BarChart3, Briefcase, ShoppingBag } from 'lucide-react';
import { useTranslation } from '@/i18n/context';

export type SellerConsoleTab = 'orders' | 'products' | 'ledger';

interface SellerConsoleTabsProps {
  active: SellerConsoleTab;
  /** On /seller the orders / SKU tabs switch in place; elsewhere (the ledger) they lead back to /seller. */
  onSelect?: (tab: 'orders' | 'products') => void;
  /** ledger:view or ledger:edit (or the superadmin). */
  canLedger: boolean;
}

const tabCls = (on: boolean) =>
  `px-5 py-3 text-xs font-extrabold uppercase tracking-wider transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
    on ? 'border-cyan-500 text-cyan-400 bg-cyan-500/5' : 'border-transparent text-slate-400 hover:text-white hover:bg-white/5'
  }`;

/** The tab bar of the seller console: incoming orders, SKU monitoring, analytics, price ledger. */
export default function SellerConsoleTabs({ active, onSelect, canLedger }: SellerConsoleTabsProps) {
  const { t } = useTranslation();

  const local = (tab: 'orders' | 'products', label: string, Icon: typeof Briefcase) =>
    onSelect ? (
      <button type="button" onClick={() => onSelect(tab)} className={tabCls(active === tab)}>
        <Icon className="w-4 h-4" />
        <span>{label}</span>
      </button>
    ) : (
      // no prefetch: a person with the ledger alone (no seller console) sees these tabs for a moment before they hide
      <Link href={tab === 'orders' ? '/seller' : '/seller?tab=products'} prefetch={false} className={tabCls(active === tab)}>
        <Icon className="w-4 h-4" />
        <span>{label}</span>
      </Link>
    );

  return (
    <div className="flex border-b border-white/5 gap-2 select-none overflow-x-auto">
      {local('orders', t('seller.incomingOrders'), Briefcase)}
      {local('products', t('seller.skuMonitoring'), ShoppingBag)}
      <a href="/analytics" className={tabCls(false)}>
        <BarChart3 className="w-4 h-4 text-cyan-400" />
        <span>{t('navigation.analytics')}</span>
      </a>
      {canLedger && (
        <Link href="/seller/ledger" className={tabCls(active === 'ledger')} aria-current={active === 'ledger' ? 'page' : undefined}>
          <BadgePercent className={`w-4 h-4 ${active === 'ledger' ? '' : 'text-cyan-400'}`} />
          <span>{t('navigation.priceLedger')}</span>
        </Link>
      )}
    </div>
  );
}
