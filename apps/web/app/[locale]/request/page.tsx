import React from 'react';
import { resolvePublicLocale } from '@afrolink/i18n';
import { RequestWizard } from '@/components/request-wizard';

function pickSafeQuery(raw: string | string[] | undefined, maxLen = 120): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw.replace(/[\r\n\t<>]/g, ' ').trim().slice(0, maxLen);
  return cleaned || undefined;
}

export default async function QualifiedRequestPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale: rawLocale } = await params;
  const rawQuery = await searchParams;
  const locale = resolvePublicLocale(rawLocale);
  const checkInRaw = pickSafeQuery(rawQuery.checkIn, 16);
  const checkOutRaw = pickSafeQuery(rawQuery.checkOut, 16);
  const isoDateRe = /^\d{4}-\d{2}-\d{2}$/;
  return (
    <RequestWizard
      locale={locale}
      initialCity={pickSafeQuery(rawQuery.city, 32)}
      initialType={pickSafeQuery(rawQuery.type, 32)}
      initialPlace={pickSafeQuery(rawQuery.place, 120)}
      initialUnit={pickSafeQuery(rawQuery.unit, 120)}
      initialCheckIn={checkInRaw && isoDateRe.test(checkInRaw) ? checkInRaw : undefined}
      initialCheckOut={checkOutRaw && isoDateRe.test(checkOutRaw) ? checkOutRaw : undefined}
      initialGuests={pickSafeQuery(rawQuery.guests, 4)}
      initialMode={rawQuery.mode === 'monthly' ? 'monthly' : rawQuery.mode === 'nightly' ? 'nightly' : undefined}
      initialSubject={pickSafeQuery(rawQuery.subject, 80)}
    />
  );
}
