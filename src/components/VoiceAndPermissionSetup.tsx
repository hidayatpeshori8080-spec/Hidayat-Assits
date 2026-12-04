import React, { useRef, useState } from 'react';
import {
  Check,
  KeyRound,
  Mic,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Volume2,
  AlertTriangle,
} from 'lucide-react';
import type { OwnerVoiceProfile, PermissionItemState, VoiceSampleFeature } from '../types';
import {
  computeVoiceFingerprint,
  hashPinLocally,
  verifySpeakerAgainstOwner,
  type SpeakerVerificationResult,
} from '../utils/voiceEngine';

interface VoiceAndPermissionSetupProps {
  ownerProfile: OwnerVoiceProfile;
  onUpdateOwnerProfile: (next: OwnerVoiceProfile) => void;
  permissions: PermissionItemState[];
  onUpdatePermission: (id: string, status: PermissionItemState['status']) => void;
  onRequestProtectedAction: (title: string, reason: string, action: () => void) => void;
  onSpeakGuidance: (text: string) => void;
}

const ENROLLMENT_PHRASES = (wakeWord: string) => [
  { id: 'sample-1', label: 'Sample 1 · Wake Phrase', phrase: wakeWord },
  { id: 'sample-2', label: 'Sample 2 · Urdu Command', phrase: `${wakeWord}, YouTube kholo` },
  { id: 'sample-3', label: 'Sample 3 · Screen Query', phrase: `${wakeWord}, Screen par kya likha hai?` },
];

