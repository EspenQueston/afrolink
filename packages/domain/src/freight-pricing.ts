import type {
  FreightCurrency,
  FreightMode,
  FreightProfile,
  FreightTariffItem
} from '@afrolink/schemas';
import { resolveCorridorCities, resolveCorridorCurrency } from './b2b-matching';

/**
 * Unified Freight Currency & Destination-Aware Tariff Engine.
 * Single source of truth shared across Web/PWA, Mobile App, Partner Portal, and Admin.
 * Guarantees: 1 country = 1 currency everywhere (Tariff Grid, Quick Product Estimate, Estimator).
 */

const USD_EXCHANGE_RATE: Record<FreightCurrency, number> = {
  USD: 1,
  XAF: 600,
  XOF: 600,
  EUR: 0.92,
  CNY: 7.2
};

export function getFreightCurrencyLabel(currency: FreightCurrency): string {
  if (currency === 'XAF' || currency === 'XOF') return 'FCFA';
  return currency;
}

export function formatFreightMoney(amount: number, currency: FreightCurrency | string): string {
  if (currency === 'XAF' || currency === 'XOF') {
    return `${Math.round(amount).toLocaleString('fr-FR')} FCFA`;
  }
  if (currency === 'CNY') return `¥${Math.round(amount).toLocaleString('fr-FR')}`;
  if (currency === 'EUR') return `€${Number(amount.toFixed(2)).toLocaleString('fr-FR')}`;
  return `$${Number(amount.toFixed(2)).toLocaleString('fr-FR')}`;
}

export function formatFreightUnit(unit: string, isEn: boolean): string {
  if (unit === 'cbm') return 'CBM';
  if (unit === 'piece') return isEn ? 'unit' : 'pièce';
  if (unit === 'carton') return 'carton';
  return 'kg';
}

export function convertFreightAmount(
  amount: number,
  from: FreightCurrency,
  to: FreightCurrency
): number {
  if (from === to) return amount;
  const usd = amount / USD_EXCHANGE_RATE[from];
  const converted = usd * USD_EXCHANGE_RATE[to];
  if (to === 'XAF' || to === 'XOF') {
    return Math.max(500, Math.round(converted / 500) * 500);
  }
  return Math.round(converted * 2) / 2;
}

function norm(val: string | undefined | null): string {
  return (val ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export interface ResolvedTariffRow extends FreightTariffItem {
  displayPrice: number;
  displayCurrency: FreightCurrency;
  cityMatched: boolean;
}

/**
 * Filters and normalizes a forwarder's tariff grid for a specific (countryCode, city, mode),
 * guaranteeing that EVERY returned price is expressed in the active country's single currency.
 */
export function resolveTariffsForSelection(
  profile: FreightProfile,
  selection: {
    countryCode?: string;
    city?: string;
    mode?: 'all' | FreightMode;
  }
): {
  currency: FreightCurrency;
  currencyLabel: string;
  items: ResolvedTariffRow[];
} {
  const corridor =
    profile.corridors.find(
      (c) => norm(c.countryCode) === norm(selection.countryCode)
    ) ?? profile.corridors[0];

  const targetCurrency: FreightCurrency = corridor
    ? resolveCorridorCurrency(corridor, profile.currency)
    : (profile.currency ?? 'USD');

  const countryCodeNorm = norm(corridor?.countryCode ?? selection.countryCode);
  const countryFrNorm = norm(corridor?.countryNameFr);
  const countryEnNorm = norm(corridor?.countryNameEn);
  const cityNorm = norm(selection.city);
  const allCitiesInCorridor = corridor
    ? resolveCorridorCities(corridor).map((c) => norm(c.city))
    : [];

  const rawItems = profile.tariffGrid ?? [];

  // Step 1: Country filter
  const countryFiltered = rawItems.filter((item) => {
    if (selection.mode && selection.mode !== 'all' && item.mode !== selection.mode) {
      return false;
    }
    if (item.countryCode) {
      return norm(item.countryCode) === countryCodeNorm;
    }
    // Backwards-compatible matching via destinationNote when countryCode isn't set
    const note = norm(item.destinationNote);
    if (!note) return true;
    if (countryFrNorm && note.includes(countryFrNorm)) return true;
    if (countryEnNorm && note.includes(countryEnNorm)) return true;
    if (allCitiesInCorridor.some((c) => c && note.includes(c))) return true;
    // If another corridor explicitly matches this note, exclude it from current country
    const matchesOtherCorridor = profile.corridors.some((other) => {
      if (norm(other.countryCode) === countryCodeNorm) return false;
      const otherCities = resolveCorridorCities(other).map((c) => norm(c.city));
      return (
        (norm(other.countryNameFr) && note.includes(norm(other.countryNameFr))) ||
        otherCities.some((c) => c && note.includes(c))
      );
    });
    return !matchesOtherCorridor;
  });

  // Step 2: City filter (when a city is selected, exclude tariffs explicitly tied to a DIFFERENT city)
  const cityFiltered = countryFiltered.filter((item) => {
    if (!cityNorm) return true;
    if (item.city) {
      return norm(item.city) === cityNorm;
    }
    const note = norm(item.destinationNote);
    if (!note) return true;
    if (note.includes(cityNorm)) return true;
    // Keep general country-wide items (e.g. "Brazzaville / Pointe-Noire" or "Congo"),
    // exclude items explicitly scoped ONLY to another city in the same country.
    const matchesOtherCityInSameCountry = allCitiesInCorridor.some(
      (otherCity) => otherCity !== cityNorm && otherCity.length >= 3 && note.includes(otherCity)
    );
    return !matchesOtherCityInSameCountry;
  });

  // Step 3: Normalize every row strictly into targetCurrency (1 country = 1 currency)
  const items: ResolvedTariffRow[] = cityFiltered.map((item) => ({
    ...item,
    displayPrice: convertFreightAmount(item.price, item.currency, targetCurrency),
    displayCurrency: targetCurrency,
    cityMatched: Boolean(
      cityNorm && (norm(item.city) === cityNorm || norm(item.destinationNote).includes(cityNorm))
    )
  }));

  return {
    currency: targetCurrency,
    currencyLabel: getFreightCurrencyLabel(targetCurrency),
    items
  };
}
