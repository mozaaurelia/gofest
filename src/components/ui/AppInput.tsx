import React, { useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type ReturnKeyTypeOptions,
  type TextInputProps,
  type TextStyle,
} from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { useAppTheme } from '@/design/theme';
import { FONT_FAMILY, LAYOUT, SPACING, TYPOGRAPHY } from '@/design/tokens';

interface AppInputProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  helperText?: string;
  error?: string | null;
  secureTextEntry?: boolean;
  keyboardType?: KeyboardTypeOptions;
  inputMode?: TextInputProps['inputMode'];
  autoCapitalize?: TextInputProps['autoCapitalize'];
  autoComplete?: TextInputProps['autoComplete'];
  textContentType?: TextInputProps['textContentType'];
  returnKeyType?: ReturnKeyTypeOptions;
  onSubmitEditing?: () => void;
  editable?: boolean;
  multiline?: boolean;
  numberOfLines?: number;
  maxLength?: number;
  required?: boolean;
  leftAdornment?: React.ReactNode;
  rightAdornment?: React.ReactNode;
  inputRef?: React.RefObject<React.ComponentRef<typeof TextInput> | null>;
}

export function AppInput({
  label,
  value,
  onChangeText,
  placeholder,
  helperText,
  error,
  secureTextEntry = false,
  keyboardType,
  inputMode,
  autoCapitalize = 'sentences',
  autoComplete,
  textContentType,
  returnKeyType,
  onSubmitEditing,
  editable = true,
  multiline = false,
  numberOfLines,
  maxLength,
  required = false,
  leftAdornment,
  rightAdornment,
  inputRef,
}: AppInputProps) {
  const { colors, resolvedScheme } = useAppTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(secureTextEntry);

  const borderColor = error
    ? colors.danger
    : focused
      ? colors.brandPrimary
      : resolvedScheme === 'dark'
        ? colors.border
        : '#D8E0EC';

  const fieldBg = !editable
    ? colors.surfaceSubtle
    : focused
      ? colors.surface
      : resolvedScheme === 'dark'
        ? colors.surfaceSubtle
        : '#F8FAFD';

  const resolvedInputMode: TextInputProps['inputMode'] =
    inputMode ??
    (keyboardType === 'number-pad' || keyboardType === 'numeric'
      ? 'numeric'
      : keyboardType === 'phone-pad'
        ? 'tel'
        : keyboardType === 'email-address'
          ? 'email'
          : undefined);

  return (
    <View style={styles.wrapper}>
      <Text style={[TYPOGRAPHY.label, styles.label, { color: colors.textPrimary }]}>
        {label}
        {required ? <Text style={{ color: colors.danger }}> *</Text> : null}
      </Text>
      <View
        style={[
          styles.inputRow,
          multiline ? styles.multilineRow : undefined,
          {
            backgroundColor: fieldBg,
            borderColor,
            borderWidth: focused || error ? 1.5 : 1,
          },
        ]}
      >
        {leftAdornment ? <View style={styles.leftAdornment}>{leftAdornment}</View> : null}
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textSecondary}
          secureTextEntry={secureTextEntry ? hidden : false}
          keyboardType={keyboardType}
          inputMode={resolvedInputMode}
          autoCapitalize={autoCapitalize}
          autoComplete={autoComplete}
          textContentType={textContentType}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          editable={editable}
          multiline={multiline}
          numberOfLines={numberOfLines}
          maxLength={maxLength}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={label}
          style={[
            TYPOGRAPHY.body,
            styles.input,
            multiline ? styles.multilineInput : undefined,
            { color: colors.textPrimary },
            Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : undefined,
          ]}
        />
        {secureTextEntry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Tampilkan kata sandi' : 'Sembunyikan kata sandi'}
            onPress={() => setHidden((prev) => !prev)}
            style={styles.toggleBtn}
          >
            {hidden ? (
              <Eye size={20} color={colors.textSecondary} strokeWidth={1.85} />
            ) : (
              <EyeOff size={20} color={colors.textSecondary} strokeWidth={1.85} />
            )}
          </Pressable>
        ) : (
          rightAdornment
        )}
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>
          {error}
        </Text>
      ) : helperText ? (
        <Text style={[TYPOGRAPHY.caption, styles.helper, { color: colors.textSecondary }]}>
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  label: {
    marginBottom: 6,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderRadius: 16,
    paddingHorizontal: SPACING.base,
  },
  multilineRow: {
    alignItems: 'flex-start',
    paddingVertical: SPACING.sm,
    minHeight: 96,
  },
  input: {
    flex: 1,
    paddingVertical: SPACING.sm,
  },
  leftAdornment: {
    marginRight: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  multilineInput: {
    textAlignVertical: 'top',
    minHeight: 80,
  },
  toggleBtn: {
    minWidth: LAYOUT.minIconTarget,
    minHeight: LAYOUT.minIconTarget,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -8,
  },
  error: {
    marginTop: 6,
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12.5,
    lineHeight: 18,
  },
  helper: {
    marginTop: 5,
  },
});
