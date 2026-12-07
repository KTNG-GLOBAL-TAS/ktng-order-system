'use client';

import { useEffect, useState } from 'react';
import LedgerWorkspace from '@/components/ledger/LedgerWorkspace';
import SellerConsoleTabs from '@/components/SellerConsoleTabs';

/** Price & discount ledger in the seller console (tab «Реестр цен»). The ledger itself checks access on every request. */
export default function SellerLedgerPage() {
  const [canSeeOrders, setCanSeeOrders] = useState(true);

  useEffect(() => {
    let alive = true;
    fetch('/api/auth/me', { cache: 'no-store' })
      .then(r => r.json())
      .then(data => {
        const perms: string[] = data?.user?.permissions || [];
        const isSuper = data?.user?.role === 'ADMIN' || data?.user?.roleName === 'Суперадминистратор' || perms.includes('*');
        // the same list as the seller console's own gate (seller layout / middleware)
        const seller = isSuper || perms.some(p => ['orders:create', 'orders:view_all', 'orders:edit', 'products:stock_update', 'analytics:view'].includes(p));
        if (alive) setCanSeeOrders(seller);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="space-y-8">
      {canSeeOrders && <SellerConsoleTabs active="ledger" canLedger />}
      <LedgerWorkspace variant="seller" />
    </div>
  );
}
