import { NextResponse } from 'next/server';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';

export const dynamic = 'force-dynamic';

export async function GET() {
  const repos = createDataAccess({ actor: null, mode: resolveExecutionMode() });
  const localConfig = await repos.partnerSubscriptions.getPaymentConfig();

  // If Supabase cloud has a persisted row and local is still empty, pull it cleanly.
  if (!localConfig.wechatQrUrl && !localConfig.alipayQrUrl) {
    const url = process.env.SUPABASE_URL?.trim() || process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    const anonOrService =
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
    if (url && anonOrService && url.startsWith('https://')) {
      try {
        const res = await fetch(
          `${url}/rest/v1/platform_payment_config?id=eq.default&select=wechat_qr_url,alipay_qr_url,wechat_account_name,alipay_account_name,updated_at`,
          {
            headers: {
              apikey: anonOrService,
              Authorization: `Bearer ${anonOrService}`
            },
            cache: 'no-store',
            signal: AbortSignal.timeout(1500)
          }
        );
        if (res.ok) {
          const rows = (await res.json()) as Array<{
            wechat_qr_url: string | null;
            alipay_qr_url: string | null;
            wechat_account_name: string | null;
            alipay_account_name: string | null;
            updated_at: string;
          }>;
          const row = rows[0];
          if (row) {
            return NextResponse.json(
              {
                config: {
                  wechatQrUrl: row.wechat_qr_url,
                  alipayQrUrl: row.alipay_qr_url,
                  wechatAccountName: row.wechat_account_name,
                  alipayAccountName: row.alipay_account_name,
                  updatedAt: row.updated_at
                }
              },
              { status: 200, headers: { 'Cache-Control': 'no-store' } }
            );
          }
        }
      } catch {
        // Fallback to local config below
      }
    }
  }

  return NextResponse.json(
    { config: localConfig },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
