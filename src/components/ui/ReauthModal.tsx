import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { authApi } from '@/api/endpoints';
import { getErrorMessage } from '@/api/client';
import { useAppTheme } from '@/design/theme';
import { SPACING, TYPOGRAPHY } from '@/design/tokens';
import { AppButton } from './AppButton';
import { AppInput } from './AppInput';
import { BottomSheetModal } from './BottomSheetModal';
import { InlineAlert } from './ScreenState';

interface ReauthModalProps {
  visible: boolean;
  title?: string;
  description?: string;
  onClose: () => void;
  onVerified: (reauthToken: string) => void;
}

export function ReauthModal({
  visible,
  title = 'Konfirmasi Kata Sandi',
  description = 'Masukkan kata sandi akun Anda untuk melanjutkan tindakan sensitif ini.',
  onClose,
  onVerified,
}: ReauthModalProps) {
  const { colors } = useAppTheme();
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    if (!password) {
      setError('Kata sandi wajib diisi.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const result = await authApi.reauth(password);
      setPassword('');
      onVerified(result.reauthToken);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheetModal
      visible={visible}
      title={title}
      onClose={() => {
        setPassword('');
        setError(null);
        onClose();
      }}
      footer={
        <View style={styles.footerRow}>
          <AppButton label="Batal" variant="outline" onPress={onClose} style={styles.btnHalf} />
          <AppButton
            label="Verifikasi"
            onPress={() => void handleConfirm()}
            loading={submitting}
            style={styles.btnHalf}
          />
        </View>
      }
    >
      <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>{description}</Text>
      {error ? <InlineAlert tone="danger" message={error} /> : null}
      <AppInput
        label="Kata Sandi"
        value={password}
        onChangeText={setPassword}
        placeholder="Masukkan kata sandi akun"
        secureTextEntry
        autoCapitalize="none"
        onSubmitEditing={() => void handleConfirm()}
      />
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  footerRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  btnHalf: {
    flex: 1,
  },
});
