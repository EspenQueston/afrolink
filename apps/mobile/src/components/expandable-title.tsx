import React, { useCallback, useState } from 'react';
import {
  LayoutAnimation,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  UIManager,
  View,
  type NativeSyntheticEvent,
  type StyleProp,
  type TextLayoutEventData,
  type TextStyle,
  type ViewStyle
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useAppTheme } from '../theme';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export interface ExpandableTitleProps {
  text: string;
  style?: StyleProp<TextStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  /** Minimum character count fallback used on web where onTextLayout may not report ellipsis. */
  webFallbackMinChars?: number;
}

/**
 * Modern expandable heading for Mobile App (iOS, Android & Expo Web).
 * Truncates to 1 line by default; tapping the title or its ellipsis (`...`)
 * smoothly unfolds the complete structure name inline and allows collapsing back.
 */
export function ExpandableTitle({
  text,
  style,
  containerStyle,
  webFallbackMinChars = 20
}: ExpandableTitleProps) {
  const { colors: tc, isDark } = useAppTheme();
  const [expanded, setExpanded] = useState(false);
  const [isTruncated, setIsTruncated] = useState(false);
  const webTextNodeRef = React.useRef<unknown>(null);

  const checkWebOverflow = useCallback(() => {
    if (Platform.OS !== 'web') return;
    const node = webTextNodeRef.current as { scrollWidth?: number; clientWidth?: number } | null;
    if (node && typeof node.scrollWidth === 'number' && typeof node.clientWidth === 'number') {
      if (!expanded) {
        setIsTruncated(node.scrollWidth > node.clientWidth + 1);
      }
    }
  }, [expanded]);

  const handleTextLayout = useCallback(
    (e: NativeSyntheticEvent<TextLayoutEventData>) => {
      if (expanded) return;
      const lines = e.nativeEvent.lines;
      if (lines.length > 1) {
        setIsTruncated(true);
        return;
      }
      const firstLine = lines[0]?.text ?? '';
      if (firstLine.length > 0 && firstLine.trim().length < text.trim().length) {
        setIsTruncated(true);
      } else {
        setIsTruncated(false);
      }
    },
    [expanded, text]
  );

  // On Expo Web, also allow tapping when text is long enough to overflow narrow mobile frames
  const canExpand =
    isTruncated || expanded || (Platform.OS === 'web' && text.trim().length >= webFallbackMinChars);

  const handlePress = () => {
    if (!canExpand) return;
    if (Platform.OS !== 'web') {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    }
    setExpanded((prev) => !prev);
  };

  return (
    <Pressable
      onPress={canExpand ? handlePress : undefined}
      disabled={!canExpand}
      hitSlop={6}
      accessibilityRole={canExpand ? 'button' : 'header'}
      accessibilityState={canExpand ? { expanded } : undefined}
      style={[styles.wrap, containerStyle]}
    >
      <View style={styles.row}>
        <Text
          ref={(node) => {
            webTextNodeRef.current = node;
            if (Platform.OS === 'web' && node) {
              requestAnimationFrame(checkWebOverflow);
            }
          }}
          onLayout={Platform.OS === 'web' ? checkWebOverflow : undefined}
          onTextLayout={Platform.OS !== 'web' ? handleTextLayout : undefined}
          numberOfLines={expanded ? undefined : 1}
          ellipsizeMode="tail"
          style={[styles.text, style]}
        >
          {text}
        </Text>
        {canExpand ? (
          <View
            style={[
              styles.chevronPill,
              {
                backgroundColor: expanded
                  ? isDark
                    ? 'rgba(16,185,129,0.22)'
                    : '#ECFDF5'
                  : tc.sand,
                borderColor: expanded
                  ? isDark
                    ? 'rgba(16,185,129,0.45)'
                    : 'rgba(6,78,59,0.3)'
                  : tc.line
              }
            ]}
          >
            <Ionicons
              name={expanded ? 'chevron-up' : 'chevron-down'}
              size={11}
              color={isDark ? '#34D399' : tc.emerald}
            />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: 'stretch',
    flexShrink: 1,
    minWidth: 0
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6
  },
  text: {
    flex: 1,
    minWidth: 0
  },
  chevronPill: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    flexShrink: 0
  }
});
