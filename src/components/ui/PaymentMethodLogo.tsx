import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { DirectPaymentChannel } from '@/api/types';
import { FONT_FAMILY } from '@/design/tokens';

export interface PaymentChannelMeta {
  code: DirectPaymentChannel;
  group: 'qris' | 'va';
  name: string;
  shortName: string;
  subtitle: string;
}

export const PAYMENT_CHANNELS: PaymentChannelMeta[] = [
  {
    code: 'QRIS',
    group: 'qris',
    name: 'QRIS',
    shortName: 'QRIS',
    subtitle: 'GoPay, OVO, DANA, ShopeePay & Mobile Banking',
  },
  {
    code: 'BCA_VIRTUAL_ACCOUNT',
    group: 'va',
    name: 'BCA Virtual Account',
    shortName: 'BCA',
    subtitle: 'Transfer via m-BCA, myBCA, atau ATM BCA',
  },
  {
    code: 'MANDIRI_VIRTUAL_ACCOUNT',
    group: 'va',
    name: 'Mandiri Virtual Account',
    shortName: 'Mandiri',
    subtitle: 'Transfer via Livin’ by Mandiri atau ATM',
  },
  {
    code: 'BNI_VIRTUAL_ACCOUNT',
    group: 'va',
    name: 'BNI Virtual Account',
    shortName: 'BNI',
    subtitle: 'Transfer via wondr / BNI Mobile Banking',
  },
  {
    code: 'BRI_VIRTUAL_ACCOUNT',
    group: 'va',
    name: 'BRI Virtual Account',
    shortName: 'BRI',
    subtitle: 'Transfer via BRImo atau ATM BRI',
  },
  {
    code: 'PERMATA_VIRTUAL_ACCOUNT',
    group: 'va',
    name: 'Permata Virtual Account',
    shortName: 'Permata',
    subtitle: 'Transfer via PermataME atau ATM Bersama',
  },
];

export function getChannelMeta(code?: string | null): PaymentChannelMeta | null {
  if (!code) return null;
  const upper = code.toUpperCase();
  return PAYMENT_CHANNELS.find((c) => c.code === upper) ?? null;
}

export function formatPaymentMethodLabel(method?: string | null): string | null {
  if (!method) return null;
  const known = getChannelMeta(method);
  if (known) return known.name;
  const upper = method.toUpperCase();
  if (upper.includes('QRIS')) return 'QRIS';
  if (upper.includes('BCA')) return 'BCA Virtual Account';
  if (upper.includes('MANDIRI')) return 'Mandiri Virtual Account';
  if (upper.includes('BNI')) return 'BNI Virtual Account';
  if (upper.includes('BRI')) return 'BRI Virtual Account';
  if (upper.includes('PERMATA')) return 'Permata Virtual Account';
  if (upper.includes('BSI')) return 'BSI Virtual Account';
  return null;
}

interface PaymentMethodLogoProps {
  channelCode: DirectPaymentChannel;
  size?: 'sm' | 'md';
}

export function PaymentMethodLogo({ channelCode, size = 'md' }: PaymentMethodLogoProps) {
  const isSm = size === 'sm';
  const boxStyle = isSm ? styles.boxSm : styles.boxMd;

  switch (channelCode) {
    case 'QRIS':
      return (
        <View style={[styles.baseBox, boxStyle, { backgroundColor: '#FFFFFF', borderColor: '#E2E8F0' }]}>
          <View style={styles.qrisRow}>
            <View style={styles.qrisCorner} />
            <Text style={[styles.qrisText, isSm && styles.textSm]}>QRIS</Text>
          </View>
          <View style={styles.qrisUnderline} />
        </View>
      );
    case 'BCA_VIRTUAL_ACCOUNT':
      return (
        <View style={[styles.baseBox, boxStyle, { backgroundColor: '#00529C', borderColor: '#00529C' }]}>
          <Text style={[styles.bankWhite, styles.bcaText, isSm && styles.textSm]}>BCA</Text>
        </View>
      );
    case 'MANDIRI_VIRTUAL_ACCOUNT':
      return (
        <View style={[styles.baseBox, boxStyle, { backgroundColor: '#003D79', borderColor: '#003D79' }]}>
          <View style={styles.mandiriRibbon} />
          <Text style={[styles.bankWhite, styles.mandiriText, isSm && styles.textXs]}>mandiri</Text>
        </View>
      );
    case 'BNI_VIRTUAL_ACCOUNT':
      return (
        <View style={[styles.baseBox, boxStyle, { backgroundColor: '#FFFFFF', borderColor: '#E2E8F0' }]}>
          <View style={styles.bniRow}>
            <View style={styles.bniAccent} />
            <Text style={[styles.bniText, isSm && styles.textSm]}>BNI</Text>
          </View>
        </View>
      );
    case 'BRI_VIRTUAL_ACCOUNT':
      return (
        <View style={[styles.baseBox, boxStyle, { backgroundColor: '#00529C', borderColor: '#00529C' }]}>
          <View style={styles.briRow}>
            <View style={styles.briDot} />
            <Text style={[styles.bankWhite, styles.briText, isSm && styles.textSm]}>BRI</Text>
          </View>
        </View>
      );
    case 'PERMATA_VIRTUAL_ACCOUNT':
      return (
        <View style={[styles.baseBox, boxStyle, { backgroundColor: '#006B3F', borderColor: '#006B3F' }]}>
          <Text style={[styles.bankWhite, styles.permataText, isSm && styles.textXs]}>Permata</Text>
        </View>
      );
  }
}

const styles = StyleSheet.create({
  baseBox: {
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  boxMd: {
    width: 64,
    height: 40,
    paddingHorizontal: 6,
  },
  boxSm: {
    width: 52,
    height: 32,
    paddingHorizontal: 4,
  },
  bankWhite: {
    color: '#FFFFFF',
    fontFamily: FONT_FAMILY.extrabold,
  },
  textSm: {
    fontSize: 12,
  },
  textXs: {
    fontSize: 10,
  },
  qrisRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  qrisCorner: {
    width: 8,
    height: 8,
    borderTopWidth: 2.5,
    borderLeftWidth: 2.5,
    borderColor: '#E11D48',
    borderRadius: 1.5,
  },
  qrisText: {
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 14,
    color: '#111827',
    letterSpacing: 0.6,
  },
  qrisUnderline: {
    width: 34,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#E11D48',
    marginTop: 2,
  },
  bcaText: {
    fontSize: 15,
    letterSpacing: 1,
    fontStyle: 'italic',
  },
  mandiriRibbon: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 22,
    height: 6,
    backgroundColor: '#F7B500',
    borderBottomLeftRadius: 6,
  },
  mandiriText: {
    fontSize: 12,
    letterSpacing: -0.3,
    marginTop: 2,
  },
  bniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  bniAccent: {
    width: 7,
    height: 14,
    borderRadius: 2,
    backgroundColor: '#F15A22',
  },
  bniText: {
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 14,
    color: '#005E6A',
    letterSpacing: 0.6,
  },
  briRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  briDot: {
    width: 7,
    height: 7,
    borderRadius: 2,
    backgroundColor: '#F37021',
  },
  briText: {
    fontSize: 15,
    letterSpacing: 0.8,
  },
  permataText: {
    fontSize: 11,
    letterSpacing: -0.2,
  },
});
