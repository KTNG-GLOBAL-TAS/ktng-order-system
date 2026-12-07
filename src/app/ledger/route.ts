import { NextRequest, NextResponse } from 'next/server';
import { hasPermission, requirePermissionAsync } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/**
 * The old address of the price & discount ledger. The ledger now lives inside the order system's consoles:
 * /admin/ledger (admin console) and /seller/ledger (seller console). Old links and bookmarks land in the console the
 * person works in: the seller console when it is their home page or they have no admin console, otherwise the admin one.
 */

// the same lists as the console gates (middleware rules 7 and 8, admin / seller layouts)
const ADMIN_CONSOLE = [
  'users:read', 'users:manage', 'roles:manage', 'companies:read', 'companies:manage',
  'products:read', 'products:manage', 'products:stock_update', 'product_groups:manage',
  'tags:manage', 'promotions:read', 'promotions:manage', 'analytics:view',
  'templates:manage', 'placeholders:manage', 'import:execute', 'logs:view', 'settings:manage',
];
const SELLER_CONSOLE = ['orders:create', 'orders:view_all', 'orders:edit', 'products:stock_update', 'analytics:view'];

/** A relative Location: behind a TLS proxy req.url can name the internal address (see sessionCheckUrl in the middleware). */
const go = (path: string) => new NextResponse(null, { status: 307, headers: { Location: path, 'Cache-Control': 'no-store' } });

export async function GET(req: NextRequest) {
  let session;
  try {
    session = await requirePermissionAsync(req, ['ledger:view', 'ledger:edit']);
  } catch {
    return go('/login');
  }
  const admin = hasPermission(session, ADMIN_CONSOLE);
  const seller = hasPermission(session, SELLER_CONSOLE);
  const sellerHome = (session.defaultDashboard || '').startsWith('/seller');
  const target = admin && !(seller && sellerHome) ? '/admin/ledger' : '/seller/ledger';
  return go(target);
}
