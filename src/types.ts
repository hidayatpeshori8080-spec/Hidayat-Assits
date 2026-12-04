export type LanguageCode = 'en' | 'ur' | 'ps';

export type NavSection = 'launcher' | 'setup' | 'ocr' | 'android' | 'continuation';

export type AssistantAction =
  | 'NONE'
  | 'OPEN_APP'
  | 'VOLUME_DOWN'
  | 'VOLUME_UP'
  | 'VOLUME_MUTE'
  | 'OPEN_CAMERA'
  | 'READ_SCREEN'
  | 'SWITCH_LANGUAGE'
  | 'NAV_BACK'
  | 'NAV_HOME'
  | 'NAV_RECENTS'
  | 'OPEN_SETTINGS'
  | 'GENERATE_CONTINUATION';

export interface AssistantResponse {
  reply: string;
  replyLanguage: LanguageCode;
  action: AssistantAction;
  target: string;
  requiresPinConfirmation: boolean;
  confirmationReason: string;
  source?: 'online-ai' | 'offline-local';
}

export interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  language: LanguageCode;
  timestamp: string;
  actionLabel?: string;
  source?: 'online-ai' | 'offline-local';
  verificationNote?: string;
}

export interface VoiceSampleFeature {
  id: string;
  phrase: string;
  recordedAt: string;
  durationMs: number;
  /** 16-band normalized acoustic spectral fingerprint computed locally via Web Audio FFT */
  spectralVector: number[];
  averageEnergy: number;
  zeroCrossingRate: number;
}

export interface OwnerVoiceProfile {
  ownerName: string;
  wakeWord: string;
  samples: VoiceSampleFeature[];
  enrolledAt: string | null;
  pinHash: string; // Stored locally as SHA-256 hash
  strictOwnerOnly: boolean;
}

export type PermissionStatus = 'granted' | 'denied' | 'prompt' | 'skipped' | 'android_manual';

export interface PermissionItemState {
  id: string;
  title: string;
  androidPermission: string;
  settingsIntent: string;
  description: string;
  required: boolean;
  platform: 'web_and_android' | 'android_only';
  status: PermissionStatus;
}

export interface OcrResult {
  quality: 'good' | 'blurry' | 'low_light' | 'no_text';
  qualityGuidance: string;
  detectedLanguage: string;
  extractedText: string;
  translatedText: string;
  isRtlSource: boolean;
}

export interface LauncherAppItem {
  id: string;
  name: string;
  urduName: string;
  pashtoName: string;
  category: string;
  accentFrom: string;
  accentTo: string;
  launchAction: string;
  sensitive?: boolean;
}
