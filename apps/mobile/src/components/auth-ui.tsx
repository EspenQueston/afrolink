import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardTypeOptions,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { PHONE_COUNTRIES } from '@afrolink/schemas';
import type { AuthDictionary } from '@afrolink/i18n';
import { colors, radius, shadow, useAppTheme } from '../theme';

export function AuthField({
  label,
  error,
  aside,
  children
}: {
  label: string;
  error?: string | null;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { isDark } = useAppTheme();
  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <Text style={[styles.label, { color: isDark ? '#D1FAE5' : '#233B30' }]}>{label}</Text>
        {aside}
      </View>
      {children}
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

export function AuthInput({
  invalid,
  keyboardType,
  ...props
}: TextInputProps & { invalid?: boolean; keyboardType?: KeyboardTypeOptions }) {
  const [focused, setFocused] = useState(false);
  const { isDark, colors: tc } = useAppTheme();
  return (
    <TextInput
      placeholderTextColor={tc.placeholder}
      keyboardType={keyboardType}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        styles.input,
        {
          backgroundColor: isDark ? '#061711' : '#F7FAF8',
          borderColor: isDark ? '#164E3B' : '#D3E2DA',
          color: tc.ink
        },
        focused && { borderColor: isDark ? '#34D399' : colors.emerald },
        invalid && styles.inputInvalid
      ]}
      {...props}
    />
  );
}

