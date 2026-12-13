import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import * as Crypto from 'expo-crypto';
import type { IdentityType } from '@/api/types';
import { isHolderUnderage } from '@/utils/format';

export interface BuyerDraft {
  name: string;
  email: string;
  phone: string;
  identityType: IdentityType | '';
  identityNumber: string;
}

export interface HolderDraft {
  name: string;
  email: string;
  phone: string;
  identityType: IdentityType | '';
  identityNumber: string;
  gender: 'MALE' | 'FEMALE' | '';
  birthDate: string;
}

export interface CheckoutDraftState {
  eventSlug: string | null;
  eventId: string | null;
  quantities: Record<string, number>;
  buyer: BuyerDraft;
  holders: Record<string, HolderDraft>;
  copiedFromBuyer: Record<string, boolean>;
  couponCode: string;
  acceptTerms: boolean;
  idempotencyKey: string;
}

export const EMPTY_BUYER: BuyerDraft = {
  name: '',
  email: '',
  phone: '',
  identityType: '',
  identityNumber: '',
};

export const EMPTY_HOLDER: HolderDraft = {
  name: '',
  email: '',
  phone: '',
  identityType: '',
  identityNumber: '',
  gender: '',
  birthDate: '',
};

export function createIdempotencyKey(): string {
  try {
    return Crypto.randomUUID();
  } catch {
    return `gofest-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  }
}

export function resolveEffectiveHolder(
  holder: HolderDraft | undefined,
  buyer: BuyerDraft,
  isCopied: boolean,
): HolderDraft {
  const base = holder ?? EMPTY_HOLDER;
  if (!isCopied) return base;
  const underage = isHolderUnderage(base.birthDate);
  const blockedId =
    underage && (buyer.identityType === 'KTP' || buyer.identityType === 'SIM');
  return {
    ...base,
    name: buyer.name,
    email: buyer.email,
    phone: buyer.phone,
    identityType: blockedId ? '' : buyer.identityType,
    identityNumber: blockedId ? '' : buyer.identityNumber,
  };
}

interface CheckoutDraftContextValue {
  draft: CheckoutDraftState;
  initForEvent: (eventSlug: string, eventId: string) => void;
  setQuantity: (ticketTypeId: string, quantity: number) => void;
  updateBuyer: (patch: Partial<BuyerDraft>) => void;
  updateHolder: (slotKey: string, patch: Partial<HolderDraft>) => void;
  toggleCopyFromBuyer: (slotKey: string, checked: boolean) => void;
  setCouponCode: (code: string) => void;
  setAcceptTerms: (accepted: boolean) => void;
  regenerateIdempotencyKey: () => void;
  clearDraft: () => void;
}

const CheckoutDraftContext = createContext<CheckoutDraftContextValue | null>(null);

function makeFreshDraft(eventSlug: string | null = null, eventId: string | null = null): CheckoutDraftState {
  return {
    eventSlug,
    eventId,
    quantities: {},
    buyer: { ...EMPTY_BUYER },
    holders: {},
    copiedFromBuyer: {},
    couponCode: '',
    acceptTerms: false,
    idempotencyKey: createIdempotencyKey(),
  };
}

// Held strictly in memory so sensitive identity numbers and DOB are never persisted to disk.
export function CheckoutDraftProvider({ children }: { children: React.ReactNode }) {
  const [draft, setDraft] = useState<CheckoutDraftState>(() => makeFreshDraft());

  const initForEvent = useCallback((eventSlug: string, eventId: string) => {
    setDraft((prev) => {
      if (prev.eventSlug === eventSlug && prev.eventId === eventId) return prev;
      return makeFreshDraft(eventSlug, eventId);
    });
  }, []);

  const setQuantity = useCallback((ticketTypeId: string, quantity: number) => {
    setDraft((prev) => {
      const nextQuantities = { ...prev.quantities };
      if (quantity <= 0) {
        delete nextQuantities[ticketTypeId];
      } else {
        nextQuantities[ticketTypeId] = quantity;
      }
      return {
        ...prev,
        quantities: nextQuantities,
        idempotencyKey: createIdempotencyKey(),
      };
    });
  }, []);

  const updateBuyer = useCallback((patch: Partial<BuyerDraft>) => {
    setDraft((prev) => ({
      ...prev,
      buyer: { ...prev.buyer, ...patch },
    }));
  }, []);

  const updateHolder = useCallback((slotKey: string, patch: Partial<HolderDraft>) => {
    setDraft((prev) => {
      const isCurrentlyCopied = Boolean(prev.copiedFromBuyer[slotKey]);
      const effectiveCurrent = resolveEffectiveHolder(
        prev.holders[slotKey],
        prev.buyer,
        isCurrentlyCopied,
      );
      const nextHolder: HolderDraft = { ...effectiveCurrent, ...patch };

      // Clear KTP/SIM automatically if birthDate crosses under 17 years (Asia/Jakarta).
      if (
        patch.birthDate !== undefined &&
        isHolderUnderage(nextHolder.birthDate) &&
        (nextHolder.identityType === 'KTP' || nextHolder.identityType === 'SIM')
      ) {
        nextHolder.identityType = '';
        nextHolder.identityNumber = '';
      }

      const buyerFieldsChanged =
        patch.name !== undefined ||
        patch.email !== undefined ||
        patch.phone !== undefined ||
        patch.identityType !== undefined ||
        patch.identityNumber !== undefined;

      const stillMatchesBuyer =
        nextHolder.name === prev.buyer.name &&
        nextHolder.email === prev.buyer.email &&
        nextHolder.phone === prev.buyer.phone &&
        nextHolder.identityType === prev.buyer.identityType &&
        nextHolder.identityNumber === prev.buyer.identityNumber;

      const nextCopied = { ...prev.copiedFromBuyer };
      if (buyerFieldsChanged && !stillMatchesBuyer) {
        nextCopied[slotKey] = false;
      }

      return {
        ...prev,
        holders: { ...prev.holders, [slotKey]: nextHolder },
        copiedFromBuyer: nextCopied,
      };
    });
  }, []);

  const toggleCopyFromBuyer = useCallback((slotKey: string, checked: boolean) => {
    setDraft((prev) => {
      const current = prev.holders[slotKey] ?? EMPTY_HOLDER;
      if (checked) {
        return {
          ...prev,
          copiedFromBuyer: { ...prev.copiedFromBuyer, [slotKey]: true },
        };
      }
      const snapshot = resolveEffectiveHolder(current, prev.buyer, true);
      return {
        ...prev,
        holders: { ...prev.holders, [slotKey]: snapshot },
        copiedFromBuyer: { ...prev.copiedFromBuyer, [slotKey]: false },
      };
    });
  }, []);

  const setCouponCode = useCallback((couponCode: string) => {
    setDraft((prev) => ({
      ...prev,
      couponCode,
      idempotencyKey: createIdempotencyKey(),
    }));
  }, []);

  const setAcceptTerms = useCallback((acceptTerms: boolean) => {
    setDraft((prev) => ({ ...prev, acceptTerms }));
  }, []);

  const regenerateIdempotencyKey = useCallback(() => {
    setDraft((prev) => ({ ...prev, idempotencyKey: createIdempotencyKey() }));
  }, []);

  const clearDraft = useCallback(() => {
    setDraft(makeFreshDraft());
  }, []);

  const value = useMemo<CheckoutDraftContextValue>(
    () => ({
      draft,
      initForEvent,
      setQuantity,
      updateBuyer,
      updateHolder,
      toggleCopyFromBuyer,
      setCouponCode,
      setAcceptTerms,
      regenerateIdempotencyKey,
      clearDraft,
    }),
    [
      draft,
      initForEvent,
      setQuantity,
      updateBuyer,
      updateHolder,
      toggleCopyFromBuyer,
      setCouponCode,
      setAcceptTerms,
      regenerateIdempotencyKey,
      clearDraft,
    ],
  );

  return <CheckoutDraftContext.Provider value={value}>{children}</CheckoutDraftContext.Provider>;
}

export function useCheckoutDraft(): CheckoutDraftContextValue {
  const ctx = useContext(CheckoutDraftContext);
  if (!ctx) {
    throw new Error('useCheckoutDraft must be used inside CheckoutDraftProvider');
  }
  return ctx;
}
