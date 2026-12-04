import React, { useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { hashPinLocally } from '../utils/voiceEngine';

interface PinConfirmModalProps {
  open: boolean;
  actionTitle: string;
  reason: string;
  storedPinHash: string;
  onConfirm: () => void;
  onCancel: () => void;
  onSetNewPin?: (newHash: string) => void;
}

export function PinConfirmModal({
  open,
  actionTitle,
  reason,
  storedPinHash,
  onConfirm,
  onCancel,
  onSetNewPin,
}: PinConfirmModalProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  if (!open) return null;

  const needsInitialPin = !storedPinHash;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pin.trim();
    if (cleaned.length < 4) {
      setError('Enter at least 4 digits for your Owner PIN.');
      return;
    }

    setChecking(true);
    setError('');
    try {
      const hashed = await hashPinLocally(cleaned);
      if (needsInitialPin) {
        onSetNewPin?.(hashed);
        setPin('');
        onConfirm();
      } else if (hashed === storedPinHash) {
        setPin('');
        onConfirm();
      } else {
        setError('Incorrect Owner PIN. Sensitive action blocked.');
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-modal-title"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-3xl border border-slate-700/80 bg-[#0d1222] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-violet-600/20 border border-violet-500/40 flex items-center justify-center text-violet-300 shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </span>
            <div>
              <h2 id="pin-modal-title" className="text-lg font-semibold text-white">
                {needsInitialPin ? 'Create Owner PIN' : 'Owner Authentication Required'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">{actionTitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setPin('');
              setError('');
              onCancel();
            }}
            aria-label="Cancel authentication"
            className="min-h-[40px] min-w-[40px] rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="mt-4 text-sm text-slate-300 leading-relaxed">
          {reason ||
            'Voice verification alone is not sufficient security for sensitive actions because recordings or similar voices can spoof speaker matching. Confirm with your local Owner PIN.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="owner-pin-input" className="block text-xs font-medium text-slate-300 mb-1.5">
              {needsInitialPin ? 'Choose a 4–6 digit Owner PIN (stored locally as SHA-256)' : 'Enter Owner PIN'}
            </label>
            <input
              id="owner-pin-input"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={8}
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, ''));
                setError('');
              }}
              placeholder="••••"
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#070a14] border border-slate-700 text-lg tracking-[0.3em] font-mono text-white text-center focus:outline-none focus:border-blue-500"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-rose-300">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setPin('');
                setError('');
                onCancel();
              }}
              className="min-h-[44px] px-4 rounded-xl border border-slate-700 text-sm text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={checking}
              className="min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-sm font-semibold text-white transition-colors"
            >
              {checking ? 'Verifying...' : needsInitialPin ? 'Save PIN & Continue' : 'Verify & Continue'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
