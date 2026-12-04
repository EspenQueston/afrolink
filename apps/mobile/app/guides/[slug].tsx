import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { getGuideMedia } from '@afrolink/config/media';
import { mobileApiRequest } from '../../src/services/api';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, useAppTheme, type ThemeColors } from '../../src/theme';

interface GuideDetail {
  title: string;
  excerpt: string;
  bodyMdx: string;
  cityCode: string;
}

/** Minimal Markdown: headings (#, ##), bullet lists and paragraphs. */
function Markdown({ source, tc }: { source: string; tc: ThemeColors }) {
  const blocks = source.replace(/\r\n/g, '\n').split(/\n{2,}/);
  return (
    <View style={{ gap: 12 }}>
      {blocks.map((block, i) => {
        const text = block.trim();
        if (!text) return null;
        if (text.startsWith('## ')) return <Text key={i} style={[styles.h2, { color: tc.emerald }]}>{text.slice(3)}</Text>;
        if (text.startsWith('# ')) return <Text key={i} style={[styles.h1, { color: tc.ink }]}>{text.slice(2)}</Text>;
        const lines = text.split('\n');
        if (lines.every((l) => /^[-*] /.test(l.trim()))) {
          return (
            <View key={i} style={{ gap: 6 }}>
              {lines.map((l, j) => (
                <View key={j} style={styles.bullet}>
                  <View style={styles.dot} />
                  <Text style={[styles.p, { color: tc.textSecondary }]}>{l.trim().slice(2).replace(/\*\*/g, '')}</Text>
                </View>
              ))}
            </View>
          );
        }
        return <Text key={i} style={[styles.p, { color: tc.textSecondary }]}>{text.replace(/\*\*/g, '')}</Text>;
      })}
    </View>
  );
}

export default function GuideDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc } = useAppTheme();
  const [guide, setGuide] = useState<GuideDetail | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const res = await mobileApiRequest<GuideDetail & { guide?: GuideDetail }>(`/guides/${slug}?locale=${locale}`);
        const g = res.data.guide ?? res.data;
        if (res.ok && g.title) setGuide(g);
        else setFailed(true);
      } catch {
        setFailed(true);
      }
    })();
  }, [locale, slug]);

  return (
    <View style={[styles.root, { backgroundColor: tc.white }]}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
        <ImageBackground source={{ uri: getGuideMedia(guide?.cityCode).imageUrl }} style={[styles.hero, { paddingTop: insets.top + 8 }]}>
          <View style={styles.shade} />
          <Pressable onPress={() => router.back()} style={styles.back} hitSlop={12} accessibilityRole="button" accessibilityLabel="Retour">
            <Ionicons name="chevron-back" size={22} color={colors.white} />
          </Pressable>
          {guide ? <Text style={styles.title}>{guide.title}</Text> : null}
        </ImageBackground>
        <View style={[styles.body, { backgroundColor: tc.white }]}>
          {guide ? (
            <>
              {guide.excerpt ? <Text style={[styles.lead, { color: tc.ink }]}>{guide.excerpt}</Text> : null}
              <Markdown source={guide.bodyMdx} tc={tc} />
            </>
          ) : failed ? (
            <View style={{ alignItems: 'center', paddingVertical: 40 }}>
              <Ionicons name="cloud-offline-outline" size={32} color={tc.placeholder} />
            </View>
          ) : (
            <ActivityIndicator color={tc.emerald} style={{ marginTop: 40 }} />
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.white },
  hero: { height: 260, justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 30 },
  shade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(11,31,23,0.5)' },
  back: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 26, fontWeight: '900', color: colors.white, lineHeight: 31, letterSpacing: -0.4 },
  body: { marginTop: -20, backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  lead: { fontSize: 17, fontWeight: '600', color: colors.ink, lineHeight: 25, marginBottom: 16 },
  h1: { fontSize: 22, fontWeight: '900', color: colors.ink, marginTop: 6 },
  h2: { fontSize: 18, fontWeight: '800', color: colors.emerald, marginTop: 6 },
  p: { flex: 1, fontSize: 15, lineHeight: 23, color: colors.textSecondary },
  bullet: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.gold, marginTop: 9 }
});
