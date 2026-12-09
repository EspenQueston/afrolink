import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { mobileApiRequest } from '../services/api';
import { colors, useAppTheme } from '../theme';

type VisitType = 'private_office' | 'meeting_room' | 'coworking_desk' | 'advisory_consultation';

interface ContactItem {
  channel: string;
  displayValue: string;
}

function defaultTomorrowIso(): string {
  return new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
}

export function MobileOfficeCta({
  locale,
  categoryKey,
  listingSlug,
  listingName,
  contacts
}: {
  locale: 'fr' | 'en' | 'zh-CN';
  categoryKey: 'offices' | 'business_services';
  listingSlug: string;
  listingName: string;
  contacts: ContactItem[];
}) {
  const isEn = locale === 'en';
  const isOffice = categoryKey === 'offices';
  const { colors: tc } = useAppTheme();

  const [open, setOpen] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [visitType, setVisitType] = useState<VisitType>(
    isOffice ? 'private_office' : 'advisory_consultation'
  );
  const [visitDate, setVisitDate] = useState(defaultTomorrowIso());
  const [teamSize, setTeamSize] = useState('2');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedRef, setConfirmedRef] = useState<string | null>(null);

  const officeOptions: Array<{ value: VisitType; labelFr: string; labelEn: string }> = [
    { value: 'private_office', labelFr: 'Bureau privé', labelEn: 'Private office' },
    { value: 'meeting_room', labelFr: 'Salle réunion', labelEn: 'Meeting room' },
    { value: 'coworking_desk', labelFr: 'Coworking', labelEn: 'Coworking' }
  ];

  const handleSubmit = async () => {
    setErrorMsg(null);
    if (guestName.trim().length < 2 || guestPhone.trim().length < 6) {
      setErrorMsg(
        isEn
          ? 'Enter your name and WhatsApp / phone number.'
          : 'Renseignez votre nom et numéro WhatsApp / tél.'
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await mobileApiRequest<{ reference?: string; message?: string }>('/bookings', {
        method: 'POST',
        idempotencyPrefix: 'mob-office',
        body: {
          bookingType: 'office',
          listingSlug,
          guestName: guestName.trim(),
          guestPhone: guestPhone.trim(),
          visitType,
          visitDate: /^\d{4}-\d{2}-\d{2}$/.test(visitDate.trim())
            ? visitDate.trim()
            : defaultTomorrowIso(),
          teamSize: Math.max(1, Math.min(50, Number(teamSize) || 1)),
          notes: notes.trim() || undefined
        }
      });
      if (!res.ok) {
        setErrorMsg(
          res.data.message ??
            (isEn ? 'Could not send request.' : 'Impossible d’envoyer la demande.')
        );
        return;
      }
      setConfirmedRef(res.data.reference ?? 'BK-OK');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Could not send request.'
            : 'Impossible d’envoyer la demande.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const closeModal = () => {
    setOpen(false);
    setConfirmedRef(null);
    setErrorMsg(null);
  };

  return (
    <>
      <View
        style={[
          styles.ctaCard,
          { backgroundColor: tc.emeraldSoft, borderColor: tc.emerald }
        ]}
      >
        <Pressable
          onPress={() => setOpen(true)}
          style={styles.ctaBtn}
          accessibilityRole="button"
        >
          <Ionicons name="briefcase-outline" size={16} color={colors.gold} />
          <Text style={styles.ctaBtnText}>
            {isOffice
              ? isEn
                ? 'Request a visit / room'
                : 'Demander une visite / salle'
              : isEn
                ? 'Request a consultation'
                : 'Demander une consultation'}
          </Text>
        </Pressable>
        {!isOffice ? (
          <Text style={[styles.boundaryText, { color: tc.textSecondary }]}>
            {isEn
              ? 'Independent firm — AfroLink does not provide legal or banking services.'
              : 'Cabinet indépendant — AfroLink n’est ni cabinet juridique ni banque.'}
          </Text>
        ) : null}
      </View>

      <Modal visible={open} transparent animationType="slide" onRequestClose={closeModal}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: tc.white, borderColor: tc.line }]}>
            <View style={styles.header}>
              <View style={{ flex: 1 }}>
                <Text style={styles.kicker}>
                  {isOffice
                    ? isEn
                      ? 'WORKSPACE VISIT'
                      : 'VISITE / SALLE'
                    : isEn
                      ? 'ADVISORY CONSULTATION'
                      : 'CONSULTATION CABINET'}
                </Text>
                <Text style={styles.title} numberOfLines={1}>
                  {listingName}
                </Text>
              </View>
              <Pressable onPress={closeModal} style={styles.closeBtn} hitSlop={10}>
                <Ionicons name="close" size={18} color="#FFFFFF" />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
              {confirmedRef ? (
                <View style={{ gap: 12 }}>
                  <View
                    style={[
                      styles.successBox,
                      { backgroundColor: tc.emeraldSoft, borderColor: tc.emerald }
                    ]}
                  >
                    <Text style={[styles.successKicker, { color: tc.emerald }]}>
                      {isEn ? 'Request received' : 'Félicitations · Demande reçue'}
                    </Text>
                    <Text style={[styles.successRef, { color: tc.ink }]}>{confirmedRef}</Text>
                    <Text style={[styles.successSub, { color: tc.textSecondary }]}>
                      {isEn
                        ? 'The provider may contact you to confirm, or contact them directly:'
                        : 'L’entité pourra vous contacter pour confirmer, ou joignez-la directement :'}
                    </Text>
                  </View>

                  {contacts.length > 0 ? (
                    <View
                      style={[
                        styles.contactList,
                        { backgroundColor: tc.sand, borderColor: tc.line }
                      ]}
                    >
                      {contacts.map((c) => (
                        <Pressable
                          key={`${c.channel}-${c.displayValue}`}
                          onPress={() =>
                            void Share.share({
                              message: `${listingName} (${c.channel}): ${c.displayValue}`
                            })
                          }
                          style={[styles.contactRow, { backgroundColor: tc.white }]}
                        >
                          <Text style={[styles.contactChannel, { color: tc.emerald }]}>
                            {c.channel.toUpperCase()}
                          </Text>
                          <Text style={[styles.contactVal, { color: tc.ink }]} numberOfLines={1}>
                            {c.displayValue}
                          </Text>
                          <Ionicons name="share-outline" size={15} color={colors.gold} />
                        </Pressable>
                      ))}
                    </View>
                  ) : null}

                  <Pressable onPress={closeModal} style={styles.submitBtn}>
                    <Text style={styles.submitBtnText}>{isEn ? 'Done' : 'Terminer'}</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={{ gap: 11 }}>
                  {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

                  {isOffice ? (
                    <View style={{ gap: 6 }}>
                      <Text style={[styles.label, { color: tc.textSecondary }]}>
                        {isEn ? 'Space needed' : 'Type d’espace'}
                      </Text>
                      <View style={styles.pillRow}>
                        {officeOptions.map((opt) => {
                          const active = visitType === opt.value;
                          return (
                            <Pressable
                              key={opt.value}
                              onPress={() => setVisitType(opt.value)}
                              style={[
                                styles.pill,
                                {
                                  backgroundColor: active ? colors.emerald : tc.sand,
                                  borderColor: active ? colors.emerald : tc.line
                                }
                              ]}
                            >
                              <Text
                                style={[
                                  styles.pillText,
                                  { color: active ? '#FFFFFF' : tc.ink }
                                ]}
                              >
                                {isEn ? opt.labelEn : opt.labelFr}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  ) : null}

                  <View style={{ gap: 5 }}>
                    <Text style={[styles.label, { color: tc.textSecondary }]}>
                      {isEn ? 'Full name *' : 'Nom complet *'}
                    </Text>
                    <TextInput
                      value={guestName}
                      onChangeText={setGuestName}
                      placeholder="Ex: Moussa Diallo"
                      placeholderTextColor={tc.textMuted}
                      style={[
                        styles.input,
                        { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }
                      ]}
                    />
                  </View>

                  <View style={{ gap: 5 }}>
                    <Text style={[styles.label, { color: tc.textSecondary }]}>
                      WhatsApp / Tél *
                    </Text>
                    <TextInput
                      value={guestPhone}
                      onChangeText={setGuestPhone}
                      placeholder="+225 / +221 / +86…"
                      placeholderTextColor={tc.textMuted}
                      keyboardType="phone-pad"
                      style={[
                        styles.input,
                        { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }
                      ]}
                    />
                  </View>

                  <View style={styles.twoCol}>
                    <View style={{ flex: 1, gap: 5 }}>
                      <Text style={[styles.label, { color: tc.textSecondary }]}>
                        {isEn ? 'Date (YYYY-MM-DD)' : 'Date (AAAA-MM-JJ)'}
                      </Text>
                      <TextInput
                        value={visitDate}
                        onChangeText={setVisitDate}
                        placeholder="2026-12-10"
                        placeholderTextColor={tc.textMuted}
                        style={[
                          styles.input,
                          { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }
                        ]}
                      />
                    </View>
                    <View style={{ width: 96, gap: 5 }}>
                      <Text style={[styles.label, { color: tc.textSecondary }]}>
                        {isEn ? 'People' : 'Pers.'}
                      </Text>
                      <TextInput
                        value={teamSize}
                        onChangeText={setTeamSize}
                        keyboardType="number-pad"
                        style={[
                          styles.input,
                          { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }
                        ]}
                      />
                    </View>
                  </View>

                  <View style={{ gap: 5 }}>
                    <Text style={[styles.label, { color: tc.textSecondary }]}>
                      {isEn ? 'Notes (optional)' : 'Précisions (optionnel)'}
                    </Text>
                    <TextInput
                      value={notes}
                      onChangeText={setNotes}
                      multiline
                      numberOfLines={2}
                      placeholder={
                        isOffice
                          ? isEn
                            ? 'Duration or preferred time…'
                            : 'Durée ou créneau souhaité…'
                          : isEn
                            ? 'WFOE, HK company, contract…'
                            : 'Création WFOE / HK, contrat…'
                      }
                      placeholderTextColor={tc.textMuted}
                      style={[
                        styles.input,
                        {
                          minHeight: 56,
                          textAlignVertical: 'top',
                          backgroundColor: tc.sand,
                          borderColor: tc.line,
                          color: tc.ink
                        }
                      ]}
                    />
                  </View>

                  <Pressable
                    onPress={() => void handleSubmit()}
                    disabled={submitting}
                    style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
                  >
                    <Text style={styles.submitBtnText}>
                      {submitting
                        ? isEn
                          ? 'Sending…'
                          : 'Envoi…'
                        : isOffice
                          ? isEn
                            ? 'Send visit request'
                            : 'Envoyer la demande de visite'
                          : isEn
                            ? 'Send consultation request'
                            : 'Envoyer la demande'}
                    </Text>
                  </Pressable>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  ctaCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 8
  },
  ctaBtn: {
    backgroundColor: colors.emerald,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8
  },
  ctaBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800'
  },
  boundaryText: {
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 15
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11,31,23,0.78)',
    justifyContent: 'flex-end'
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    maxHeight: '88%',
    overflow: 'hidden'
  },
  header: {
    backgroundColor: colors.emerald,
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  kicker: {
    color: colors.gold,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1
  },
  title: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    marginTop: 2
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  body: {
    padding: 16,
    paddingBottom: 28
  },
  label: {
    fontSize: 11,
    fontWeight: '700'
  },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10
  },
  pillRow: {
    flexDirection: 'row',
    gap: 6
  },
  pill: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 8,
    alignItems: 'center'
  },
  pillText: {
    fontSize: 11,
    fontWeight: '800'
  },
  submitBtn: {
    backgroundColor: colors.emerald,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800'
  },
  errorText: {
    color: '#B91C1C',
    backgroundColor: '#FEE2E2',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
    fontWeight: '700'
  },
  successBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    alignItems: 'center',
    gap: 4
  },
  successKicker: {
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase'
  },
  successRef: {
    fontSize: 18,
    fontWeight: '900'
  },
  successSub: {
    fontSize: 12,
    textAlign: 'center'
  },
  contactList: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 8,
    gap: 6
  },
  contactRow: {
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  contactChannel: {
    fontSize: 10,
    fontWeight: '900'
  },
  contactVal: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700'
  }
});