export function PasswordField({
  value,
  onChangeText,
  dict,
  invalid,
  newPassword = false
}: {
  value: string;
  onChangeText: (v: string) => void;
  dict: AuthDictionary;
  invalid?: boolean;
  newPassword?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  const { isDark, colors: tc } = useAppTheme();
  return (
    <View
      style={[
        styles.input,
        styles.row,
        {
          backgroundColor: isDark ? '#061711' : '#F7FAF8',
          borderColor: isDark ? '#164E3B' : '#D3E2DA'
        },
        focused && { borderColor: isDark ? '#34D399' : colors.emerald },
        invalid && styles.inputInvalid
      ]}
    >
      <TextInput
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={!visible}
        autoCapitalize="none"
        autoCorrect={false}
        textContentType={newPassword ? 'newPassword' : 'password'}
        autoComplete={newPassword ? 'password-new' : 'password'}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.flexInput, { color: tc.ink }]}
        placeholderTextColor={tc.placeholder}
      />
      <Pressable
        onPress={() => setVisible((v) => !v)}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={visible ? dict.field.hide : dict.field.show}
      >
        <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

export function passwordChecks(value: string) {
  return {
    length: value.length >= 10,
    upper: /[A-Z]/.test(value),
    lower: /[a-z]/.test(value),
    digit: /\d/.test(value)
  };
}

export function PasswordRules({ value, dict }: { value: string; dict: AuthDictionary }) {
  const checks = passwordChecks(value);
  const score = Object.values(checks).filter(Boolean).length;
  return (
    <View style={{ marginTop: 10 }}>
      <View style={styles.bars}>
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={[styles.bar, i < score && { backgroundColor: score === 4 ? colors.emerald : '#10B981' }]}
          />
        ))}
      </View>
      <View style={styles.rules}>
        {(Object.keys(checks) as Array<keyof typeof checks>).map((k) => (
          <View key={k} style={styles.rule}>
            <Ionicons name="checkmark" size={13} color={checks[k] ? colors.emerald : colors.placeholder} />
            <Text style={[styles.ruleText, checks[k] && { color: colors.emerald }]}>{dict.rules[k]}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function PhoneField({
  locale,
  country,
  number,
  onCountry,
  onNumber,
  invalid
}: {
  locale: 'fr' | 'en' | 'zh-CN';
  country: string;
  number: string;
  onCountry: (iso: string) => void;
  onNumber: (v: string) => void;
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const countryLoc: 'fr' | 'en' = locale === 'en' ? 'en' : 'fr';
  const options = useMemo(() => {
    const [china, ...africa] = PHONE_COUNTRIES;
    const sorted = [...africa].sort((a, b) => a[countryLoc].localeCompare(b[countryLoc], countryLoc));
    return [china!, ...sorted];
  }, [countryLoc]);
  const selected = options.find((c) => c.iso === country) ?? options[0]!;
  const filtered = query
    ? options.filter((c) => `${c[countryLoc]} ${c.dial} ${c.iso}`.toLowerCase().includes(query.toLowerCase()))
    : options;
  const { isDark, colors: tc } = useAppTheme();

  return (
    <>
      <View
        style={[
          styles.input,
          styles.row,
          {
            paddingLeft: 0,
            backgroundColor: isDark ? '#061711' : '#F7FAF8',
            borderColor: isDark ? '#164E3B' : '#D3E2DA'
          },
          invalid && styles.inputInvalid
        ]}
      >
        <Pressable
          onPress={() => setOpen(true)}
          style={[
            styles.dialButton,
            {
              backgroundColor: isDark ? '#0B261C' : '#EDF5F0',
              borderRightColor: isDark ? '#164E3B' : '#D3E2DA'
            }
          ]}
          accessibilityRole="button"
        >
          <Text style={[styles.dialText, { color: tc.ink }]}>
            {selected.iso} +{selected.dial}
          </Text>
          <Ionicons name="chevron-down" size={14} color={tc.textMuted} />
        </Pressable>
        <TextInput
          value={number}
          onChangeText={(v) => onNumber(v.replace(/[^\d\s-]/g, ''))}
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
          placeholder={selected.iso === 'CN' ? '138 1234 5678' : '77 123 45 67'}
          placeholderTextColor={tc.placeholder}
          style={[styles.flexInput, { paddingLeft: 12, color: tc.ink }]}
        />
      </View>
      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <View style={styles.sheetBackdrop}>
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <View style={[styles.input, styles.row, { marginBottom: 8 }]}>
              <Ionicons name="search" size={18} color={colors.textMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                autoFocus
                placeholder={locale === 'en' ? 'Search a country' : 'Rechercher un pays'}
                placeholderTextColor={colors.placeholder}
                style={[styles.flexInput, { paddingLeft: 8 }]}
              />
            </View>
            <FlatList
              data={filtered}
              keyExtractor={(c) => c.iso}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => {
                    onCountry(item.iso);
                    setOpen(false);
                    setQuery('');
                  }}
                  style={({ pressed }) => [styles.countryRow, pressed && { backgroundColor: colors.sand }]}
                >
                  <Text style={styles.countryName}>{item[countryLoc]}</Text>
                  <Text style={styles.countryDial}>+{item.dial}</Text>
                  {item.iso === selected.iso ? <Ionicons name="checkmark" size={18} color={colors.emerald} /> : null}
                </Pressable>
              )}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

/** Six visual boxes driven by one hidden input (works with SMS/OTP autofill and paste). */
export function CodeField({
  value,
  onChange,
  onComplete,
  invalid
}: {
  value: string;
  onChange: (v: string) => void;
  onComplete?: (v: string) => void;
  invalid?: boolean;
}) {
  const ref = useRef<TextInput>(null);
  return (
    <Pressable onPress={() => ref.current?.focus()} style={styles.codeRow} accessibilityRole="none">
      {Array.from({ length: 6 }).map((_, i) => {
        const active = i === value.length;
        return (
          <View
            key={i}
            style={[
              styles.codeBox,
              value[i] ? styles.codeBoxFilled : null,
              active ? styles.inputFocused : null,
              invalid ? styles.inputInvalid : null
            ]}
          >
            <Text style={styles.codeDigit}>{value[i] ?? ''}</Text>
          </View>
        );
      })}
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(v) => {
          const digits = v.replace(/\D/g, '').slice(0, 6);
          onChange(digits);
          if (digits.length === 6) onComplete?.(digits);
        }}
        autoFocus
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={6}
        style={styles.hiddenInput}
      />
    </Pressable>
  );
}

export function PrimaryButton({
  label,
  onPress,
  busy,
  disabled,
  variant = 'primary'
}: {
  label: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'ghost' | 'gold';
}) {
  const isDisabled = Boolean(busy || disabled);
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: Boolean(busy) }}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && [styles.buttonPrimary, shadow.float],
        variant === 'gold' && styles.buttonGold,
        variant === 'ghost' && styles.buttonGhost,
        isDisabled && { opacity: 0.55 },
        pressed && { transform: [{ scale: 0.985 }] }
      ]}
    >
      {busy ? (
        <ActivityIndicator color={variant === 'ghost' ? colors.emerald : colors.white} />
      ) : (
        <Text style={[styles.buttonText, variant === 'ghost' && { color: colors.ink }, variant === 'gold' && { color: colors.ink }]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function ErrorText({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <Text accessibilityRole="alert" style={styles.error}>
      {message}
    </Text>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: 16 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  label: { fontSize: 13, fontWeight: '700', color: '#34443C' },
  fieldError: { marginTop: 6, fontSize: 13, color: colors.alert, fontWeight: '600' },
  input: {
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    fontSize: 16,
    color: colors.ink
  },
  inputFocused: { borderColor: colors.emerald },
  inputInvalid: { borderColor: colors.alert },
  row: { flexDirection: 'row', alignItems: 'center' },
  flexInput: { flex: 1, height: '100%', fontSize: 16, color: colors.ink },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.line },
  rules: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8 },
  rule: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  ruleText: { fontSize: 12, fontWeight: '600', color: colors.placeholder },
  dialButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: '100%',
    paddingHorizontal: 12,
    borderRightWidth: 1,
    borderRightColor: colors.line,
    backgroundColor: 'rgba(247,242,227,0.7)',
    borderTopLeftRadius: radius.md,
    borderBottomLeftRadius: radius.md
  },
  dialText: { fontSize: 15, fontWeight: '700', color: colors.ink },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(11,31,23,0.45)', justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '78%',
    backgroundColor: colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 24
  },
  sheetHandle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line, marginBottom: 12 },
  countryRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, paddingHorizontal: 6, borderRadius: 10 },
  countryName: { flex: 1, fontSize: 16, color: colors.ink },
  countryDial: { fontSize: 15, color: colors.textMuted, marginRight: 10 },
  codeRow: { flexDirection: 'row', gap: 8 },
  codeBox: {
    flex: 1,
    height: 56,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center'
  },
  codeBoxFilled: { borderColor: colors.emerald },
  codeDigit: { fontSize: 22, fontWeight: '800', color: colors.ink },
  hiddenInput: { position: 'absolute', opacity: 0, width: 1, height: 1 },
  button: { height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  buttonPrimary: { backgroundColor: colors.emerald },
  buttonGold: { backgroundColor: colors.gold },
  buttonGhost: { backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.line },
  buttonText: { fontSize: 16, fontWeight: '800', color: colors.white },
  error: { fontSize: 14, fontWeight: '700', color: colors.alert, marginBottom: 12 }
});
