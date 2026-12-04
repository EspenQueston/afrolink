import { NextResponse } from 'next/server';
import { resolveAuthMode } from '@afrolink/auth';
import { getSupabaseConnectionSummary, resolveExecutionMode } from '@afrolink/database';
import { DICTIONARY_VERSION } from '@afrolink/i18n';
import { getProviderReadinessSummary } from '@/lib/providers';

/**
 * GET /api/v1/health
 * Production readiness & uptime probe (zero secrets or PII exposed).
 */
export async function GET() {
  const supabase = getSupabaseConnectionSummary();
  const providers = getProviderReadinessSummary();

  return NextResponse.json(
    {
      status: 'ok',
      service: 'afrolink-web',
      scope: 'guangdong-province-6-cities',
      dictionaryVersion: DICTIONARY_VERSION,
      dbMode: resolveExecutionMode(),
      authMode: resolveAuthMode(),
      supabaseProjectRef: supabase.projectRef,
      providers,
      timestamp: new Date().toISOString()
    },
    {
      status: 200,
      headers: { 'Cache-Control': 'no-store' }
    }
  );
}
