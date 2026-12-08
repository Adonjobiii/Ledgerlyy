'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import { NativeBiometric } from 'capacitor-native-biometric';
import { Fingerprint, Lock } from 'lucide-react';
import { LedgerlyLogo } from './LedgerlyLogo';

export function BiometricLock({ children }: { children: React.ReactNode }) {
  const [locked, setLocked] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const authenticate = useCallback(async () => {
    setError(null);
    if (!Capacitor.isNativePlatform()) {
      setLocked(false);
      setChecking(false);
      return;
    }

    try {
      const enabled =
        typeof window !== 'undefined' &&
        localStorage.getItem('ledgerly_biometric_lock') !== 'false';
      if (!enabled) {
        setLocked(false);
        setChecking(false);
        return;
      }

      const avail = await NativeBiometric.isAvailable();
      if (!avail.isAvailable) {
        setLocked(false);
        setChecking(false);
        return;
      }

      setLocked(true);
      setChecking(false);

      await NativeBiometric.verifyIdentity({
        reason: 'Unlock Ledgerly with your fingerprint',
        title: 'Ledgerly Security',
        subtitle: 'Authenticate to access your personal ledger',
        description: 'Use your phone fingerprint or biometric sensor',
      });
      setLocked(false);
    } catch {
      setError('Authentication failed. Tap to try again.');
      setLocked(true);
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    authenticate();
  }, [authenticate]);

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#14251F] text-white">
        <LedgerlyLogo variant="light" />
      </div>
    );
  }

  if (locked) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#14251F] p-6 text-center text-white">
        <LedgerlyLogo variant="light" />
        <div className="mt-10 flex h-20 w-20 items-center justify-center rounded-full bg-[#244638] ring-2 ring-[#A3E6BD]/40">
          <Lock className="h-9 w-9 text-[#A3E6BD]" />
        </div>
        <h1 className="mt-6 text-xl font-semibold">Ledgerly is Locked</h1>
        <p className="mt-2 max-w-xs text-sm text-white/70">
          Verify with your phone&apos;s fingerprint sensor to continue.
        </p>
        {error && (
          <p className="mt-3 text-xs text-[#DC5555] font-medium">{error}</p>
        )}
        <button
          type="button"
          onClick={authenticate}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#A3E6BD] px-6 py-3 text-sm font-semibold text-[#14251F] hover:bg-[#8fd9ac] transition-colors"
        >
          <Fingerprint className="h-5 w-5" />
          Unlock with Fingerprint
        </button>
      </div>
    );
  }

  return <>{children}</>;
}
