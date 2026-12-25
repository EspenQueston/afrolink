import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { mobileApiRequest, mobileUploadKybDocument } from '../../src/services/api';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, useAppTheme } from '../../src/theme';

type KybDocType = 'business_license' | 'representative_id' | 'storefront_photo';

interface UploadedDoc {
  documentType: KybDocType;
  storageKey: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
  fileName: string;
  byteSize?: number;
  sha256?: string;
}

interface MobileKybDossier {
  claimId: string;
  caseId: string | null;
  status: 'open' | 'pending_supplement' | 'approved' | 'rejected' | 'expired';
  legalName: string;
  displayName: string;
  representativeRole: string;
  listing: { id: string; slug: string; name: string; cityCode: string; categoryKey: string } | null;
  documents: Array<{ id: string; documentType: string; mimeType: string; createdAt: string }>;
  verifierMessage: string | null;
  createdAt: string;
}

export default function MobileAccountKybScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc } = useAppTheme();
  const isEn = locale === 'en';

  const [items, setItems] = useState<MobileKybDossier[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedCaseId, setExpandedCaseId] = useState<string | null>(null);
  const [legalName, setLegalName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [note, setNote] = useState('');
  const [newDocs, setNewDocs] = useState<Partial<Record<KybDocType, UploadedDoc>>>({});
  const [uploadingSlot, setUploadingSlot] = useState<KybDocType | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await mobileApiRequest<{ items?: MobileKybDossier[] }>('/claims/mine');
      if (res.ok && Array.isArray(res.data.items)) {
        setItems(res.data.items);
        const pending = res.data.items.find((d) => d.status === 'pending_supplement' && d.caseId);
        if (pending?.caseId) {
          setExpandedCaseId(pending.caseId);
          setLegalName(pending.legalName);
          setDisplayName(pending.displayName);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const pickDoc = async (docType: KybDocType) => {
    setUploadingSlot(docType);
    setFeedback(null);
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
        setFeedback({ tone: 'err', text: up.message ?? (isEn ? 'Upload failed.' : 'Échec du téléversement.') });
        return;
      }
      setNewDocs((prev) => ({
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

  const resubmit = async (caseId: string) => {
    setSubmitting(true);
    setFeedback(null);
    try {
      const docsArray = Object.values(newDocs).filter((d): d is UploadedDoc => Boolean(d));
      const res = await mobileApiRequest<{ ok?: boolean; message?: string }>(
        `/claims/${encodeURIComponent(caseId)}/supplement`,
        {
          method: 'POST',
          body: {
            legalName: legalName.trim() || undefined,
            displayName: displayName.trim() || undefined,
            businessRegistrationNumber: regNumber.trim().length >= 6 ? regNumber.trim() : undefined,
            note: note.trim() || undefined,
            documents: docsArray.map((d) => ({
              documentType: d.documentType,
              storageKey: d.storageKey,
              mimeType: d.mimeType,
              byteSize: d.byteSize,
              sha256: d.sha256
            }))
          }
        }
      );
      if (!res.ok || !res.data.ok) {
        setFeedback({
          tone: 'err',
          text:
            res.data.message ??
            (isEn ? 'Add at least one document or update.' : 'Ajoutez un justificatif ou une précision.')
        });
        return;
      }
      setFeedback({
        tone: 'ok',
        text: isEn
          ? 'Supplement submitted ✓ Back in review.'
          : 'Complément envoyé ✓ Dossier en réexamen.'
      });
      setExpandedCaseId(null);
      setNewDocs({});
      setNote('');
      setRegNumber('');
      await load();
    } finally {
      setSubmitting(false);
    }
  };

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

        <Text style={[styles.title, { color: tc.ink }]}>
          {isEn ? 'My KYB Verifications' : 'Mes dossiers KYB'}
        </Text>

        {feedback ? (
          <View
            style={[
              styles.banner,
              { backgroundColor: feedback.tone === 'ok' ? colors.emerald : '#DC2626' }
            ]}
          >
            <Text style={styles.bannerTxt}>{feedback.text}</Text>
          </View>
        ) : null}

        {loading ? (
          <ActivityIndicator color={colors.emerald} style={{ marginTop: 24 }} />
        ) : items.length === 0 ? (
          <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
            <Text style={{ color: tc.textMuted, fontSize: 13 }}>
              {isEn ? 'No KYB dossiers submitted yet.' : 'Aucun dossier KYB soumis pour le moment.'}
            </Text>
          </View>
        ) : (
          items.map((d) => {
            const isSupplement = d.status === 'pending_supplement';
            const isExpanded = d.caseId !== null && expandedCaseId === d.caseId;
            return (
              <View
                key={d.claimId}
                style={[
                  styles.card,
                  {
                    backgroundColor: tc.white,
                    borderColor: isSupplement ? colors.gold : tc.line,
                    borderWidth: isSupplement ? 1.5 : 1
                  }
                ]}
              >
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: tc.ink }]} numberOfLines={1}>
                      {d.displayName}
                    </Text>
                    {d.listing ? (
                      <Text style={{ color: tc.textMuted, fontSize: 11.5 }} numberOfLines={1}>
                        {d.listing.name} · {d.listing.cityCode.toUpperCase()}
                      </Text>
                    ) : null}
                  </View>
                  <View
                    style={[
                      styles.pill,
                      {
                        backgroundColor:
                          d.status === 'approved'
                            ? colors.emerald
                            : isSupplement
                              ? colors.gold
                              : tc.sand
                      }
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillTxt,
                        { color: d.status === 'approved' ? '#FFFFFF' : '#0B1F17' }
                      ]}
                    >
                      {d.status === 'approved'
                        ? isEn
                          ? 'Approved'
                          : 'Approuvé'
                        : isSupplement
                          ? isEn
                            ? 'Action Required'
                            : 'Complément requis'
                          : d.status === 'rejected'
                            ? isEn
                              ? 'Rejected'
                              : 'Refusé'
                            : isEn
                              ? 'In Review'
                              : 'En examen'}
                    </Text>
                  </View>
                </View>

                {d.verifierMessage ? (
                  <View style={[styles.noteBox, { backgroundColor: '#FEF3C7' }]}>
                    <Text style={styles.noteKicker}>
                      {isEn ? 'VERIFIER MESSAGE' : 'MESSAGE DU VÉRIFICATEUR'}
                    </Text>
                    <Text style={styles.noteTxt}>{d.verifierMessage}</Text>
                  </View>
                ) : null}

                {isSupplement && d.caseId && !isExpanded ? (
                  <Pressable
                    onPress={() => {
                      setExpandedCaseId(d.caseId);
                      setLegalName(d.legalName);
                      setDisplayName(d.displayName);
                    }}
                    style={styles.primaryBtn}
                  >
                    <Text style={styles.primaryBtnTxt}>
                      {isEn ? 'Complete & Resubmit' : 'Compléter mon dossier'}
                    </Text>
                  </Pressable>
                ) : null}

                {isSupplement && isExpanded && d.caseId ? (
                  <View style={{ gap: 8, marginTop: 4 }}>
                    <TextInput
                      value={legalName}
                      onChangeText={setLegalName}
                      placeholder={isEn ? 'Legal company name' : 'Raison sociale'}
                      placeholderTextColor={tc.textMuted}
                      style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                    />
                    <TextInput
                      value={displayName}
                      onChangeText={setDisplayName}
                      placeholder={isEn ? 'Commercial name' : 'Nom commercial'}
                      placeholderTextColor={tc.textMuted}
                      style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                    />
                    <TextInput
                      value={regNumber}
                      onChangeText={setRegNumber}
                      placeholder={isEn ? 'Updated License / USCC (opt.)' : 'Nouveau N° licence (opt.)'}
                      placeholderTextColor={tc.textMuted}
                      style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                    />

                    {(
                      [
                        { key: 'business_license', label: isEn ? 'Business License' : 'Licence commerciale' },
                        { key: 'representative_id', label: isEn ? 'Representative ID' : 'Pièce d’identité' },
                        { key: 'storefront_photo', label: isEn ? 'Storefront Photo' : 'Photo devanture' }
                      ] as const
                    ).map((slot) => {
                      const up = newDocs[slot.key];
                      return (
                        <View
                          key={slot.key}
                          style={[styles.docRow, { backgroundColor: tc.sand, borderColor: tc.line }]}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 12, fontWeight: '800', color: tc.ink }}>
                              {slot.label}
                            </Text>
                            {up ? (
                              <Text style={{ fontSize: 10.5, fontWeight: '700', color: colors.emerald }}>
                                ✓ {up.fileName}
                              </Text>
                            ) : null}
                          </View>
                          <Pressable
                            onPress={() => void pickDoc(slot.key)}
                            disabled={Boolean(uploadingSlot)}
                            style={styles.uploadBtn}
                          >
                            <Text style={styles.uploadBtnTxt}>
                              {uploadingSlot === slot.key ? '…' : up ? (isEn ? 'Replace' : 'Changer') : (isEn ? 'Photo' : 'Photo')}
                            </Text>
                          </Pressable>
                        </View>
                      );
                    })}

                    <TextInput
                      value={note}
                      onChangeText={setNote}
                      multiline
                      placeholder={isEn ? 'Reply note to verifier (optional)' : 'Message pour le vérificateur (opt.)'}
                      placeholderTextColor={tc.textMuted}
                      style={[styles.input, { minHeight: 64, backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                    />

                    <Pressable
                      onPress={() => void resubmit(d.caseId!)}
                      disabled={submitting || Boolean(uploadingSlot)}
                      style={styles.primaryBtn}
                    >
                      <Text style={styles.primaryBtnTxt}>
                        {submitting
                          ? '…'
                          : isEn
                            ? 'Resubmit for Verification'
                            : 'Renvoyer pour vérification'}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { paddingHorizontal: 14, gap: 12 },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  backText: { fontSize: 13, fontWeight: '700' },
  title: { fontSize: 20, fontWeight: '900' },
  banner: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  bannerTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  card: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontSize: 14, fontWeight: '900' },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  pillTxt: { fontSize: 10.5, fontWeight: '900' },
  noteBox: { borderRadius: 12, padding: 10, gap: 3 },
  noteKicker: { fontSize: 9.5, fontWeight: '900', color: '#92400E', letterSpacing: 0.6 },
  noteTxt: { fontSize: 12, color: '#0B1F17', fontWeight: '600' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13 },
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
  uploadBtn: { backgroundColor: colors.emerald, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  uploadBtnTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  primaryBtn: { backgroundColor: colors.emerald, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  primaryBtnTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' }
});
