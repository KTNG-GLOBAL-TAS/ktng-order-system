import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { IMAGE_KEY_RX } from '@/lib/storage';

export const dynamic = 'force-dynamic';

/**
 * GET /product-images/{key}: a product cover image kept in the database (self-hosted deployments without Supabase Storage).
 * Public like the Supabase bucket it replaces: product pictures carry no personal data. The key is checked against the shape
 * the uploader writes ({productId}-{timestamp}.webp); anything else is 404. Images never change under one key → cached for a year.
 */
export async function GET(_req: NextRequest, context: { params: Promise<{ key: string }> }) {
  const { key } = await context.params;
  if (!key || !IMAGE_KEY_RX.test(key)) {
    return new NextResponse('Not found', { status: 404 });
  }
  const blob = await prisma.productImageBlob.findUnique({ where: { key } });
  if (!blob) {
    return new NextResponse('Not found', { status: 404 });
  }
  return new NextResponse(new Uint8Array(blob.data), {
    status: 200,
    headers: {
      'Content-Type': blob.contentType === 'image/webp' ? 'image/webp' : 'application/octet-stream',
      'Content-Length': String(blob.size),
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox"
    }
  });
}