export function VoiceAndPermissionSetup({
  ownerProfile,
  onUpdateOwnerProfile,
  permissions,
  onUpdatePermission,
  onRequestProtectedAction,
  onSpeakGuidance,
}: VoiceAndPermissionSetupProps) {
  const [recordingSlot, setRecordingSlot] = useState<string | null>(null);
  const [liveMeter, setLiveMeter] = useState(0);
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null);
  const [verifyResult, setVerifyResult] = useState<SpeakerVerificationResult | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinFeedback, setPinFeedback] = useState<string | null>(null);
  const [permMessage, setPermMessage] = useState<string | null>(null);
  const abortRecordRef = useRef<(() => void) | null>(null);

  /**
   * Captures ~2.4 seconds of live microphone audio via Web Audio API and computes
   * a 16-band normalized acoustic fingerprint locally (never uploaded).
   */
  const captureVoiceSample = async (durationMs = 2400): Promise<{
    spectralVector: number[];
    averageEnergy: number;
    zeroCrossingRate: number;
    actualDurationMs: number;
  }> => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Microphone access is not available in this browser environment.');
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const audioCtx = new AudioCtx();
    const source = audioCtx.createMediaStreamSource(stream);
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.5;
    source.connect(analyser);

    const freqData = new Uint8Array(analyser.frequencyBinCount);
    const timeData = new Uint8Array(analyser.fftSize);
    const spectralFrames: Float32Array[] = [];
    const energySamples: number[] = [];
    const zcrSamples: number[] = [];
    const startedAt = performance.now();

    return new Promise((resolve, reject) => {
      let stopped = false;

      const finish = () => {
        if (stopped) return;
        stopped = true;
        clearInterval(intervalId);
        stream.getTracks().forEach((t) => t.stop());
        audioCtx.close().catch(() => {});
        setLiveMeter(0);

        const actualDurationMs = Math.round(performance.now() - startedAt);
        const avgEnergy =
          energySamples.length > 0
            ? energySamples.reduce((a, b) => a + b, 0) / energySamples.length
            : 0;

        if (avgEnergy < 0.008) {
          reject(new Error('Audio level was too quiet. Speak clearly near the microphone and try again.'));
          return;
        }

        const fingerprint = computeVoiceFingerprint(spectralFrames, energySamples, zcrSamples);
        resolve({ ...fingerprint, actualDurationMs });
      };

      abortRecordRef.current = finish;

      const intervalId = window.setInterval(() => {
        analyser.getByteFrequencyData(freqData);
        analyser.getByteTimeDomainData(timeData);

        let sumSq = 0;
        let zcr = 0;
        let prevSign = 0;
        for (let i = 0; i < timeData.length; i++) {
          const norm = (timeData[i] - 128) / 128;
          sumSq += norm * norm;
          const sign = norm >= 0 ? 1 : -1;
          if (i > 0 && sign !== prevSign) zcr++;
          prevSign = sign;
        }
        const rms = Math.sqrt(sumSq / timeData.length);
        setLiveMeter(Math.min(1, rms * 4.5));

        if (rms > 0.012) {
          const frame = new Float32Array(freqData.length);
          for (let i = 0; i < freqData.length; i++) {
            frame[i] = freqData[i] / 255;
          }
          spectralFrames.push(frame);
          energySamples.push(rms);
          zcrSamples.push(zcr / timeData.length);
        }

        if (performance.now() - startedAt >= durationMs) {
          finish();
        }
      }, 60);
    });
  };

  const handleRecordEnrollmentSample = async (slotId: string, phrase: string) => {
    if (recordingSlot) {
      abortRecordRef.current?.();
      return;
    }
    setVoiceMessage(`Recording "${phrase}" — speak clearly for 2.4 seconds...`);
    setRecordingSlot(slotId);
    try {
      const captured = await captureVoiceSample(2400);
      const nextSample: VoiceSampleFeature = {
        id: slotId,
        phrase,
        recordedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        durationMs: captured.actualDurationMs,
        spectralVector: captured.spectralVector,
        averageEnergy: captured.averageEnergy,
        zeroCrossingRate: captured.zeroCrossingRate,
      };

      const filtered = ownerProfile.samples.filter((s) => s.id !== slotId);
      const updatedSamples = [...filtered, nextSample];
      onUpdateOwnerProfile({
        ...ownerProfile,
        samples: updatedSamples,
        enrolledAt: updatedSamples.length >= 3 ? new Date().toISOString() : ownerProfile.enrolledAt,
      });
      onUpdatePermission('microphone', 'granted');
      setVoiceMessage(`Saved "${phrase}" locally (${updatedSamples.length}/3 samples enrolled).`);
    } catch (err) {
      setVoiceMessage(err instanceof Error ? err.message : 'Unable to capture microphone sample.');
    } finally {
      setRecordingSlot(null);
    }
  };

  const handleVerifyLiveVoice = async () => {
    if (recordingSlot) return;
    setVoiceMessage(`Say "${ownerProfile.wakeWord}" now to test speaker verification...`);
    setRecordingSlot('verify-test');
    setVerifyResult(null);
    try {
      const captured = await captureVoiceSample(2300);
      const result = verifySpeakerAgainstOwner(captured, ownerProfile.samples);
      setVerifyResult(result);
      setVoiceMessage(result.note);
    } catch (err) {
      setVoiceMessage(err instanceof Error ? err.message : 'Microphone test failed.');
    } finally {
      setRecordingSlot(null);
    }
  };

  const handleReEnroll = () => {
    onRequestProtectedAction(
      'Reset Owner Voice Enrollment',
      'Clearing your enrolled voice templates requires Owner PIN verification so another person cannot overwrite your profile.',
      () => {
        onUpdateOwnerProfile({
          ...ownerProfile,
          samples: [],
          enrolledAt: null,
        });
        setVerifyResult(null);
        setVoiceMessage('Voice templates cleared. Record 3 new samples below.');
      },
    );
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pinInput.trim();
    if (cleaned.length < 4) {
      setPinFeedback('PIN must be 4 to 8 numeric digits.');
      return;
    }
    const saveAction = async () => {
      const hash = await hashPinLocally(cleaned);
      onUpdateOwnerProfile({ ...ownerProfile, pinHash: hash });
      setPinInput('');
      setPinFeedback('Owner PIN saved locally using SHA-256.');
    };

    if (ownerProfile.pinHash) {
      onRequestProtectedAction(
        'Change Owner PIN',
        'Confirm your current Owner PIN before setting a new one.',
        () => {
          void saveAction();
        },
      );
    } else {
      await saveAction();
    }
  };

  const handleEnablePermission = async (item: PermissionItemState) => {
    setPermMessage(null);
    if (item.id === 'microphone') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
        onUpdatePermission('microphone', 'granted');
        setPermMessage('Microphone permission verified and granted in this browser.');
      } catch {
        onUpdatePermission('microphone', 'denied');
        setPermMessage('Microphone permission was blocked. Enable microphone access in browser site settings and retry.');
      }
      return;
    }

    if (item.id === 'camera') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        stream.getTracks().forEach((t) => t.stop());
        onUpdatePermission('camera', 'granted');
        setPermMessage('Camera permission verified and granted for OCR scanning.');
      } catch {
        onUpdatePermission('camera', 'denied');
        setPermMessage('Camera permission was blocked or no camera is attached. You can still upload images in Camera OCR.');
      }
      return;
    }

    if (item.id === 'notifications') {
      if (typeof Notification === 'undefined') {
        setPermMessage('Notifications API is not available in this embedded browser frame.');
        return;
      }
      try {
        const res = await Notification.requestPermission();
        onUpdatePermission('notifications', res === 'granted' ? 'granted' : 'denied');
        setPermMessage(
          res === 'granted'
            ? 'Notifications enabled.'
            : 'Notification permission was not granted. You may skip this optional step.',
        );
      } catch {
        setPermMessage('Browser blocked notification prompts inside this frame.');
      }
      return;
    }

    // Android-only system permissions cannot be silently granted from Web or even from Android code
    setPermMessage(
      `${item.title} requires manual user confirmation in Android Settings (${item.settingsIntent}). Export the Android Kotlin project to run this guided Settings intent on a physical Android phone.`,
    );
  };

  const statusText = (status: PermissionItemState['status']) => {
    switch (status) {
      case 'granted':
        return { label: 'Granted & Verified', tone: 'text-emerald-400' };
      case 'denied':
        return { label: 'Denied — Check Settings', tone: 'text-rose-400' };
      case 'skipped':
        return { label: 'Skipped (Optional)', tone: 'text-slate-400' };
      case 'android_manual':
        return { label: 'Android Settings Required', tone: 'text-amber-300' };
      default:
        return { label: 'Not Configured', tone: 'text-slate-400' };
    }
  };

  const phrases = ENROLLMENT_PHRASES(ownerProfile.wakeWord);
  const completedPermissions = permissions.filter((p) => p.status === 'granted' || p.status === 'skipped').length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT COLUMN: Owner Voice Enrollment, Verification & Local PIN */}
      <section className="lg:col-span-6 rounded-3xl border border-slate-800/90 bg-[#0d1222] p-5 sm:p-6 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-white">
              Owner Voice Enrollment
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Enroll 3 voice samples locally so Hidayat AI prioritizes your voice and prompts for PIN when another speaker is detected.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onSpeakGuidance(
                `Voice setup. Record three short samples saying ${ownerProfile.wakeWord}. Your voice template stays locally on this device.`,
              )
            }
            aria-label="Speak setup guidance aloud"
            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-700 bg-[#080c18] text-slate-200 hover:bg-slate-800 flex items-center justify-center shrink-0"
          >
            <Volume2 className="w-4 h-4" />
          </button>
        </div>

        {/* Owner Name & Configurable Wake Word */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="block text-xs font-medium text-slate-300 mb-1.5">Owner Name</span>
            <input
              type="text"
              value={ownerProfile.ownerName}
              onChange={(e) =>
                onUpdateOwnerProfile({ ...ownerProfile, ownerName: e.target.value })
              }
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#070a14] border border-slate-700/80 text-sm text-white focus:outline-none focus:border-blue-500"
            />
          </label>
          <label className="block">
            <span className="block text-xs font-medium text-slate-300 mb-1.5">Wake Word</span>
            <input
              type="text"
              value={ownerProfile.wakeWord}
              onChange={(e) =>
                onUpdateOwnerProfile({ ...ownerProfile, wakeWord: e.target.value || 'Hey Hidayat' })
              }
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#070a14] border border-slate-700/80 text-sm text-white focus:outline-none focus:border-blue-500"
            />
          </label>
        </div>

        {/* 3 Real Enrollment Samples */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Voice Samples ({ownerProfile.samples.length}/3)</h2>
            {ownerProfile.samples.length > 0 && (
              <button
                type="button"
                onClick={handleReEnroll}
                className="min-h-[36px] px-3 rounded-lg text-xs text-slate-300 hover:text-white hover:bg-slate-800 flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Re-enroll Voice
              </button>
            )}
          </div>

          {phrases.map((slot) => {
            const existing = ownerProfile.samples.find((s) => s.id === slot.id);
            const isRecordingThis = recordingSlot === slot.id;
            return (
              <div
                key={slot.id}
                className="rounded-2xl border border-slate-800 bg-[#080c18] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs text-slate-400">
                    <span>{slot.label}</span>
                    {existing && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="text-emerald-400">Enrolled at {existing.recordedAt}</span>
                      </>
                    )}
                  </p>
                  <p className="text-sm font-medium text-white mt-0.5 truncate">
                    “{slot.phrase}”
                  </p>
                </div>

                <button
                  type="button"
                  disabled={Boolean(recordingSlot && !isRecordingThis)}
                  onClick={() => handleRecordEnrollmentSample(slot.id, slot.phrase)}
                  className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                    isRecordingThis
                      ? 'bg-violet-600 text-white'
                      : existing
                        ? 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                        : 'bg-blue-600 hover:bg-blue-500 text-white'
                  } disabled:opacity-40`}
                >
                  {isRecordingThis ? (
                    'Recording...'
                  ) : existing ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" />
                      Re-record
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4" />
                      Record Sample
                    </>
                  )}
                </button>
              </div>
            );
          })}

          {recordingSlot && (
            <div className="space-y-1.5 pt-1">
              <div className="flex justify-between text-xs text-slate-400">
                <span>Live Microphone Input</span>
                <span className="font-mono tabular-nums">{Math.round(liveMeter * 100)}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-blue-500 to-violet-500 transition-transform duration-75 origin-left"
                  style={{ transform: `scaleX(${Math.max(0.05, liveMeter)})` }}
                />
              </div>
            </div>
          )}

          {voiceMessage && (
            <p className="text-xs text-blue-200 bg-blue-950/35 border border-blue-500/30 rounded-xl px-3.5 py-2.5">
              {voiceMessage}
            </p>
          )}

          {/* Live Speaker Verification Test */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80">
            <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={ownerProfile.strictOwnerOnly}
                onChange={(e) =>
                  onUpdateOwnerProfile({ ...ownerProfile, strictOwnerOnly: e.target.checked })
                }
                className="w-4 h-4 accent-blue-600 rounded"
              />
              <span>Require PIN whenever speaker match is uncertain</span>
            </label>

            <button
              type="button"
              disabled={ownerProfile.samples.length === 0 || Boolean(recordingSlot)}
              onClick={handleVerifyLiveVoice}
              className="min-h-[44px] px-4 rounded-xl border border-blue-500/40 bg-blue-600/20 hover:bg-blue-600/30 disabled:opacity-40 text-xs font-semibold text-blue-100 flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4" />
              Test Speaker Verification
            </button>
          </div>

          {verifyResult && (
            <div className="rounded-xl border border-slate-700/80 bg-[#080c18] p-3.5 text-xs space-y-1">
              <p className="font-medium text-white">
                Verification Result: {verifyResult.status.toUpperCase()} · Cosine Match{' '}
                <span className="font-mono tabular-nums">{Math.round(verifyResult.similarity * 100)}%</span>
              </p>
              <p className="text-slate-400">{verifyResult.note}</p>
            </div>
          )}
        </div>

        {/* Local Owner PIN for Sensitive Actions */}
        <form onSubmit={handleSavePin} className="pt-4 border-t border-slate-800/80 space-y-3">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-violet-400" />
            <h2 className="text-sm font-semibold text-white">
              Owner PIN for Sensitive Actions
            </h2>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Voice matching is never foolproof—recordings, imitation, or similar voices can fool acoustic models. Set a local PIN here (Android uses BiometricPrompt + Device Credential) to guard sensitive settings and destructive actions. Lock screen bypass is strictly prohibited.
          </p>
          <div className="flex items-center gap-2">
            <input
              type="password"
              inputMode="numeric"
              maxLength={8}
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value.replace(/\D/g, ''));
                setPinFeedback(null);
              }}
              placeholder={ownerProfile.pinHash ? 'Enter new 4–6 digit PIN' : 'Create 4–6 digit Owner PIN'}
              className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#070a14] border border-slate-700/80 text-sm text-white font-mono focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              {ownerProfile.pinHash ? 'Update PIN' : 'Save PIN'}
            </button>
          </div>
          {pinFeedback && <p className="text-xs text-emerald-400">{pinFeedback}</p>}
        </form>
      </section>

      {/* RIGHT COLUMN: Guided First-Time Permission Setup Wizard */}
      <section className="lg:col-span-6 rounded-3xl border border-slate-800/90 bg-[#0d1222] p-5 sm:p-6 space-y-5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl sm:text-2xl font-semibold text-white">
              Permission Setup Wizard
            </h2>
            <span className="text-xs text-slate-400 tabular-nums whitespace-nowrap">
              {completedPermissions}/{permissions.length} configured
            </span>
          </div>
          <p className="text-sm text-slate-400 mt-1">
            Each permission explains why Hidayat AI needs it and never claims to silently bypass Android Settings. Progress is saved automatically.
          </p>
        </div>

        {permMessage && (
          <div className="rounded-xl border border-amber-500/35 bg-amber-950/30 px-4 py-3 text-xs text-amber-100 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>{permMessage}</span>
          </div>
        )}

        <div className="divide-y divide-slate-800/80">
          {permissions.map((perm) => {
            const st = statusText(perm.status);
            return (
              <div key={perm.id} className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-white">{perm.title}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      <span className={st.tone}>{st.label}</span>
                      <span className="mx-1.5 text-slate-600" aria-hidden="true">·</span>
                      <span>{perm.required ? 'Required' : 'Optional'}</span>
                      <span className="mx-1.5 text-slate-600" aria-hidden="true">·</span>
                      <span className="font-mono text-[11px] text-slate-500">{perm.androidPermission}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!perm.required && perm.status !== 'granted' && perm.status !== 'skipped' && (
                      <button
                        type="button"
                        onClick={() => onUpdatePermission(perm.id, 'skipped')}
                        className="min-h-[40px] px-3 rounded-xl border border-slate-700 text-xs text-slate-300 hover:text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
                      >
                        Skip
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleEnablePermission(perm)}
                      className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                        perm.status === 'granted'
                          ? 'bg-slate-800 text-emerald-300 hover:bg-slate-700'
                          : perm.platform === 'android_only'
                            ? 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700'
                            : 'bg-blue-600 hover:bg-blue-500 text-white'
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      {perm.status === 'granted'
                        ? 'Re-verify'
                        : perm.platform === 'android_only'
                          ? 'Settings Guide'
                          : 'Enable'}
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{perm.description}</p>
                <p className="text-[11px] font-mono text-slate-500 truncate">
                  Android Settings Intent: {perm.settingsIntent}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
