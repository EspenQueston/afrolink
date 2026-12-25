import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { PILOT_LISTINGS_SNAPSHOT } from '../../src/data/pilot-listings';
import { mobileApiRequest, mobileUploadKybDocument } from '../../src/services/api';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, useAppTheme } from '../../src/theme';

type KybDocType = 'business_license' | 'representative_id' | 'storefront_photo';

interface MobileUploadedDoc {
  documentType: KybDocType;
  storageKey: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
  fileName: string;
  byteSize?: number;
  sha256?: string;
}

export default function MobileClaimListingScreen() {
  const { slug, listingId: paramListingId, title: paramTitle } = useLocalSearchParams<{
    slug: string;
    listingId?: string;
    title?: string;
  }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const userEmail = useMobileUiStore((s) => s.userEmail);
  const { colors: tc } = useAppTheme();
  const isEn = locale === 'en';

  const snapshotMatch = PILOT_LISTINGS_SNAPSHOT[isEn ? 'en' : 'fr'].find((l) => l.slug === slug);
  const [resolvedListingId, setResolvedListingId] = useState<string>(
    paramListingId ?? snapshotMatch?.id ?? ''
  );
  const [resolvedTitle, setResolvedTitle] = useState<string>(
    paramTitle ?? snapshotMatch?.commonName ?? snapshotMatch?.title ?? ''
  );

  const [legalName, setLegalName] = useState('');
  const [displayName, setDisplayName] = useState(
    paramTitle ?? snapshotMatch?.commonName ?? snapshotMatch?.title ?? ''
  );
  const [representativeRole, setRepresentativeRole] = useState(
    isEn ? 'Managing Director' : 'Directeur Général'
  );
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [corporatePhone, setCorporatePhone] = useState('+86');
  const [docs, setDocs] = useState<Partial<Record<KybDocType, MobileUploadedDoc>>>({});
  const [uploadingSlot, setUploadingSlot] = useState<KybDocType | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneRef, setDoneRef] = useState<string | null>(null);

  useEffect(() => {
    if (resolvedListingId || !slug) return;
    void mobileApiRequest<{ item?: { id: string; title?: string; commonName?: string } }>(
      `/catalog/listings/${encodeURIComponent(slug)}?locale=${locale}`
    )
      .then((res) => {
        if (res.ok && res.data.item?.id) {
          setResolvedListingId(res.data.item.id);
          const name = res.data.item.commonName ?? res.data.item.title ?? '';
          if (name) {
            setResolvedTitle((prev) => prev || name);
            setDisplayName((prev) => prev || name);
          }
        }
      })
      .catch(() => {});
  }, [resolvedListingId, slug, locale]);

  const pickKybProof = async (docType: KybDocType) => {
    setUploadingSlot(docType);
    setError(null);
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85
      });
      if (picked.canceled || !picked.assets?.[0]) return;
      const asset = picked.assets[0];
      const up = await mobileUploadKybDocument({
        uri: asset.uri,
        documentType: docType,
        mimeType: asset.mimeType ?? 'image/jpeg',
        fileName: asset.fileName ?? `${docType}.jpg`
      });
      if (!up.ok || !up.storageKey || !up.mimeType) {
        setError(up.message ?? (isEn ? 'Upload failed (sign in first).' : 'Échec du téléversement (connexion requise).'));
        return;
      }
      setDocs((prev) => ({
        ...prev,
        [docType]: {
          documentType: docType,
          storageKey: up.storageKey!,
          mimeType: up.mimeType!,
          fileName: asset.fileName ?? `${docType}.jpg`,
          byteSize: up.byteSize,
          sha256: up.sha256
        }
      }));
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleSubmit = async () => {
    if (!resolvedListingId) {
      setError(isEn ? 'Missing listing ID.' : 'Identifiant de fiche manquant.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const uploadedDocs = Object.values(docs).filter((d): d is MobileUploadedDoc => Boolean(d));
      const res = await mobileApiRequest<{ id?: string; verificationCaseId?: string; message?: string }>(
        '/claims',
        {
          method: 'POST',
          idempotencyPrefix: 'mob-claim',
          body: {
            listingId: resolvedListingId,
            legalName: legalName.trim(),
            displayName: displayName.trim(),
            representativeRole: representativeRole.trim(),
            businessRegistrationNumber: registrationNumber.trim(),
            corporatePhoneE164: corporatePhone.trim(),
            documents: uploadedDocs.map((d) => ({
              documentType: d.documentType,
              storageKey: d.storageKey,
              mimeType: d.mimeType,
              byteSize: d.byteSize,
              sha256: d.sha256
            }))
          }
        }
      );
      if (res.status === 401) {
        setError(isEn ? 'Please sign in first in Account.' : 'Connexion requise dans Compte.');
        return;
      }
      if (!res.ok) {
        setError(res.data.message ?? (isEn ? 'Check all fields (license min 6 chars).' : 'Vérifiez tous les champs.'));
        return;
      }
      setDoneRef(res.data.verificationCaseId?.slice(0, 8) ?? res.data.id?.slice(0, 8) ?? 'KYB');
    } catch {
      setError(isEn ? 'Network unavailable.' : 'Connexion réseau requise.');
    } finally {
      setBusy(false);
    }
  };

  const docRows: ReadonlyArray<{ key: KybDocType; label: string; required: boolean }> = [
    {
      key: 'business_license',
      label: isEn ? 'Business License *' : 'Licence commerciale *',
      required: true
    },
    {
      key: 'representative_id',
      label: isEn ? 'Representative ID *' : 'Pièce d’identité *',
      required: true
    },
    {
      key: 'storefront_photo',
      label: isEn ? 'Storefront / Warehouse (opt.)' : 'Photo devanture (opt.)',
      required: false
    }
  ];

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 }
        ]}
      >
        <Pressable onPress={() => router.back()} style={styles.backRow}>
          <Ionicons name="chevron-back" size={20} color={tc.emerald} />
          <Text style={[styles.backText, { color: tc.emerald }]}>{isEn ? 'Back' : 'Retour'}</Text>
        </Pressable>

        <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: colors.gold }]}>
          <Text style={styles.kicker}>KYB · AFROLINK</Text>
          <Text style={[styles.heading, { color: tc.ink }]}>
            {isEn ? 'Claim this listing' : 'Revendiquer cette fiche'}
          </Text>
          {resolvedTitle ? <Text style={[styles.sub, { color: tc.emerald }]}>{resolvedTitle}</Text> : null}

          {!userEmail ? (
            <View style={{ gap: 10, paddingTop: 6 }}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: tc.ink }}>
                {isEn
                  ? 'Sign in to verify ownership'
                  : 'Connectez-vous pour revendiquer cette entreprise'}
              </Text>
              <Text style={{ fontSize: 12, lineHeight: 18, color: tc.textMuted }}>
                {isEn
                  ? 'One AfroLink account unlocks your Partner Studio automatically once approved.'
                  : 'Un seul compte AfroLink débloque automatiquement votre Espace Partenaire après validation.'}
              </Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                <Pressable
                  onPress={() => router.push('/(auth)/sign-in')}
                  style={[styles.submitBtn, { flex: 1 }]}
                >
                  <Text style={styles.submitText}>{isEn ? 'Sign in →' : 'Se connecter →'}</Text>
                </Pressable>
                <Pressable
                  onPress={() => router.push('/(auth)/sign-up')}
                  style={[
                    styles.submitBtn,
                    { flex: 1, backgroundColor: tc.sand, borderWidth: 1, borderColor: colors.emerald }
                  ]}
                >
                  <Text style={[styles.submitText, { color: colors.emerald }]}>
                    {isEn ? 'Create account' : 'Créer un compte'}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : doneRef ? (
            <View style={[styles.successBox, { backgroundColor: tc.emeraldSoft }]}>
              <Text style={[styles.successTitle, { color: tc.emerald }]}>
                {isEn ? 'KYB dossier submitted' : 'Dossier KYB soumis'} ({doneRef})
              </Text>
              <Pressable onPress={() => router.back()} style={styles.submitBtn}>
                <Text style={styles.submitText}>{isEn ? 'Done' : 'Terminer'}</Text>
              </Pressable>
            </View>
          ) : (
            <>
              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <TextInput
                value={legalName}
                onChangeText={setLegalName}
                placeholder={isEn ? 'Legal company name *' : 'Raison sociale légale *'}
                placeholderTextColor={tc.textMuted}
                style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
              />
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                placeholder={isEn ? 'Commercial name *' : 'Nom commercial *'}
                placeholderTextColor={tc.textMuted}
                style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
              />
              <TextInput
                value={representativeRole}
                onChangeText={setRepresentativeRole}
                placeholder={isEn ? 'Role / Title *' : 'Fonction du représentant *'}
                placeholderTextColor={tc.textMuted}
                style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
              />
              <TextInput
                value={registrationNumber}
                onChangeText={setRegistrationNumber}
                placeholder={isEn ? 'Business license / USCC *' : 'N° licence / USCC *'}
                placeholderTextColor={tc.textMuted}
                style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
              />
              <TextInput
                value={corporatePhone}
                onChangeText={setCorporatePhone}
                placeholder="+8613800138999"
                placeholderTextColor={tc.textMuted}
                style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
              />

              {/* Supporting Documents Upload */}
              <View style={[styles.docsBox, { backgroundColor: tc.sand, borderColor: tc.line }]}>
                <Text style={styles.docsHeader}>
                  {isEn ? 'SUPPORTING DOCUMENTS' : 'JUSTIFICATIFS OFFICIELS'}
                </Text>
                {docRows.map((row) => {
                  const uploaded = docs[row.key];
                  const isUp = uploadingSlot === row.key;
                  return (
                    <View
                      key={row.key}
                      style={[styles.docRow, { backgroundColor: tc.white, borderColor: tc.line }]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.docLabel, { color: tc.ink }]} numberOfLines={1}>
                          {row.label}
                        </Text>
                        {uploaded ? (
                          <Text style={styles.docOk} numberOfLines={1}>
                            ✓ {uploaded.fileName}
                          </Text>
                        ) : null}
                      </View>
                      <Pressable
                        onPress={() => void pickKybProof(row.key)}
                        disabled={Boolean(uploadingSlot)}
                        style={styles.uploadBtn}
                      >
                        <Text style={styles.uploadBtnTxt}>
                          {isUp
                            ? '…'
                            : uploaded
                              ? isEn
                                ? 'Replace'
                                : 'Changer'
                              : isEn
                                ? 'Upload'
                                : 'Photo'}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </View>

              <Pressable
                onPress={() => void handleSubmit()}
                disabled={busy || Boolean(uploadingSlot)}
                style={styles.submitBtn}
              >
                <Text style={styles.submitText}>
                  {busy ? '…' : isEn ? 'Submit KYB dossier' : 'Soumettre le dossier KYB'}
                </Text>
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { paddingHorizontal: 14, gap: 12 },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  backText: { fontSize: 13, fontWeight: '700' },
  card: { borderRadius: 20, borderWidth: 1, borderTopWidth: 3, padding: 16, gap: 10 },
  kicker: { fontSize: 10, fontWeight: '900', letterSpacing: 1.2, color: '#92400E' },
  heading: { fontSize: 20, fontWeight: '900' },
  sub: { fontSize: 13, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, fontSize: 13 },
  docsBox: { borderWidth: 1, borderRadius: 14, padding: 10, gap: 8 },
  docsHeader: { fontSize: 10, fontWeight: '900', letterSpacing: 0.8, color: '#064E3B' },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8
  },
  docLabel: { fontSize: 12, fontWeight: '800' },
  docOk: { fontSize: 10.5, fontWeight: '700', color: '#064E3B', marginTop: 2 },
  uploadBtn: { backgroundColor: '#064E3B', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  uploadBtnTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  submitBtn: { backgroundColor: '#064E3B', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  submitText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  errorText: { color: '#DC2626', fontSize: 12, fontWeight: '700' },
  successBox: { borderRadius: 12, padding: 14, gap: 10 },
  successTitle: { fontSize: 14, fontWeight: '800' }
});
