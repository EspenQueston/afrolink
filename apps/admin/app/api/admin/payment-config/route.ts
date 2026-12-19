import { z } from 'zod';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext
} from '@/lib/admin-api';

export const dynamic = 'force-dynamic';

const safeQrUrlSchema = z
  .string()
  .trim()
  .max(600)
  .refine(
    (v) => v === '' || v.startsWith('/uploads/') || v.startsWith('https://'),
    'QR URL must be https:// or /uploads/...'
  )
  .nullable()
  .optional();

const updateConfigSchema = z
  .object({
    wechatQrUrl: safeQrUrlSchema,
    alipayQrUrl: safeQrUrlSchema,
    wechatAccountName: z.string().trim().max(120).nullable().optional(),
    alipayAccountName: z.string().trim().max(120).nullable().optional()
  })
  .strict();

async function mirrorPaymentConfigToSupabase(config: {
  wechatQrUrl: string | null;
  alipayQrUrl: string | null;
  wechatAccountName: string | null;
  alipayAccountName: string | null;
  updatedAt: string;
}) {
  const url = process.env.SUPABASE_URL?.trim() || process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey || !url.startsWith('https://')) return;
  try {
    await fetch(`${url}/rest/v1/platform_payment_config`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify({
        id: 'default',
        wechat_qr_url: config.wechatQrUrl,
        alipay_qr_url: config.alipayQrUrl,
        wechat_account_name: config.wechatAccountName,
        alipay_account_name: config.alipayAccountName,
        updated_at: config.updatedAt
      })
    });
  } catch {
    // Non-blocking mirror
  }
}

export async function GET(request: Request) {
  const { repos, requestId } = await getAdminRequestContext(request);
  try {
    await repos.auth.requireStaffPermission('sales:manage_credits');
    const config = await repos.partnerSubscriptions.getPaymentConfig();
    return adminJsonResponse({ config }, 200, { 'X-Request-Id': requestId });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}

export async function PATCH(request: Request) {
  const { repos, requestId } = await getAdminRequestContext(request);
  try {
    const raw = await request.json();
    const parsed = updateConfigSchema.parse(raw);
    const config = await repos.partnerSubscriptions.adminUpdatePaymentConfig({
      wechatQrUrl: parsed.wechatQrUrl === '' ? null : parsed.wechatQrUrl,
      alipayQrUrl: parsed.alipayQrUrl === '' ? null : parsed.alipayQrUrl,
      wechatAccountName: parsed.wechatAccountName || undefined,
      alipayAccountName: parsed.alipayAccountName || undefined
    });
    void mirrorPaymentConfigToSupabase(config);
    return adminJsonResponse({ config }, 200, { 'X-Request-Id': requestId });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}
