import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  estimateFreightQuote,
  formatFreightMoney,
  formatFreightUnit,
  getFreightCurrencyLabel,
  resolveCorridorCities,
  resolveCorridorCurrency,
  resolveTariffsForSelection
} from '@afrolink/domain';
import type { FreightMode, FreightProfile } from '@afrolink/schemas';
import { useAppTheme } from '../theme';

const MODE_LABELS: Record<FreightMode, { fr: string; en: string }> = {
  sea_lcl: { fr: 'Bateau LCL', en: 'Sea LCL' },
  air_cargo: { fr: 'Avion', en: 'Air Cargo' },
  express: { fr: 'Express', en: 'Express' }
};

export interface MobileFreightSectionProps {
  locale: 'fr' | 'en' | 'zh-CN';
  profile: FreightProfile;
  onRequestQuote: (params: {
    destination: string;
    mode: FreightMode;
    volumeOrWeight: string;
    estimatedUsd?: number;
  }) => void;
}

export function MobileFreightSection({
  locale,
  profile,
  onRequestQuote
}: MobileFreightSectionProps) {
  const { isDark } = useAppTheme();
  const isEn = locale === 'en';

  const [selectedCountry, setSelectedCountry] = useState(
    profile.corridors[0]?.countryCode ?? 'SN'
  );
  const [selectedCity, setSelectedCity] = useState<string>('');
  const [selectedMode, setSelectedMode] = useState<FreightMode>(profile.modes[0] ?? 'sea_lcl');
  const [volumeCbm, setVolumeCbm] = useState('1.5');
  const [weightKg, setWeightKg] = useState('50');
  const [tariffModeFilter, setTariffModeFilter] = useState<FreightMode>(
    profile.modes[0] ?? 'air_cargo'
  );
  const [selectedTariffId, setSelectedTariffId] = useState(profile.tariffGrid?.[0]?.id ?? '');
  const [tariffQty, setTariffQty] = useState('2');
  const [activeDropdown, setActiveDropdown] = useState<'country' | 'city' | 'mode' | null>(null);

  const activeCorridor = useMemo(
    () => profile.corridors.find((c) => c.countryCode === selectedCountry) ?? profile.corridors[0],
    [profile.corridors, selectedCountry]
  );

  const activeCurrency = useMemo(
    () =>
      activeCorridor
        ? resolveCorridorCurrency(activeCorridor, profile.currency)
        : (profile.currency ?? 'USD'),
    [activeCorridor, profile.currency]
  );

  const corridorCities = useMemo(
    () => (activeCorridor ? resolveCorridorCities(activeCorridor) : []),
    [activeCorridor]
  );

  const activeCity = useMemo(() => {
    if (corridorCities.length === 0) return null;
    return corridorCities.find((c) => c.city === selectedCity) ?? corridorCities[0]!;
  }, [corridorCities, selectedCity]);

  const tariffResult = useMemo(
    () =>
      resolveTariffsForSelection(profile, {
        countryCode: activeCorridor?.countryCode ?? selectedCountry,
        city: activeCity?.city,
        mode: tariffModeFilter
      }),
    [profile, activeCorridor, selectedCountry, activeCity, tariffModeFilter]
  );

  const filteredTariffs = tariffResult.items;
  const activeTariff = useMemo(
    () => filteredTariffs.find((t) => t.id === selectedTariffId) ?? filteredTariffs[0] ?? null,
    [filteredTariffs, selectedTariffId]
  );

  const isAir = selectedMode === 'air_cargo' || selectedMode === 'express';

  const estimate = useMemo(() => {
    if (!activeCorridor) return null;
    return estimateFreightQuote({
      corridor: activeCorridor,
      mode: selectedMode,
      city: activeCity?.city,
      currency: activeCurrency,
      volumeCbm: Number(volumeCbm) || 1,
      weightKg: Number(weightKg) || 10,
      minVolumeCbm: profile.minVolumeCbm,
      minWeightKg: profile.minWeightKg,
      docFeeUsd: profile.docFeeUsd
    });
  }, [activeCorridor, activeCity, activeCurrency, selectedMode, volumeCbm, weightKg, profile]);

  const cardBg = isDark ? '#0D1E17' : '#FFFFFF';
  const subtleBg = isDark ? '#132A20' : '#F3F5EE';
  const borderCol = isDark ? '#1E3B2E' : '#DCE5DD';
  const textCol = isDark ? '#F3F6F1' : '#0B1F17';
  const mutedCol = isDark ? '#8FA49A' : '#5F6E66';

  const selectCountry = (code: string) => {
    setSelectedCountry(code);
    const nextCorridor = profile.corridors.find((c) => c.countryCode === code);
    setSelectedCity(nextCorridor ? (resolveCorridorCities(nextCorridor)[0]?.city ?? '') : '');
  };

  const handleOpenQuote = () => {
    const dest = activeCorridor
      ? `${isEn ? activeCorridor.countryNameEn : activeCorridor.countryNameFr} — ${activeCity?.city ?? activeCorridor.portOrHub}`
      : 'Afrique';
    onRequestQuote({
      destination: dest,
      mode: selectedMode,
      volumeOrWeight: isAir ? `${weightKg} kg` : `${volumeCbm} CBM`,
      estimatedUsd: estimate?.estimatedTotalUsd
    });
  };

  const hasTariffs = (profile.tariffGrid?.length ?? 0) > 0;

  return (
    <View style={styles.wrap}>
      {/* 1. Identity & Warehouse Strip (PWA 1:1 parity, warehouse clamped to max 2 lines) */}
      <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
        <View style={styles.chipRow}>
          {profile.modes.map((m) => (
            <View key={m} style={[styles.badge, { backgroundColor: subtleBg }]}>
              <Text style={styles.badgeTxt}>{isEn ? MODE_LABELS[m].en : MODE_LABELS[m].fr}</Text>
            </View>
          ))}
          {profile.ddpAvailable && (
            <View style={[styles.badge, { backgroundColor: 'rgba(245,158,11,0.16)' }]}>
              <Text style={[styles.badgeTxt, { color: isDark ? '#FBBF24' : '#B45309' }]}>
                DDP {isEn ? 'Included' : 'Inclus'}
              </Text>
            </View>
          )}
          <View style={[styles.badge, { backgroundColor: subtleBg }]}>
            <Text style={[styles.badgeTxt, { color: textCol }]}>
              {profile.freeStorageDays}j {isEn ? 'storage' : 'stockage'}
            </Text>
          </View>
        </View>

        <View style={styles.twoColGrid}>
          <View style={[styles.metaTile, { backgroundColor: subtleBg }]}>
            <Text style={[styles.metaLabel, { color: mutedCol }]}>
              {isEn ? 'WAREHOUSE' : 'ENTREPÔT'}
            </Text>
            <Text
              style={[styles.metaValue, { color: textCol }]}
              numberOfLines={2}
              ellipsizeMode="tail"
            >
              {profile.warehouseCity}
            </Text>
          </View>
          <View style={[styles.metaTile, { backgroundColor: subtleBg }]}>
            <Text style={[styles.metaLabel, { color: mutedCol }]}>
              {isEn ? 'MIN. SHIPMENT' : 'MINIMUM ENVOI'}
            </Text>
            <Text style={[styles.metaValue, { color: textCol }]} numberOfLines={2}>
              {profile.minVolumeCbm} CBM · {profile.minWeightKg} kg
            </Text>
          </View>
        </View>
      </View>

      {/* 2. Unified Country → City → Mode Tariff Grid + Quick Product Estimate (Single Currency) */}
      {hasTariffs && (
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <View style={styles.rowBetween}>
            <Text style={[styles.sectionTitle, { color: textCol }]}>
              {isEn ? 'Tariff Grid' : 'Grille Tarifaire'}
            </Text>
            <View style={[styles.badge, { backgroundColor: 'rgba(6,78,59,0.14)' }]}>
              <Text style={styles.badgeTxt}>{tariffResult.currencyLabel}</Text>
            </View>
          </View>

          {/* Universal 3 Horizontal Dropdown Buttons on 1 Single Line (Country · City · Shipping Mode) */}
          <View style={styles.dropdownRow}>
            <View style={styles.dropdownCol}>
              <Text style={[styles.dropdownLabel, { color: mutedCol }]} numberOfLines={1}>
                {isEn ? 'COUNTRY' : 'PAYS'}
              </Text>
              <Pressable
                disabled={profile.corridors.length <= 1}
                onPress={() => setActiveDropdown('country')}
                style={[
                  styles.dropdownBtn,
                  {
                    backgroundColor: subtleBg,
                    borderColor: activeDropdown === 'country' ? '#064E3B' : borderCol,
                    opacity: profile.corridors.length <= 1 ? 0.8 : 1
                  }
                ]}
              >
                <Text style={[styles.dropdownBtnTxt, { color: textCol }]} numberOfLines={1}>
                  {activeCorridor
                    ? isEn
                      ? activeCorridor.countryNameEn
                      : activeCorridor.countryNameFr
                    : '—'}
                </Text>
                {profile.corridors.length > 1 ? (
                  <Ionicons name="chevron-down" size={13} color={mutedCol} />
                ) : null}
              </Pressable>
            </View>

            <View style={styles.dropdownCol}>
              <Text style={[styles.dropdownLabel, { color: mutedCol }]} numberOfLines={1}>
                {isEn ? 'CITY' : 'VILLE'}
              </Text>
              <Pressable
                disabled={corridorCities.length <= 1}
                onPress={() => setActiveDropdown('city')}
                style={[
                  styles.dropdownBtn,
                  {
                    backgroundColor: subtleBg,
                    borderColor: activeDropdown === 'city' ? '#064E3B' : borderCol,
                    opacity: corridorCities.length <= 1 ? 0.8 : 1
                  }
                ]}
              >
                <Text style={[styles.dropdownBtnTxt, { color: textCol }]} numberOfLines={1}>
                  {activeCity?.city ?? '—'}
                </Text>
                {corridorCities.length > 1 ? (
                  <Ionicons name="chevron-down" size={13} color={mutedCol} />
                ) : null}
              </Pressable>
            </View>

            <View style={styles.dropdownCol}>
              <Text style={[styles.dropdownLabel, { color: mutedCol }]} numberOfLines={1}>
                {isEn ? 'MODE' : 'TRANSPORT'}
              </Text>
              <Pressable
                disabled={profile.modes.length <= 1}
                onPress={() => setActiveDropdown('mode')}
                style={[
                  styles.dropdownBtn,
                  {
                    backgroundColor: subtleBg,
                    borderColor: activeDropdown === 'mode' ? '#064E3B' : borderCol,
                    opacity: profile.modes.length <= 1 ? 0.8 : 1
                  }
                ]}
              >
                <Text style={[styles.dropdownBtnTxt, { color: textCol }]} numberOfLines={1}>
                  {isEn ? MODE_LABELS[tariffModeFilter].en : MODE_LABELS[tariffModeFilter].fr}
                </Text>
                {profile.modes.length > 1 ? (
                  <Ionicons name="chevron-down" size={13} color={mutedCol} />
                ) : null}
              </Pressable>
            </View>
          </View>

          {/* Native Dropdown Picker Sheet */}
          <Modal
            visible={activeDropdown !== null}
            transparent
            animationType="fade"
            onRequestClose={() => setActiveDropdown(null)}
          >
            <Pressable style={styles.modalOverlay} onPress={() => setActiveDropdown(null)}>
              <Pressable
                onPress={(e) => e.stopPropagation()}
                style={[styles.modalSheet, { backgroundColor: cardBg, borderColor: borderCol }]}
              >
                <View style={styles.modalHeader}>
                  <Text style={[styles.modalTitle, { color: textCol }]}>
                    {activeDropdown === 'country'
                      ? isEn
                        ? 'Select country'
                        : 'Choisir le pays'
                      : activeDropdown === 'city'
                        ? isEn
                          ? 'Select city'
                          : 'Choisir la ville'
                        : isEn
                          ? 'Select shipping mode'
                          : 'Choisir le transport'}
                  </Text>
                  <Pressable onPress={() => setActiveDropdown(null)} hitSlop={8}>
                    <Ionicons name="close" size={20} color={mutedCol} />
                  </Pressable>
                </View>

                <ScrollView style={{ maxHeight: 280 }}>
                  {activeDropdown === 'country' &&
                    profile.corridors.map((c) => {
                      const active = c.countryCode === activeCorridor?.countryCode;
                      return (
                        <Pressable
                          key={`dd-c-${c.countryCode}`}
                          onPress={() => {
                            selectCountry(c.countryCode);
                            setActiveDropdown(null);
                          }}
                          style={[
                            styles.modalOption,
                            {
                              backgroundColor: active ? 'rgba(6,78,59,0.12)' : 'transparent',
                              borderBottomColor: borderCol
                            }
                          ]}
                        >
                          <Text
                            style={[
                              styles.modalOptionTxt,
                              { color: active ? '#064E3B' : textCol, fontWeight: active ? '900' : '700' }
                            ]}
                          >
                            {isEn ? c.countryNameEn : c.countryNameFr}
                          </Text>
                          {active ? <Ionicons name="checkmark-circle" size={18} color="#064E3B" /> : null}
                        </Pressable>
                      );
                    })}

                  {activeDropdown === 'city' &&
                    corridorCities.map((cityItem) => {
                      const active = activeCity?.city === cityItem.city;
                      return (
                        <Pressable
                          key={`dd-city-${cityItem.city}`}
                          onPress={() => {
                            setSelectedCity(cityItem.city);
                            setActiveDropdown(null);
                          }}
                          style={[
                            styles.modalOption,
                            {
                              backgroundColor: active ? 'rgba(6,78,59,0.12)' : 'transparent',
                              borderBottomColor: borderCol
                            }
                          ]}
                        >
                          <Text
                            style={[
                              styles.modalOptionTxt,
                              { color: active ? '#064E3B' : textCol, fontWeight: active ? '900' : '700' }
                            ]}
                          >
                            {cityItem.city}
                          </Text>
                          {active ? <Ionicons name="checkmark-circle" size={18} color="#064E3B" /> : null}
                        </Pressable>
                      );
                    })}

                  {activeDropdown === 'mode' &&
                    profile.modes.map((m) => {
                      const active = tariffModeFilter === m;
                      return (
                        <Pressable
                          key={`dd-mode-${m}`}
                          onPress={() => {
                            setTariffModeFilter(m);
                            setActiveDropdown(null);
                          }}
                          style={[
                            styles.modalOption,
                            {
                              backgroundColor: active ? 'rgba(6,78,59,0.12)' : 'transparent',
                              borderBottomColor: borderCol
                            }
                          ]}
                        >
                          <Text
                            style={[
                              styles.modalOptionTxt,
                              { color: active ? '#064E3B' : textCol, fontWeight: active ? '900' : '700' }
                            ]}
                          >
                            {isEn ? MODE_LABELS[m].en : MODE_LABELS[m].fr}
                          </Text>
                          {active ? <Ionicons name="checkmark-circle" size={18} color="#064E3B" /> : null}
                        </Pressable>
                      );
                    })}
                </ScrollView>
              </Pressable>
            </Pressable>
          </Modal>

          {/* Filtered Tariff Rows (strictly in active country currency) */}
          <View style={styles.table}>
            {filteredTariffs.map((t) => {
              const isSel = activeTariff?.id === t.id;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => setSelectedTariffId(t.id)}
                  style={[
                    styles.corridorRow,
                    {
                      backgroundColor: isSel ? 'rgba(6,78,59,0.14)' : subtleBg,
                      borderColor: isSel ? '#064E3B' : borderCol
                    }
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.corridorName, { color: textCol }]}>
                      {isEn ? t.productCategoryEn : t.productCategoryFr}
                    </Text>
                    <Text style={[styles.corridorMeta, { color: mutedCol }]}>
                      {isEn ? MODE_LABELS[t.mode].en : MODE_LABELS[t.mode].fr} · {t.transitDays}
                    </Text>
                  </View>
                  <Text style={styles.seaPrice}>
                    {formatFreightMoney(t.displayPrice, t.displayCurrency)}/
                    {formatFreightUnit(t.unit, isEn)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Quick Product Estimate Card (Country + City + Mode + Product aware) */}
          {activeTariff && (
            <View style={[styles.quickEstBox, { backgroundColor: subtleBg, borderColor: borderCol }]}>
              <View style={styles.rowBetween}>
                <Text style={styles.quickEstKicker}>
                  {isEn ? 'QUICK PRODUCT ESTIMATE' : 'SIMULATEUR PRODUIT'}
                </Text>
                <Text style={[styles.quickEstCtx, { color: mutedCol }]}>
                  {activeCity?.city ?? activeCorridor?.portOrHub} ·{' '}
                  {isEn ? MODE_LABELS[activeTariff.mode].en : MODE_LABELS[activeTariff.mode].fr}
                </Text>
              </View>
              <Text style={[styles.corridorName, { color: textCol }]}>
                {isEn ? activeTariff.productCategoryEn : activeTariff.productCategoryFr}
              </Text>
              <View style={styles.calcInputRow}>
                <Text style={[styles.calcLabel, { color: mutedCol }]}>
                  {isEn ? 'Qty' : 'Qté'} ({formatFreightUnit(activeTariff.unit, isEn)})
                </Text>
                <TextInput
                  value={tariffQty}
                  onChangeText={setTariffQty}
                  keyboardType="decimal-pad"
                  style={[
                    styles.calcInput,
                    { backgroundColor: cardBg, borderColor: borderCol, color: textCol }
                  ]}
                />
              </View>
              <View style={styles.estimateBox}>
                <View style={styles.estimateTop}>
                  <Text style={styles.estimateEyebrow}>{activeTariff.transitDays}</Text>
                  <View style={styles.transitPill}>
                    <Text style={styles.transitTxt}>{tariffResult.currencyLabel}</Text>
                  </View>
                </View>
                <Text style={styles.estimateAmount}>
                  {formatFreightMoney(
                    (Number(tariffQty) || 1) * activeTariff.displayPrice,
                    activeTariff.displayCurrency
                  )}
                </Text>
              </View>
              <Pressable
                onPress={() =>
                  onRequestQuote({
                    destination: `${isEn ? activeCorridor?.countryNameEn : activeCorridor?.countryNameFr} — ${activeCity?.city ?? activeCorridor?.portOrHub ?? ''}`,
                    mode: activeTariff.mode,
                    volumeOrWeight: `${tariffQty || '1'} ${formatFreightUnit(activeTariff.unit, isEn)} (${isEn ? activeTariff.productCategoryEn : activeTariff.productCategoryFr})`
                  })
                }
                style={styles.ctaBtn}
              >
                <Text style={styles.ctaTxt}>
                  {isEn ? 'Book this shipment' : 'Expédier ce colis'}
                </Text>
              </Pressable>
            </View>
          )}

          {(profile.paymentTermsFr || profile.roundingRulesFr) ? (
            <View style={{ gap: 4, paddingTop: 4 }}>
              {(isEn ? profile.paymentTermsEn : profile.paymentTermsFr) ? (
                <Text
                  style={{ fontSize: 11, fontWeight: '700', color: isDark ? '#FBBF24' : '#B45309' }}
                >
                  • {isEn ? profile.paymentTermsEn : profile.paymentTermsFr}
                </Text>
              ) : null}
              {(isEn ? profile.roundingRulesEn : profile.roundingRulesFr) ? (
                <Text style={{ fontSize: 11, color: mutedCol }}>
                  • {isEn ? profile.roundingRulesEn : profile.roundingRulesFr}
                </Text>
              ) : null}
            </View>
          ) : null}

          {profile.africaOffices && profile.africaOffices.length > 0 ? (
            <View style={{ gap: 6, paddingTop: 4 }}>
              {profile.africaOffices.map((off, idx) => (
                <View
                  key={`${off.city}-${idx}`}
                  style={{ borderWidth: 1, borderColor: borderCol, borderRadius: 12, padding: 10 }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '900', color: '#064E3B' }}>
                    {off.city} · {off.phone}
                  </Text>
                  <Text style={{ fontSize: 11, color: textCol, marginTop: 2 }}>{off.address}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      )}

      {/* 3. Destinations & City Rates (Single Currency per Country) */}
      <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionTitle, { color: textCol }]}>
            {isEn ? 'Destinations & Rates' : 'Destinations & Tarifs'}
          </Text>
          <View style={[styles.badge, { backgroundColor: 'rgba(6,78,59,0.14)' }]}>
            <Text style={styles.badgeTxt}>{getFreightCurrencyLabel(activeCurrency)}</Text>
          </View>
        </View>

        <View style={styles.table}>
          {corridorCities.map((cityItem) => {
            const isCitySel = activeCity?.city === cityItem.city;
            return (
              <Pressable
                key={cityItem.city}
                onPress={() => setSelectedCity(cityItem.city)}
                style={[
                  styles.corridorRow,
                  {
                    backgroundColor: isCitySel ? 'rgba(6,78,59,0.12)' : subtleBg,
                    borderColor: isCitySel ? '#064E3B' : borderCol
                  }
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.corridorName, { color: textCol }]}>{cityItem.city}</Text>
                  <Text style={[styles.corridorMeta, { color: mutedCol }]}>
                    {cityItem.airTransitDays ?? activeCorridor?.airTransitDays ?? '7–14j'}
                  </Text>
                </View>
                <View style={styles.rateCol}>
                  {cityItem.seaRatePerCbm ? (
                    <Text style={styles.seaPrice}>
                      {formatFreightMoney(cityItem.seaRatePerCbm, activeCurrency)}/CBM
                    </Text>
                  ) : null}
                  {cityItem.airRatePerKg ? (
                    <Text style={styles.airPrice}>
                      {formatFreightMoney(cityItem.airRatePerKg, activeCurrency)}/kg
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* 4. Interactive Calculator (Country + City + Mode + Single Currency) */}
      <View style={[styles.card, { backgroundColor: subtleBg, borderColor: borderCol }]}>
        <Text style={[styles.sectionTitle, { color: textCol }]}>
          {isEn ? 'Freight Estimator' : 'Estimateur Fret'}
        </Text>
        <View style={styles.chipRow}>
          {profile.modes.map((m) => (
            <Pressable
              key={m}
              onPress={() => setSelectedMode(m)}
              style={[
                styles.modePill,
                { backgroundColor: selectedMode === m ? '#064E3B' : cardBg }
              ]}
            >
              <Text
                style={[
                  styles.modePillTxt,
                  { color: selectedMode === m ? '#FFFFFF' : textCol }
                ]}
              >
                {isEn ? MODE_LABELS[m].en : MODE_LABELS[m].fr}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.calcInputRow}>
          <Text style={[styles.calcLabel, { color: mutedCol }]}>
            {isAir ? (isEn ? 'Weight (kg)' : 'Poids (kg)') : 'Volume (CBM)'}
          </Text>
          <TextInput
            value={isAir ? weightKg : volumeCbm}
            onChangeText={isAir ? setWeightKg : setVolumeCbm}
            keyboardType="decimal-pad"
            style={[styles.calcInput, { backgroundColor: cardBg, borderColor: borderCol, color: textCol }]}
          />
        </View>

        {estimate ? (
          <View style={styles.estimateBox}>
            <View style={styles.estimateTop}>
              <Text style={styles.estimateEyebrow}>
                {estimate.cityLabel.toUpperCase()} · {isEn ? 'TOTAL' : 'ESTIMATION'}
              </Text>
              <View style={styles.transitPill}>
                <Text style={styles.transitTxt}>{estimate.transitDays}</Text>
              </View>
            </View>
            <Text style={styles.estimateAmount}>
              {formatFreightMoney(estimate.estimatedTotal, estimate.currency)}
            </Text>
            <Text style={styles.estimateDetail}>
              {estimate.billableUnits} {estimate.unitLabel} ×{' '}
              {formatFreightMoney(estimate.unitRate, estimate.currency)}
              {estimate.docFee > 0 ? ` + ${formatFreightMoney(estimate.docFee, estimate.currency)}` : ''}
            </Text>
          </View>
        ) : null}

        <Pressable onPress={handleOpenQuote} style={styles.ctaBtn}>
          <Text style={styles.ctaTxt}>
            {isEn ? 'Confirm exact quote' : 'Obtenir le devis exact'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  card: { borderRadius: 16, borderWidth: 1, padding: 12, gap: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  horizontalRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  badge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  badgeTxt: { fontSize: 11, fontWeight: '800', color: '#064E3B' },
  twoColGrid: { flexDirection: 'row', gap: 8 },
  metaTile: { flex: 1, borderRadius: 12, padding: 10, gap: 2 },
  metaLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
  metaValue: { fontSize: 12, fontWeight: '900', lineHeight: 16 },
  sectionTitle: { fontSize: 14, fontWeight: '900' },
  table: { gap: 7 },
  corridorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    gap: 8
  },
  corridorName: { fontSize: 12, fontWeight: '800' },
  corridorMeta: { fontSize: 11, marginTop: 2 },
  rateCol: { alignItems: 'flex-end', gap: 2 },
  seaPrice: { fontSize: 12, fontWeight: '900', color: '#064E3B' },
  airPrice: { fontSize: 11, fontWeight: '800', color: '#B45309' },
  modePill: { borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  modePillTxt: { fontSize: 11, fontWeight: '800' },
  quickEstBox: { borderRadius: 14, borderWidth: 1, padding: 11, gap: 8 },
  quickEstKicker: { fontSize: 10, fontWeight: '900', color: '#064E3B', letterSpacing: 0.6 },
  quickEstCtx: { fontSize: 10, fontWeight: '700' },
  calcInputRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  calcLabel: { fontSize: 12, fontWeight: '800' },
  calcInput: {
    width: 110,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'right'
  },
  estimateBox: { borderRadius: 14, backgroundColor: '#064E3B', padding: 12, gap: 3 },
  estimateTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  estimateEyebrow: { fontSize: 10, fontWeight: '800', color: 'rgba(255,255,255,0.8)' },
  transitPill: { borderRadius: 999, backgroundColor: '#F59E0B', paddingHorizontal: 8, paddingVertical: 2 },
  transitTxt: { fontSize: 10, fontWeight: '900', color: '#0B1F17' },
  estimateAmount: { fontSize: 22, fontWeight: '900', color: '#FFFFFF' },
  estimateDetail: { fontSize: 11, color: 'rgba(255,255,255,0.8)' },
  ctaBtn: { borderRadius: 12, backgroundColor: '#F59E0B', paddingVertical: 11, alignItems: 'center' },
  ctaTxt: { fontSize: 13, fontWeight: '900', color: '#0B1F17' },
  dropdownRow: { flexDirection: 'row', gap: 6 },
  dropdownCol: { flex: 1, minWidth: 0, gap: 4 },
  dropdownLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 0.4 },
  dropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 8
  },
  dropdownBtnTxt: { flex: 1, fontSize: 11, fontWeight: '800' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(11, 31, 23, 0.48)',
    justifyContent: 'flex-end',
    padding: 12
  },
  modalSheet: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
    paddingBottom: 8
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14
  },
  modalTitle: { fontSize: 14, fontWeight: '900' },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth
  },
  modalOptionTxt: { fontSize: 13 }
});
