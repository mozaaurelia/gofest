import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AlertTriangle, CheckCircle2, Clock, Info, XCircle } from 'lucide-react-native';
import { useAppTheme } from '@/design/theme';
import { TYPOGRAPHY } from '@/design/tokens';
import type { BadgeTone } from '@/utils/format';

interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
}

export function StatusBadge({ label, tone = 'neutral' }: StatusBadgeProps) {
  const { colors } = useAppTheme();

  const styleMap: Record<BadgeTone, { bg: string; fg: string; Icon: typeof Info }> = {
    neutral: { bg: colors.surfaceSubtle, fg: colors.textSecondary, Icon: Info },
    brand: { bg: colors.brandSoft, fg: colors.brandPrimary, Icon: CheckCircle2 },
    success: { bg: colors.successBg, fg: colors.success, Icon: CheckCircle2 },
    warning: { bg: colors.warningBg, fg: colors.warning, Icon: Clock },
    danger: { bg: colors.dangerBg, fg: colors.danger, Icon: XCircle },
  };

  const config = styleMap[tone] ?? styleMap.neutral;
  const IconComp = tone === 'warning' ? AlertTriangle : config.Icon;

  return (
    <View style={[styles.badge, { backgroundColor: config.bg }]}>
      <IconComp size={13} color={config.fg} strokeWidth={2} />
      <Text style={[TYPOGRAPHY.captionMedium, { color: config.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
});
