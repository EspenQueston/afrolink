import { redactSensitiveRecord } from '@afrolink/utils';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogContext {
  requestId: string;
  pseudonymizedUserId?: string;
  environment?: string;
  version?: string;
  service: 'web' | 'admin' | 'mobile' | 'api' | 'worker';
  meta?: Record<string, unknown>;
}

/**
 * Pseudonymise un identifiant utilisateur de manière déterministe sans exposer l'UUID brut aux outils tiers.
 */
export async function pseudonymizeUserId(userId: string, namespace = 'afrolink-v1'): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${namespace}:${userId}`);
  const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', data);
  const hashHex = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `usr_${hashHex.slice(0, 20)}`;
}

export function createStructuredLogger(defaults: Omit<LogContext, 'requestId' | 'meta'>) {
  function emit(
    level: LogLevel,
    event: string,
    context: Pick<LogContext, 'requestId' | 'pseudonymizedUserId' | 'meta'>
  ) {
    const entry = {
      timestamp: new Date().toISOString(),
      level,
      event,
      service: defaults.service,
      environment: defaults.environment ?? 'local',
      version: defaults.version ?? '0.1.0',
      request_id: context.requestId,
      user_id_pseudo: context.pseudonymizedUserId ?? null,
      meta: context.meta ? redactSensitiveRecord(context.meta) : undefined
    };

    const serialized = JSON.stringify(entry);
    if (level === 'error') {
      console.error(serialized);
    } else if (level === 'warn') {
      console.warn(serialized);
    } else {
      console.info(serialized);
    }
    return entry;
  }

  return {
    debug: (event: string, ctx: Pick<LogContext, 'requestId' | 'pseudonymizedUserId' | 'meta'>) =>
      emit('debug', event, ctx),
    info: (event: string, ctx: Pick<LogContext, 'requestId' | 'pseudonymizedUserId' | 'meta'>) =>
      emit('info', event, ctx),
    warn: (event: string, ctx: Pick<LogContext, 'requestId' | 'pseudonymizedUserId' | 'meta'>) =>
      emit('warn', event, ctx),
    error: (event: string, ctx: Pick<LogContext, 'requestId' | 'pseudonymizedUserId' | 'meta'>) =>
      emit('error', event, ctx)
  };
}

export type FunnelAnalyticsEventName =
  | 'app_visited'
  | 'search_performed'
  | 'listing_viewed'
  | 'favorite_saved'
  | 'trip_created'
  | 'contact_action_clicked'
  | 'request_started'
  | 'request_consented_submitted'
  | 'partner_assigned'
  | 'partner_contact_confirmed'
  | 'request_outcome_declared';

const FORBIDDEN_ANALYTICS_KEYS = new Set([
  'comment',
  'message',
  'phone',
  'email',
  'whatsapp',
  'wechat',
  'documentUrl',
  'registrationNo'
]);

/**
 * Construit un événement produit conforme à la politique PIPL/minimisation :
 * interdit les commentaires libres, numéros complets et pièces justificatives.
 */
export function buildSafeAnalyticsEvent(params: {
  name: FunnelAnalyticsEventName;
  pseudonymizedActorId: string;
  properties: Record<string, string | number | boolean | null>;
}) {
  const safeProps: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(params.properties)) {
    if (!FORBIDDEN_ANALYTICS_KEYS.has(key)) {
      safeProps[key] = value;
    }
  }
  return {
    event: params.name,
    distinct_id: params.pseudonymizedActorId,
    occurred_at: new Date().toISOString(),
    properties: redactSensitiveRecord(safeProps)
  };
}
