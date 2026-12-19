import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, useAppTheme } from '../../src/theme';

type LegalKey = 'mentions' | 'terms' | 'privacy';

interface MobileLegalSection {
  title: string;
  intro?: string;
  bullets?: string[];
  leftTitle?: string;
  leftItems?: string[];
  rightTitle?: string;
  rightItems?: string[];
  callout?: string;
}

const MOBILE_DOCS: Record<'fr' | 'en', Record<LegalKey, { title: string; subtitle: string; sections: MobileLegalSection[] }>> = {
  fr: {
    mentions: {
      title: 'Mentions légales',
      subtitle: 'Rôle exact d’AfroLink dans le Guangdong et limites claires de notre intervention.',
      sections: [
        {
          title: '1. Éditeur',
          bullets: [
            'Service : AfroLink (Web, PWA, iOS, Android & Portail Partenaire).',
            'Couverture : 6 pôles du Guangdong (Guangzhou, Foshan, Shenzhen, Dongguan, Zhongshan, Zhaoqing).',
            'Contact légal : contact@afrolink.app.'
          ]
        },
        {
          title: '2. Ce que fait AfroLink — et ne fait pas',
          leftTitle: 'Ce que fait AfroLink',
          leftItems: [
            'Annuaire vérifié de marchés, transitaires, hôtels, restaurants, bureaux, sourcing et interprètes.',
            'Badges de confiance KYB transparents et avis vérifiés.',
            'Demandes de devis structurées et contacts WhatsApp/WeChat.'
          ],
          rightTitle: 'Ce que AfroLink ne fait pas',
          rightItems: [
            'Aucun change de devises, transfert d’argent ni banque.',
            'Aucun séquestre (escrow) ni garantie financière de transaction.',
            'Aucune exécution physique de fret ni prestation juridique directe.'
          ],
          callout:
            'La vérification KYB valide des pièces à une date donnée ; elle ne garantit jamais une transaction conclue hors plateforme.'
        },
        {
          title: '3. KYB vs Promotion sponsorisée',
          bullets: [
            'Un abonnement payant n’octroie jamais automatiquement le badge Vérifié.',
            'Tout placement payant porte la mention « Sponsorisé ».'
          ]
        }
      ]
    },
    terms: {
      title: 'Conditions (CGU)',
      subtitle: 'Règles simples et justes pour acheteurs, voyageurs et partenaires B2B.',
      sections: [
        {
          title: '1. Ce que nous promouvons — et refusons',
          leftTitle: 'Promu',
          leftItems: [
            'Commerce B2B licite et transparent Afrique–Guangdong.',
            'Tarifs clairs par pays/ville et adresses chinoises exactes.',
            'Avis constructifs basés sur une interaction réelle.'
          ],
          rightTitle: 'Refusé',
          rightItems: [
            'Contrefaçon, produits illicites ou change non autorisé.',
            'Faux avis, spam ou concurrence déloyale.'
          ]
        },
        {
          title: '2. Utilisation normale vs interdite',
          leftTitle: 'Utilisation normale',
          leftItems: [
            'Rechercher, comparer, enregistrer vos listes de favoris et préparer vos visites.',
            'Contacter les prestataires avec courtoisie et signaler les fiches suspectes.'
          ],
          rightTitle: 'Interdit',
          rightItems: [
            'Faux comptes, usurpation d’entreprise ou faux document KYB.',
            'Fausse preuve de paiement QR WeChat Pay / Alipay.',
            'Scraping massif, attaque technique ou harcèlement.'
          ]
        },
        {
          title: '3. Suspension & Bannissement',
          bullets: [
            'Niveau 1 — Avertissement & masquage de contenu non conforme.',
            'Niveau 2 — Suspension temporaire en cas de récidive ou d’enquête.',
            'Niveau 3 — Bannissement définitif immédiat pour fraude, faux KYB, fausse preuve de paiement ou usurpation.',
            'Recours possible sous 15 jours via contact@afrolink.app.'
          ]
        }
      ]
    },
    privacy: {
      title: 'Confidentialité',
      subtitle: 'Protection stricte de vos données et maîtrise totale de vos droits (RGPD / PIPL).',
      sections: [
        {
          title: '1. Données collectées',
          bullets: [
            'Compte : nom, e-mail, téléphone/WhatsApp et langue.',
            'Activité : favoris, itinéraires, devis, réservations et avis.',
            'Partenaires : pièces KYB privées chiffrées et preuves de paiement.',
            'GPS (optionnel) : uniquement avec votre accord pour les distances.'
          ]
        },
        {
          title: '2. Engagements',
          leftTitle: 'Nos engagements',
          leftItems: [
            'Chiffrement HTTPS/TLS, isolation RLS et audit d’accès.',
            'Alertes promo strictement séparées (opt-in libre).'
          ],
          rightTitle: 'Jamais fait',
          rightItems: [
            'Aucune vente de vos données à des tiers.',
            'Aucune publication de vos pièces KYB ou notes privées.'
          ]
        },
        {
          title: '3. Vos droits',
          bullets: [
            'Accès, rectification et export JSON depuis Confidentialité & Droits.',
            'Suppression définitive de votre compte en 1 clic ou via contact@afrolink.app.'
          ]
        }
      ]
    }
  },
  en: {
    mentions: {
      title: 'Legal Notice',
      subtitle: 'AfroLink’s exact role across Guangdong and clear service boundaries.',
      sections: [
        {
          title: '1. Publisher',
          bullets: [
            'Service: AfroLink (Web, PWA, iOS, Android & Partner Hub).',
            'Coverage: 6 Guangdong hubs (Guangzhou, Foshan, Shenzhen, Dongguan, Zhongshan, Zhaoqing).',
            'Legal contact: contact@afrolink.app.'
          ]
        },
        {
          title: '2. What AfroLink does — and does not do',
          leftTitle: 'What we do',
          leftItems: [
            'Verified directory of markets, freight, hotels, restaurants, offices, sourcing & interpreters.',
            'Transparent KYB trust badges and verified buyer reviews.',
            'Structured quote requests and WhatsApp/WeChat contacts.'
          ],
          rightTitle: 'What we do NOT do',
          rightItems: [
            'No currency exchange, money transfer, or banking services.',
            'No escrow or financial guarantee on off-platform deals.',
            'No end-to-end freight execution or direct legal representation.'
          ],
          callout:
            'KYB verification confirms documents checked on a given date; it never guarantees off-platform commercial outcomes.'
        },
        {
          title: '3. KYB vs Sponsored Visibility',
          bullets: [
            'Paid subscriptions never automatically grant a Verified badge.',
            'Every paid placement is clearly marked “Sponsored”.'
          ]
        }
      ]
    },
    terms: {
      title: 'Terms of Use',
      subtitle: 'Clear, fair rules protecting buyers, travelers, and B2B providers.',
      sections: [
        {
          title: '1. What we promote — and reject',
          leftTitle: 'Promoted',
          leftItems: [
            'Lawful, transparent Africa–Guangdong B2B trade.',
            'Accurate country/city rate cards and verified Chinese addresses.',
            'Honest reviews grounded in real interactions.'
          ],
          rightTitle: 'Rejected',
          rightItems: [
            'Counterfeits, illegal goods, or unauthorized money transfers.',
            'Fake reviews, spam, or unfair manipulation.'
          ]
        },
        {
          title: '2. Normal vs Prohibited Use',
          leftTitle: 'Normal use',
          leftItems: [
            'Discovering providers, saving named favorite lists, planning visits.',
            'Contacting providers respectfully and reporting inaccurate listings.'
          ],
          rightTitle: 'Prohibited',
          rightItems: [
            'Fake accounts, impersonation, or forged KYB documents.',
            'Fake WeChat Pay / Alipay payment proofs.',
            'Scraping, security attacks, or harassment.'
          ]
        },
        {
          title: '3. Suspension & Account Ban',
          bullets: [
            'Level 1 — Warning & hiding non-compliant content.',
            'Level 2 — Temporary suspension during investigation or repeated breaches.',
            'Level 3 — Immediate permanent ban for confirmed fraud, forged KYB, fake payment proof, or impersonation.',
            'Appeal within 15 days at contact@afrolink.app.'
          ]
        }
      ]
    },
    privacy: {
      title: 'Privacy Policy',
      subtitle: 'How we protect your data and keep you in full control (GDPR / PIPL).',
      sections: [
        {
          title: '1. Data Collected',
          bullets: [
            'Account: name, email, phone/WhatsApp, preferred language.',
            'Activity: favorites, Sourcing Trips, quotes, bookings, reviews.',
            'Partners: encrypted private KYB files and payment proofs.',
            'GPS (optional): only with your permission for nearby distances.'
          ]
        },
        {
          title: '2. Commitments',
          leftTitle: 'Our commitments',
          leftItems: [
            'HTTPS/TLS encryption, Row-Level Security, and audit logs.',
            'Promotional alerts strictly separate (opt-in).'
          ],
          rightTitle: 'Never done',
          rightItems: [
            'We never sell your data to third parties.',
            'We never publish private KYB documents or private trip notes.'
          ]
        },
        {
          title: '3. Your Rights',
          bullets: [
            'Access, edit, and export JSON anytime in Privacy & Rights.',
            'Delete your account permanently in 1 tap or via contact@afrolink.app.'
          ]
        }
      ]
    }
  }
};

