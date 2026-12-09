import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import type { TrustLevel } from '@afrolink/schemas';
import { useAppTheme } from '../theme';

const LEVEL_EXPLAIN: Record<TrustLevel, { fr: string; en: string }> = {
  performance_observed: {
    fr: 'Identité KYB, localisation et interactions réelles vérifiées par AfroLink.',
    en: 'KYB identity, location and verified interactions checked by AfroLink.'
  },
  identity_checked: {
    fr: 'Pièces d’entreprise (licence chinoise / KYB) et contacts vérifiés.',
    en: 'Business registration (KYB) and official contacts verified.'
  },
  location_checked: {
    fr: 'Adresse physique et coordonnées GPS contrôlées sur place dans le Guangdong.',
    en: 'Physical address and GPS coordinates verified on-site in Guangdong.'
  },
  claimed: {
    fr: 'Fiche revendiquée par le prestataire — vérification KYB en cours.',
    en: 'Listing claimed by provider — KYB verification in progress.'
  },
  unclaimed: {
    fr: 'Information publique répertoriée — non encore revendiquée par le prestataire.',
    en: 'Public directory entry — not yet claimed by the provider.'
  },
  expired: {
    fr: 'Vérification expirée — re-contrôle périodique programmé.',
    en: 'Verification expired — periodic re-check scheduled.'
  },
  suspended: {
    fr: 'Fiche temporairement suspendue par la modération AfroLink.',
    en: 'Listing temporarily suspended by AfroLink moderation.'
  }
};

export function MobileTrustExplainer({
  trustLevel,
  locale
}: {
  trustLevel: TrustLevel;
  locale: 'fr' | 'en' | 'zh-CN';
}) {
  const [open, setOpen] = useState(false);
  const { isDark } = useAppTheme();
  const isEn = locale === 'en';
  const info = LEVEL_EXPLAIN[trustLevel] ?? LEVEL_EXPLAIN.unclaimed;

  const cardBg = isDark ? '#0D1E17' : '#FFFFFF';
  const subtleBg = isDark ? '#132A20' : '#F3F5EE';
  const borderCol = isDark ? '#223D32' : '#DCE5DD';
  const textCol = isDark ? '#F3F6F1' : '#0B1F17';
  const mutedCol = isDark ? '#8FA49A' : '#4B5B53';

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={[styles.pill, { backgroundColor: subtleBg, borderColor: borderCol }]}
        accessibilityLabel={isEn ? 'What does this badge mean?' : 'Que signifie ce badge ?'}
      >
        <Text style={styles.pillTxt}>?</Text>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <View style={[styles.dialog, { backgroundColor: cardBg, borderColor: borderCol }]}>
            <Text style={styles.eyebrow}>
              {isEn ? 'AFROLINK TRUST SIGNAL' : 'BADGE DE CONFIANCE AFROLINK'}
            </Text>
            <Text style={[styles.mainTxt, { color: textCol }]}>
              {isEn ? info.en : info.fr}
            </Text>
            <Text style={[styles.subTxt, { color: mutedCol }]}>
              •{' '}
              {isEn
                ? 'Paid promotion never grants a verified badge.'
                : 'La promotion payante ne donne jamais un badge vérifié.'}
            </Text>
            <Text style={[styles.subTxt, { color: mutedCol }]}>
              •{' '}
              {isEn
                ? 'Verification checks identity/location — it does not guarantee transaction outcomes.'
                : 'La vérification atteste l’identité/lieu, sans garantir le résultat commercial.'}
            </Text>
            <Pressable onPress={() => setOpen(false)} style={styles.btn}>
              <Text style={styles.btnTxt}>{isEn ? 'Got it' : 'Compris'}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  pill: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  pillTxt: { fontSize: 11, fontWeight: '900', color: '#064E3B' },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  dialog: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    gap: 10
  },
  eyebrow: { fontSize: 10, fontWeight: '900', color: '#064E3B', letterSpacing: 1 },
  mainTxt: { fontSize: 13, fontWeight: '800', lineHeight: 19 },
  subTxt: { fontSize: 11, lineHeight: 16 },
  btn: {
    marginTop: 4,
    backgroundColor: '#064E3B',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center'
  },
  btnTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' }
});
