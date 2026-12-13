import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LIGHT_COLORS, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { AppButton } from './AppButton';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Terjadi kendala tak terduga pada tampilan aplikasi.',
    };
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.container}>
          <View style={styles.card}>
            <Text style={styles.title}>Terjadi Kesalahan Tampilan</Text>
            <Text style={styles.body}>{this.state.message}</Text>
            <AppButton label="Muat Ulang Layar" onPress={this.handleReset} fullWidth />
          </View>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: LIGHT_COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: LIGHT_COLORS.surface,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: LIGHT_COLORS.border,
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  title: {
    ...TYPOGRAPHY.h2,
    color: LIGHT_COLORS.textPrimary,
  },
  body: {
    ...TYPOGRAPHY.body,
    color: LIGHT_COLORS.textSecondary,
  },
});
