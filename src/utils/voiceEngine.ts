import type { AssistantResponse, LanguageCode, VoiceSampleFeature } from '../types';

/**
 * Local SHA-256 PIN hashing via Web Crypto API (never transmitted off-device).
 */
export async function hashPinLocally(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`hidayat-local-salt::${pin.trim()}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Computes a 16-band normalized acoustic spectral fingerprint from real microphone audio frames.
 * Note: Acoustic voiceprint comparison provides convenience owner-focus, not cryptographic security.
 */
export function computeVoiceFingerprint(
  spectralFrames: Float32Array[],
  energySamples: number[],
  zcrSamples: number[],
): { spectralVector: number[]; averageEnergy: number; zeroCrossingRate: number } {
  const numBands = 16;
  const bandSums = new Array<number>(numBands).fill(0);

  if (spectralFrames.length > 0) {
    for (const frame of spectralFrames) {
      const usableBins = Math.min(frame.length, 256); // Focus on human speech formants (~80Hz - 5.5kHz)
      const binsPerBand = Math.max(1, Math.floor(usableBins / numBands));
      for (let b = 0; b < numBands; b++) {
        let sum = 0;
        const start = b * binsPerBand;
        const end = Math.min(usableBins, start + binsPerBand);
        for (let i = start; i < end; i++) {
          sum += frame[i];
        }
        bandSums[b] += sum / Math.max(1, end - start);
      }
    }
  }

  // L2-normalize the 16-band vector
  const avgBands = bandSums.map((v) => v / Math.max(1, spectralFrames.length));
  const norm = Math.sqrt(avgBands.reduce((acc, v) => acc + v * v, 0)) || 1;
  const spectralVector = avgBands.map((v) => Number((v / norm).toFixed(5)));

  const averageEnergy =
    energySamples.length > 0
      ? Number((energySamples.reduce((a, b) => a + b, 0) / energySamples.length).toFixed(4))
      : 0;

  const zeroCrossingRate =
    zcrSamples.length > 0
      ? Number((zcrSamples.reduce((a, b) => a + b, 0) / zcrSamples.length).toFixed(4))
      : 0;

  return { spectralVector, averageEnergy, zeroCrossingRate };
}

export interface SpeakerVerificationResult {
  status: 'matched' | 'uncertain' | 'mismatch' | 'not_enrolled';
  similarity: number;
  note: string;
}

export function verifySpeakerAgainstOwner(
  liveFeature: { spectralVector: number[]; zeroCrossingRate: number } | null,
  ownerSamples: VoiceSampleFeature[],
): SpeakerVerificationResult {
  if (ownerSamples.length === 0) {
    return {
      status: 'not_enrolled',
      similarity: 0,
      note: 'No owner voice enrolled yet. Complete Voice Enrollment in Setup.',
    };
  }
  if (!liveFeature || liveFeature.spectralVector.every((v) => v === 0)) {
    return {
      status: 'uncertain',
      similarity: 0,
      note: 'No acoustic sample captured for this input (typed or silent). Sensitive actions require PIN.',
    };
  }

  // Compute centroid of owner samples
  const dim = liveFeature.spectralVector.length;
  const centroid = new Array<number>(dim).fill(0);
  let meanZcr = 0;

  for (const s of ownerSamples) {
    for (let i = 0; i < dim; i++) {
      centroid[i] += s.spectralVector[i] ?? 0;
    }
    meanZcr += s.zeroCrossingRate;
  }
  const centroidNorm = Math.sqrt(centroid.reduce((a, v) => a + v * v, 0)) || 1;
  const normCentroid = centroid.map((v) => v / centroidNorm);
  meanZcr /= ownerSamples.length;

  let dot = 0;
  for (let i = 0; i < dim; i++) {
    dot += liveFeature.spectralVector[i] * normCentroid[i];
  }
  const zcrPenalty = Math.min(0.12, Math.abs(liveFeature.zeroCrossingRate - meanZcr) * 0.5);
  const similarity = Math.max(0, Math.min(1, Number((dot - zcrPenalty).toFixed(3))));

  if (similarity >= 0.86) {
    return {
      status: 'matched',
      similarity,
      note: 'Owner voice pattern matched locally. Sensitive actions still require PIN.',
    };
  }
  if (similarity >= 0.72) {
    return {
      status: 'uncertain',
      similarity,
      note: 'Speaker match is uncertain. Additional PIN authentication requested for owner commands.',
    };
  }
  return {
    status: 'mismatch',
    similarity,
    note: 'Voice did not match the enrolled owner profile. Owner-only commands blocked until PIN verified.',
  };
}

/**
 * Offline multilingual basic command router for English, Urdu (script + Roman), and Pashto (script + Roman).
 * Runs with zero network calls when offline mode is enabled or connectivity drops.
 */
export function parseOfflineCommand(
  rawInput: string,
  currentLang: LanguageCode,
  screenSummary: string,
): AssistantResponse {
  const text = rawInput.trim();
  const lower = text.toLowerCase();

  // Language switch commands
  if (
    lower.includes('urdu mein') ||
    lower.includes('in urdu') ||
    text.includes('اردو')
  ) {
    return {
      reply: 'جی بالکل، اب میں آپ سے اردو میں بات کروں گا۔',
      replyLanguage: 'ur',
      action: 'SWITCH_LANGUAGE',
      target: 'ur',
      requiresPinConfirmation: false,
      confirmationReason: '',
      source: 'offline-local',
    };
  }
  if (
    lower.includes('pashto') ||
    lower.includes('pakhto') ||
    text.includes('پښتو')
  ) {
    return {
      reply: 'سمه ده، اوس به زه له تاسو سره په پښتو کې خبرې کوم.',
      replyLanguage: 'ps',
      action: 'SWITCH_LANGUAGE',
      target: 'ps',
      requiresPinConfirmation: false,
      confirmationReason: '',
      source: 'offline-local',
    };
  }
  if (lower.includes('english') || lower.includes('angrezi') || text.includes('انگریزی')) {
    return {
      reply: 'Switched to English. How can I assist you?',
      replyLanguage: 'en',
      action: 'SWITCH_LANGUAGE',
      target: 'en',
      requiresPinConfirmation: false,
      confirmationReason: '',
      source: 'offline-local',
    };
  }

  // Camera OCR
  if (
    lower.includes('camera') ||
    lower.includes('ocr') ||
    lower.includes('scan') ||
    text.includes('کیمرہ') ||
    text.includes('کیمره')
  ) {
    const replies: Record<LanguageCode, string> = {
      en: 'Opening Camera OCR and Translation.',
      ur: 'کیمرہ اور ٹیکسٹ ترجمہ کھول رہا ہوں۔',
      ps: 'کیمره او د متن ژباړه خلاصوم.',
    };
    return {
      reply: replies[currentLang],
      replyLanguage: currentLang,
      action: 'OPEN_CAMERA',
      target: 'camera',
      requiresPinConfirmation: false,
      confirmationReason: '',
      source: 'offline-local',
    };
  }

  // Read screen / blind accessibility
  if (
    lower.includes('screen') ||
    lower.includes('kya likha') ||
    lower.includes('read') ||
    text.includes('اسکرین') ||
    text.includes('سکرین')
  ) {
    const replies: Record<LanguageCode, string> = {
      en: `Here is what is visible on your screen: ${screenSummary}`,
      ur: `اسکرین پر یہ موجود ہے: ${screenSummary}`,
      ps: `په سکرین دا شیان لیدل کېږي: ${screenSummary}`,
    };
    return {
      reply: replies[currentLang],
      replyLanguage: currentLang,
      action: 'READ_SCREEN',
      target: 'screen',
      requiresPinConfirmation: false,
      confirmationReason: '',
      source: 'offline-local',
    };
  }

  // Volume controls
  if (
    lower.includes('volume kam') ||
    lower.includes('volume down') ||
    lower.includes('awaz kam') ||
    lower.includes('quieter') ||
    text.includes('آواز کم') ||
    text.includes('غږ کم')
  ) {
    const replies: Record<LanguageCode, string> = {
      en: 'Lowering assistant volume.',
      ur: 'آواز کم کر رہا ہوں۔',
      ps: 'غږ کموم.',
    };
    return {
      reply: replies[currentLang],
      replyLanguage: currentLang,
      action: 'VOLUME_DOWN',
      target: 'volume',
      requiresPinConfirmation: false,
      confirmationReason: '',
      source: 'offline-local',
    };
  }

  if (
    lower.includes('volume zyada') ||
    lower.includes('volume up') ||
    lower.includes('awaz barhao') ||
    lower.includes('louder') ||
    text.includes('آواز زیادہ') ||
    text.includes('غږ زیات')
  ) {
    const replies: Record<LanguageCode, string> = {
      en: 'Increasing assistant volume.',
      ur: 'آواز بڑھا رہا ہوں۔',
      ps: 'غږ زیاتوم.',
    };
    return {
      reply: replies[currentLang],
      replyLanguage: currentLang,
      action: 'VOLUME_UP',
      target: 'volume',
      requiresPinConfirmation: false,
      confirmationReason: '',
      source: 'offline-local',
    };
  }

  // App launches
  const appKeywords: Array<{ id: string; label: string; patterns: string[]; sensitive?: boolean }> = [
    { id: 'youtube', label: 'YouTube', patterns: ['youtube', 'یوٹیوب', 'یوټیوب'] },
    { id: 'whatsapp', label: 'WhatsApp', patterns: ['whatsapp', 'واٹس ایپ', 'واټس اپ'] },
    { id: 'phone', label: 'Phone', patterns: ['phone', 'dialer', 'call', 'فون'] },
    { id: 'messages', label: 'Messages', patterns: ['messages', 'sms', 'پیغام'], sensitive: true },
    { id: 'maps', label: 'Maps', patterns: ['maps', 'map', 'نقشہ'] },
    { id: 'browser', label: 'Browser', patterns: ['browser', 'chrome', 'انٹرنیٹ'] },
    { id: 'notes', label: 'Notes', patterns: ['notes', 'note', 'نوٹس'] },
    { id: 'settings', label: 'Settings', patterns: ['settings', 'setting', 'ترتیبات'], sensitive: true },
  ];

  for (const app of appKeywords) {
    if (app.patterns.some((p) => lower.includes(p) || text.includes(p))) {
      const replies: Record<LanguageCode, string> = {
        en: app.sensitive
          ? `${app.label} is protected. Please verify with your Owner PIN before proceeding.`
          : `Opening ${app.label}.`,
        ur: app.sensitive
          ? `${app.label} محفوظ ہے۔ جاری رکھنے کے لیے مالک کا PIN درج کریں۔`
          : `${app.label} کھول رہا ہوں۔`,
        ps: app.sensitive
          ? `${app.label} خوندي دی. د دوام لپاره د مالک PIN ولیکئ.`
          : `${app.label} خلاصوم.`,
      };
      return {
        reply: replies[currentLang],
        replyLanguage: currentLang,
        action: app.id === 'settings' ? 'OPEN_SETTINGS' : 'OPEN_APP',
        target: app.id,
        requiresPinConfirmation: Boolean(app.sensitive),
        confirmationReason: app.sensitive
          ? `Accessing ${app.label} requires Owner PIN confirmation.`
          : '',
        source: 'offline-local',
      };
    }
  }

  // Navigation gestures
  if (lower.includes('back') || lower.includes('wapas') || text.includes('واپس')) {
    return {
      reply: currentLang === 'ur' ? 'پیچھے جا رہا ہوں۔' : currentLang === 'ps' ? 'شاته ځم.' : 'Navigating back.',
      replyLanguage: currentLang,
      action: 'NAV_BACK',
      target: 'back',
      requiresPinConfirmation: false,
      confirmationReason: '',
      source: 'offline-local',
    };
  }
  if (lower.includes('home') || lower.includes('launcher') || text.includes('ہوم')) {
    return {
      reply: currentLang === 'ur' ? 'ہوم اسکرین پر واپس آ رہا ہوں۔' : currentLang === 'ps' ? 'کور سکرین ته ځم.' : 'Returning to Launcher Home.',
      replyLanguage: currentLang,
      action: 'NAV_HOME',
      target: 'home',
      requiresPinConfirmation: false,
      confirmationReason: '',
      source: 'offline-local',
    };
  }
  if (lower.includes('continuation') || lower.includes('prompt')) {
    return {
      reply: 'Opening the New Chat Continuation Prompt generator.',
      replyLanguage: currentLang,
      action: 'GENERATE_CONTINUATION',
      target: 'continuation',
      requiresPinConfirmation: false,
      confirmationReason: '',
      source: 'offline-local',
    };
  }

  // Default offline fallback message
  const fallback: Record<LanguageCode, string> = {
    en: 'Offline mode supports opening apps, volume control, Camera OCR, language switching, and screen reading. Connect to Online AI mode for general questions.',
    ur: 'آف لائن موڈ میں ایپس کھولنا، آواز کم زیادہ کرنا، کیمرہ، زبان بدلنا اور اسکرین پڑھنا دستیاب ہے۔ عام سوالات کے لیے آن لائن AI موڈ استعمال کریں۔',
    ps: 'په آفلاین حالت کې ایپ خلاصول، غږ کمول، کیمره، ژبه بدلول او سکرین لوستل کار کوي. د نورو پوښتنو لپاره آنلاین حالت فعال کړئ.',
  };

  return {
    reply: fallback[currentLang],
    replyLanguage: currentLang,
    action: 'NONE',
    target: '',
    requiresPinConfirmation: false,
    confirmationReason: '',
    source: 'offline-local',
  };
}

/**
 * Natural browser Text-to-Speech with adjustable speed, volume, and Urdu/Pashto/English voice matching.
 */
export function speakText(
  text: string,
  language: LanguageCode,
  rate = 1.0,
  volume = 0.9,
  onStart?: () => void,
  onEnd?: () => void,
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
    onEnd?.();
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = Math.max(0.6, Math.min(1.8, rate));
  utterance.volume = Math.max(0.05, Math.min(1.0, volume));

  const langPrefs: Record<LanguageCode, string[]> = {
    ur: ['ur-PK', 'ur-IN', 'ur', 'hi-IN', 'ar-SA'],
    ps: ['ps-AF', 'ps-PK', 'ps', 'ur-PK', 'fa-IR', 'ar-SA'],
    en: ['en-US', 'en-GB', 'en'],
  };

  const voices = window.speechSynthesis.getVoices();
  const preferredTags = langPrefs[language];
  let matchedVoice: SpeechSynthesisVoice | undefined;

  for (const tag of preferredTags) {
    matchedVoice = voices.find((v) => v.lang.toLowerCase().startsWith(tag.toLowerCase()));
    if (matchedVoice) break;
  }

  if (matchedVoice) {
    utterance.voice = matchedVoice;
    utterance.lang = matchedVoice.lang;
  } else {
    utterance.lang = preferredTags[0];
  }

  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();

  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