export default function MobileLegalDocScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ doc?: string }>();
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc } = useAppTheme();
  const isEn = locale === 'en';

  const initialKey: LegalKey =
    params.doc === 'mentions' || params.doc === 'terms' || params.doc === 'privacy'
      ? params.doc
      : 'mentions';
  const [activeKey, setActiveKey] = useState<LegalKey>(initialKey);

  const doc = MOBILE_DOCS[isEn ? 'en' : 'fr'][activeKey];

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      <View
        style={[
          styles.topBar,
          { paddingTop: insets.top + 8, backgroundColor: tc.white, borderBottomColor: tc.line }
        ]}
      >
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={22} color={tc.ink} />
        </Pressable>
        <Text style={[styles.topTitle, { color: tc.ink }]}>{doc.title}</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 36 }]}>
        {/* Document Switcher */}
        <View style={[styles.tabBar, { backgroundColor: tc.white, borderColor: tc.line }]}>
          {(
            [
              { k: 'mentions', label: isEn ? 'Legal' : 'Mentions' },
              { k: 'terms', label: isEn ? 'Terms' : 'CGU' },
              { k: 'privacy', label: isEn ? 'Privacy' : 'Confidentialité' }
            ] as const
          ).map((t) => {
            const active = activeKey === t.k;
            return (
              <Pressable
                key={t.k}
                onPress={() => setActiveKey(t.k)}
                style={[styles.tabBtn, active && { backgroundColor: colors.emerald }]}
              >
                <Text style={[styles.tabText, { color: active ? '#FFFFFF' : tc.textSecondary }]}>
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Emerald Hero */}
        <View style={[styles.hero, { backgroundColor: colors.emerald }]}>
          <Text style={styles.heroBadge}>AFROLINK · GUANGDONG</Text>
          <Text style={styles.heroTitle}>{doc.title}</Text>
          <Text style={styles.heroSub}>{doc.subtitle}</Text>
        </View>

        {/* Section Cards */}
        {doc.sections.map((s) => (
          <View key={s.title} style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
            <Text style={[styles.secTitle, { color: tc.ink }]}>{s.title}</Text>
            {s.bullets?.map((b) => (
              <View key={b} style={[styles.bulletBox, { backgroundColor: tc.sand }]}>
                <Text style={[styles.bulletText, { color: tc.ink }]}>• {b}</Text>
              </View>
            ))}
            {s.leftItems && s.rightItems ? (
              <View style={{ gap: 8 }}>
                <View style={[styles.colBox, { backgroundColor: tc.emeraldSoft, borderColor: colors.emerald }]}>
                  <Text style={[styles.colTitle, { color: tc.emerald }]}>✓ {s.leftTitle}</Text>
                  {s.leftItems.map((it) => (
                    <Text key={it} style={[styles.bulletText, { color: tc.ink }]}>
                      • {it}
                    </Text>
                  ))}
                </View>
                <View style={[styles.colBox, { backgroundColor: '#FEF3C7', borderColor: colors.gold }]}>
                  <Text style={[styles.colTitle, { color: '#92400E' }]}>✕ {s.rightTitle}</Text>
                  {s.rightItems.map((it) => (
                    <Text key={it} style={[styles.bulletText, { color: '#0B1F17' }]}>
                      • {it}
                    </Text>
                  ))}
                </View>
              </View>
            ) : null}
            {s.callout ? (
              <View style={[styles.callout, { borderLeftColor: colors.gold, backgroundColor: tc.sand }]}>
                <Text style={[styles.bulletText, { color: tc.textSecondary }]}>{s.callout}</Text>
              </View>
            ) : null}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingBottom: 10,
    borderBottomWidth: 1
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontSize: 15, fontWeight: '900' },
  container: { padding: 12, gap: 10 },
  tabBar: { flexDirection: 'row', borderRadius: 12, borderWidth: 1, padding: 3, gap: 4 },
  tabBtn: { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center' },
  tabText: { fontSize: 11.5, fontWeight: '800' },
  hero: { borderRadius: 16, padding: 14, gap: 4 },
  heroBadge: { fontSize: 10, fontWeight: '900', color: colors.gold, letterSpacing: 0.8 },
  heroTitle: { fontSize: 19, fontWeight: '900', color: '#FFFFFF' },
  heroSub: { fontSize: 12, lineHeight: 17, color: '#E5E7EB' },
  card: { borderRadius: 16, borderWidth: 1, padding: 13, gap: 8 },
  secTitle: { fontSize: 14, fontWeight: '900' },
  bulletBox: { borderRadius: 10, padding: 9 },
  bulletText: { fontSize: 12, lineHeight: 17 },
  colBox: { borderRadius: 12, borderWidth: 1, padding: 10, gap: 4 },
  colTitle: { fontSize: 11, fontWeight: '900', textTransform: 'uppercase' },
  callout: { borderLeftWidth: 3, borderRadius: 8, padding: 9 }
});
