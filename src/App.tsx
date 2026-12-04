import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Code2,
  FileText,
  Home,
  Mic,
  ShieldCheck,
  Square,
} from 'lucide-react';
import type {
  AssistantResponse,
  ChatTurn,
  LanguageCode,
  LauncherAppItem,
  NavSection,
  OwnerVoiceProfile,
  PermissionItemState,
} from './types';
import type { OrbState } from './components/AiOrbCanvas';
import { FloatingAssistantBubble } from './components/FloatingAssistantBubble';
import { LAUNCHER_APPS, LauncherHomeView } from './components/LauncherHomeView';
import { VoiceAndPermissionSetup } from './components/VoiceAndPermissionSetup';
import { CameraOcrView } from './components/CameraOcrView';
import { AndroidProjectStudio } from './components/AndroidProjectStudio';
import { ContinuationPromptView } from './components/ContinuationPromptView';
import { PinConfirmModal } from './components/PinConfirmModal';
import {
  computeVoiceFingerprint,
  parseOfflineCommand,
  speakText,
  stopSpeaking,
  verifySpeakerAgainstOwner,
} from './utils/voiceEngine';

const PROFILE_KEY = 'hidayat_owner_profile_v1';
const PERMS_KEY = 'hidayat_permissions_v1';
const PREFS_KEY = 'hidayat_prefs_v1';

const DEFAULT_PROFILE: OwnerVoiceProfile = {
  ownerName: 'Owner',
  wakeWord: 'Hey Hidayat',
  samples: [],
  enrolledAt: null,
  pinHash: '',
  strictOwnerOnly: true,
};

const DEFAULT_PERMISSIONS: PermissionItemState[] = [
  {
    id: 'microphone',
    title: 'Microphone Access',
    androidPermission: 'RECORD_AUDIO',
    settingsIntent: 'ActivityCompat.requestPermissions(RECORD_AUDIO)',
    description:
      'Required for owner voice enrollment, wake-word activation ("Hey Hidayat"), and multilingual Urdu, Pashto, and English voice commands.',
    required: true,
    platform: 'web_and_android',
    status: 'prompt',
  },
  {
    id: 'camera',
    title: 'Camera Access',
    androidPermission: 'CAMERA',
    settingsIntent: 'ActivityCompat.requestPermissions(CAMERA)',
    description:
      'Used on demand when you open Camera OCR & Translation to scan and read printed or handwritten English, Urdu, and Pashto text.',
    required: false,
    platform: 'web_and_android',
    status: 'prompt',
  },
  {
    id: 'notifications',
    title: 'Notifications',
    androidPermission: 'POST_NOTIFICATIONS',
    settingsIntent: 'Settings.ACTION_APP_NOTIFICATION_SETTINGS',
    description:
      'Displays the transparent ongoing listening indicator whenever the foreground voice assistant service is active.',
    required: false,
    platform: 'web_and_android',
    status: 'prompt',
  },
  {
    id: 'accessibility',
    title: 'Accessibility Service',
    androidPermission: 'BIND_ACCESSIBILITY_SERVICE',
    settingsIntent: 'Settings.ACTION_ACCESSIBILITY_SETTINGS',
    description:
      'Enables permitted screen reading for blind and low-vision users, Back/Home/Recents navigation, and interacting with accessible buttons. Must be turned on manually by the user in Android Settings.',
    required: true,
    platform: 'android_only',
    status: 'android_manual',
  },
  {
    id: 'live_wallpaper',
    title: 'AI Orb Live Wallpaper (Behind Original Icons)',
    androidPermission: 'BIND_WALLPAPER',
    settingsIntent: 'WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER',
    description:
      'Places the animated deep-blue and purple AI Orb directly behind your phone’s original home-screen icons without replacing your stock launcher. Tap Set Wallpaper once, then close the Hidayat AI app.',
    required: true,
    platform: 'android_only',
    status: 'android_manual',
  },
  {
    id: 'overlay',
    title: 'Display Over Other Apps',
    androidPermission: 'SYSTEM_ALERT_WINDOW',
    settingsIntent: 'Settings.ACTION_MANAGE_OVERLAY_PERMISSION',
    description:
      'Permits the smaller movable blue-purple Floating Assistant Bubble to remain reachable over supported apps. Never used to bypass lock screens or appear behind another launcher.',
    required: false,
    platform: 'android_only',
    status: 'android_manual',
  },
  {
    id: 'foreground_service',
    title: 'Foreground Microphone Service',
    androidPermission: 'FOREGROUND_SERVICE_MICROPHONE',
    settingsIntent: 'Manifest foregroundServiceType="microphone"',
    description:
      'Allows Android 14+ foreground voice activation with a visible notification so there is zero hidden recording.',
    required: true,
    platform: 'android_only',
    status: 'android_manual',
  },
  {
    id: 'battery',
    title: 'Battery Optimization Exemption',
    androidPermission: 'REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
    settingsIntent: 'Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS',
    description:
      'Reduces background suspension when the user enables hands-free wake word. OEM battery savers or force-stop may still pause listening on some devices.',
    required: false,
    platform: 'android_only',
    status: 'android_manual',
  },
];

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

function loadArray<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length === fallback.length ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function nowTime(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function App() {
  const [activeNav, setActiveNav] = useState<NavSection>('launcher');
  const [navHistory, setNavHistory] = useState<NavSection[]>(['launcher']);

  const [ownerProfile, setOwnerProfile] = useState<OwnerVoiceProfile>(() =>
    loadJson(PROFILE_KEY, DEFAULT_PROFILE),
  );
  const [permissions, setPermissions] = useState<PermissionItemState[]>(() =>
    loadArray(PERMS_KEY, DEFAULT_PERMISSIONS),
  );

  const initialPrefs = loadJson(PREFS_KEY, {
    language: 'ur' as LanguageCode,
    speechRate: 0.96,
    volume: 0.9,
    orbIdleDimness: 0.38,
    offlineMode: false,
    floatingBubbleEnabled: true,
    lowPowerMode: true,
    a11yLargeMode: false,
  });

  const [language, setLanguage] = useState<LanguageCode>(initialPrefs.language);
  const [speechRate, setSpeechRate] = useState<number>(initialPrefs.speechRate);
  const [volume, setVolume] = useState<number>(initialPrefs.volume);
  const [orbIdleDimness, setOrbIdleDimness] = useState<number>(initialPrefs.orbIdleDimness);
  const [offlineMode, setOfflineMode] = useState<boolean>(initialPrefs.offlineMode);
  const [floatingBubbleEnabled, setFloatingBubbleEnabled] = useState<boolean>(
    initialPrefs.floatingBubbleEnabled,
  );
  const [lowPowerMode, setLowPowerMode] = useState<boolean>(initialPrefs.lowPowerMode);
  const [a11yLargeMode, setA11yLargeMode] = useState<boolean>(initialPrefs.a11yLargeMode);

  const [orbState, setOrbState] = useState<OrbState>('idle');
  const [audioLevel, setAudioLevel] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [transcriptPreview, setTranscriptPreview] = useState('');
  const [lastVerificationNote, setLastVerificationNote] = useState(
    'Silent dimmed standby active. Double-tap the center AI Orb to hear Hidayat greet you and listen.',
  );
  const [activeAppId, setActiveAppId] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [chatTurns, setChatTurns] = useState<ChatTurn[]>([
    {
      id: 'welcome-1',
      role: 'assistant',
      text: 'ہیلو، میں ہدایت ہوں۔ درمیان میں اس گولے پر دو دفعہ جلدی سے کلک کریں تو میں آپ کی آواز سن کر موبائل کنٹرول کروں گا۔ (Select Urdu, Pashto, or English anytime.)',
      language: 'ur',
      timestamp: nowTime(),
    },
  ]);

  // PIN confirmation gate state
  const [pendingPinAction, setPendingPinAction] = useState<{
    title: string;
    reason: string;
    onConfirm: () => void;
  } | null>(null);

  // Live audio / speech recognition refs
  const listeningRef = useRef(false);
  const stopListenCleanupRef = useRef<(() => void) | null>(null);
  const chatTurnsRef = useRef(chatTurns);
  chatTurnsRef.current = chatTurns;

  // Persist user profile, permissions, and preferences
  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(ownerProfile));
    } catch {
      // Ignore storage quota issues
    }
  }, [ownerProfile]);

  useEffect(() => {
    try {
      localStorage.setItem(PERMS_KEY, JSON.stringify(permissions));
    } catch {
      // Ignore storage quota issues
    }
  }, [permissions]);

  useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({
          language,
          speechRate,
          volume,
          orbIdleDimness,
          offlineMode,
          floatingBubbleEnabled,
          lowPowerMode,
          a11yLargeMode,
        }),
      );
    } catch {
      // Ignore storage quota issues
    }
  }, [
    language,
    speechRate,
    volume,
    orbIdleDimness,
    offlineMode,
    floatingBubbleEnabled,
    lowPowerMode,
    a11yLargeMode,
  ]);

  const navigateTo = useCallback((next: NavSection) => {
    setActiveNav(next);
    setNavHistory((prev) => (prev[prev.length - 1] === next ? prev : [...prev.slice(-8), next]));
  }, []);

  const updatePermission = useCallback((id: string, status: PermissionItemState['status']) => {
    setPermissions((prev) => prev.map((p) => (p.id === id ? { ...p, status } : p)));
  }, []);

  const speakResponse = useCallback(
    (text: string, lang: LanguageCode) => {
      speakText(
        text,
        lang,
        speechRate,
        volume,
        () => {
          setIsSpeaking(true);
          setOrbState('speaking');
        },
        () => {
          setIsSpeaking(false);
          setOrbState((prev) => (prev === 'speaking' ? 'idle' : prev));
        },
      );
    },
    [speechRate, volume],
  );

  const buildAccessibleScreenSummary = useCallback((): string => {
    if (activeNav === 'launcher') {
      if (activeAppId) {
        const app = LAUNCHER_APPS.find((a) => a.id === activeAppId);
        return `Currently viewing ${app?.name ?? activeAppId} inside Hidayat Launcher. Buttons available: Describe Screen Aloud, Navigate Back, Close App, and Speak Command.`;
      }
      const appNames = LAUNCHER_APPS.map((a) => a.name).join(', ');
      return `Hidayat Launcher Home with AI Orb active behind app icons. Visible apps: ${appNames}. Bottom bar includes Back, Home, Recents, and Floating Bubble toggle.`;
    }
    if (activeNav === 'setup') {
      return `Voice Enrollment and Permission Setup screen. ${ownerProfile.samples.length} of 3 owner voice samples enrolled. Wake word is ${ownerProfile.wakeWord}.`;
    }
    if (activeNav === 'ocr') {
      return 'Camera OCR and Multilingual Translation screen. Controls: Open Camera, Upload Image, language selector for Urdu, Pashto, and English, and Read Translation Aloud.';
    }
    if (activeNav === 'android') {
      return 'Android Kotlin and Jetpack Compose project inspector with ZIP export and build instructions.';
    }
    return 'New Chat Continuation Prompt generator screen with Copy and Export controls.';
  }, [activeNav, activeAppId, ownerProfile.samples.length, ownerProfile.wakeWord]);

  const handleReadScreenAloud = useCallback(() => {
    const summary = buildAccessibleScreenSummary();
    setChatTurns((prev) => [
      ...prev,
      {
        id: `read-${Date.now()}`,
        role: 'assistant',
        text: summary,
        language,
        timestamp: nowTime(),
        actionLabel: 'Screen Reader',
        source: 'offline-local',
      },
    ]);
    speakResponse(summary, language);
  }, [buildAccessibleScreenSummary, language, speakResponse]);

  const requestProtectedAction = useCallback(
    (title: string, reason: string, onConfirm: () => void) => {
      setPendingPinAction({ title, reason, onConfirm });
    },
    [],
  );

  const executeAssistantAction = useCallback(
    (resp: AssistantResponse, verifiedOwner: boolean) => {
      const perform = () => {
        switch (resp.action) {
          case 'OPEN_APP': {
            const matched = LAUNCHER_APPS.find(
              (a) => a.id.toLowerCase() === resp.target.toLowerCase(),
            );
            if (matched?.id === 'camera') {
              navigateTo('ocr');
            } else if (matched?.id === 'reader') {
              handleReadScreenAloud();
            } else if (matched?.id === 'settings') {
              navigateTo('setup');
            } else if (matched) {
              navigateTo('launcher');
              setActiveAppId(matched.id);
            }
            break;
          }
          case 'OPEN_CAMERA':
            navigateTo('ocr');
            break;
          case 'OPEN_SETTINGS':
            navigateTo('setup');
            break;
          case 'VOLUME_DOWN':
            setVolume((v) => Math.max(0.1, Number((v - 0.2).toFixed(1))));
            break;
          case 'VOLUME_UP':
            setVolume((v) => Math.min(1.0, Number((v + 0.2).toFixed(1))));
            break;
          case 'VOLUME_MUTE':
            setVolume(0.1);
            stopSpeaking();
            break;
          case 'READ_SCREEN':
            handleReadScreenAloud();
            break;
          case 'SWITCH_LANGUAGE':
            if (resp.target === 'ur' || resp.target === 'ps' || resp.target === 'en') {
              setLanguage(resp.target);
            }
            break;
          case 'NAV_BACK':
            if (activeAppId) {
              setActiveAppId(null);
            } else if (navHistory.length > 1) {
              const prev = navHistory[navHistory.length - 2];
              setNavHistory((h) => h.slice(0, -1));
              setActiveNav(prev);
            }
            break;
          case 'NAV_HOME':
            setActiveAppId(null);
            navigateTo('launcher');
            break;
          case 'NAV_RECENTS':
            setActiveAppId(null);
            navigateTo('launcher');
            break;
          case 'GENERATE_CONTINUATION':
            navigateTo('continuation');
            break;
          default:
            break;
        }
      };

      const isOwnerCommand =
        resp.action === 'OPEN_APP' ||
        resp.action === 'OPEN_SETTINGS' ||
        resp.action === 'OPEN_CAMERA';

      const needsStrictPinGate =
        resp.requiresPinConfirmation ||
        (ownerProfile.strictOwnerOnly &&
          ownerProfile.samples.length > 0 &&
          !verifiedOwner &&
          isOwnerCommand);

      if (needsStrictPinGate) {
        requestProtectedAction(
          `Confirm Action: ${resp.action.replace('_', ' ')}`,
          resp.confirmationReason ||
            'Owner voice could not be verified with high confidence for this command. Confirm with your local Owner PIN before executing.',
          perform,
        );
      } else {
        perform();
      }
    },
    [
      activeAppId,
      handleReadScreenAloud,
      navHistory,
      navigateTo,
      ownerProfile.samples.length,
      ownerProfile.strictOwnerOnly,
      requestProtectedAction,
    ],
  );

  const processCommand = useCallback(
    async (
      rawText: string,
      acousticFeature: { spectralVector: number[]; zeroCrossingRate: number } | null = null,
    ) => {
      const cleaned = rawText.trim();
      if (!cleaned) return;
      setErrorBanner(null);

      // Verify acoustic sample locally against enrolled owner voiceprint
      const verification = verifySpeakerAgainstOwner(acousticFeature, ownerProfile.samples);
      setLastVerificationNote(verification.note);
      const ownerVerified = verification.status === 'matched';

      const userTurn: ChatTurn = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: cleaned,
        language,
        timestamp: nowTime(),
        verificationNote: verification.status,
      };
      setChatTurns((prev) => [...prev, userTurn]);

      const screenSummary = buildAccessibleScreenSummary();
      const shouldUseOffline = offlineMode || (typeof navigator !== 'undefined' && !navigator.onLine);

      if (shouldUseOffline) {
        const offlineResp = parseOfflineCommand(cleaned, language, screenSummary);
        setChatTurns((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: offlineResp.reply,
            language: offlineResp.replyLanguage,
            timestamp: nowTime(),
            actionLabel: offlineResp.action !== 'NONE' ? offlineResp.action : undefined,
            source: 'offline-local',
          },
        ]);
        executeAssistantAction(offlineResp, ownerVerified);
        if (offlineResp.action !== 'READ_SCREEN' && offlineResp.action !== 'VOLUME_MUTE') {
          speakResponse(offlineResp.reply, offlineResp.replyLanguage);
        }
        return;
      }

      setOrbState('processing');
      try {
        const resp = await fetch('/api/assistant/command', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            transcript: cleaned,
            language,
            strictLanguage: true,
            wakeWord: ownerProfile.wakeWord,
            screenContext: screenSummary,
            ownerVerified,
            history: chatTurnsRef.current.slice(-6).map((t) => ({ role: t.role, text: t.text })),
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || 'Online AI endpoint returned an error.');
        }

        const aiResp: AssistantResponse = {
          reply: data.reply || 'Done.',
          replyLanguage:
            data.replyLanguage === 'ur' || data.replyLanguage === 'ps' ? data.replyLanguage : 'en',
          action: data.action || 'NONE',
          target: data.target || '',
          requiresPinConfirmation: Boolean(data.requiresPinConfirmation),
          confirmationReason: data.confirmationReason || '',
          source: 'online-ai',
        };

        setOrbState('idle');
        setChatTurns((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: aiResp.reply,
            language: aiResp.replyLanguage,
            timestamp: nowTime(),
            actionLabel: aiResp.action !== 'NONE' ? aiResp.action : undefined,
            source: 'online-ai',
          },
        ]);

        executeAssistantAction(aiResp, ownerVerified);
        if (aiResp.action !== 'READ_SCREEN' && aiResp.action !== 'VOLUME_MUTE') {
          speakResponse(aiResp.reply, aiResp.replyLanguage);
        }
      } catch (err) {
        setOrbState('idle');
        const message = err instanceof Error ? err.message : 'Online AI unavailable.';
        setErrorBanner(
          `${message} You can switch to Offline Commands Only for local app launch, volume, and screen reading.`,
        );
      }
    },
    [
      buildAccessibleScreenSummary,
      executeAssistantAction,
      language,
      offlineMode,
      ownerProfile.samples,
      ownerProfile.wakeWord,
      speakResponse,
    ],
  );

  const triggerVoiceListen = useCallback(async () => {
    // Toggle off if already listening
    if (listeningRef.current) {
      stopListenCleanupRef.current?.();
      return;
    }

    stopSpeaking();
    setErrorBanner(null);
    setTranscriptPreview('');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorBanner('Microphone capture is not supported in this browser. Type your command below.');
      return;
    }

    listeningRef.current = true;
    setOrbState('listening');

    let stream: MediaStream | null = null;
    let audioCtx: AudioContext | null = null;
    let levelInterval: number | null = null;
    let recognition: SpeechRecognitionInstance | null = null;
    let mediaRecorder: MediaRecorder | null = null;

    const spectralFrames: Float32Array[] = [];
    const energySamples: number[] = [];
    const zcrSamples: number[] = [];
    const recordedChunks: Blob[] = [];
    let finalTranscript = '';
    let finished = false;

    const finishSession = async (useServerTranscriptionFallback: boolean) => {
      if (finished) return;
      finished = true;
      listeningRef.current = false;
      stopListenCleanupRef.current = null;

      if (levelInterval !== null) window.clearInterval(levelInterval);
      setAudioLevel(0);

      try {
        recognition?.stop();
      } catch {
        // Ignore stop errors
      }
      if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        mediaRecorder.stop();
      }
      stream?.getTracks().forEach((t) => t.stop());
      audioCtx?.close().catch(() => {});

      const feature =
        spectralFrames.length > 0
          ? computeVoiceFingerprint(spectralFrames, energySamples, zcrSamples)
          : null;

      if (finalTranscript.trim()) {
        setTranscriptPreview(finalTranscript.trim());
        await processCommand(finalTranscript.trim(), feature);
        return;
      }

      if (useServerTranscriptionFallback && recordedChunks.length > 0 && !offlineMode) {
        setOrbState('processing');
        setTranscriptPreview('Transcribing recorded audio...');
        try {
          const blob = new Blob(recordedChunks, { type: recordedChunks[0].type || 'audio/webm' });
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
            reader.onerror = () => reject(new Error('Failed to read audio recording.'));
            reader.readAsDataURL(blob);
          });
          const resp = await fetch('/api/assistant/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64: base64,
              mimeType: blob.type || 'audio/webm',
              preferredLanguage: language,
            }),
          });
          const data = await resp.json();
          if (!resp.ok) throw new Error(data.error || 'Audio transcription failed.');
          if (data.transcript) {
            setTranscriptPreview(data.transcript);
            await processCommand(data.transcript, feature);
            return;
          }
        } catch (err) {
          setErrorBanner(
            err instanceof Error ? err.message : 'Unable to transcribe audio. Please try again.',
          );
        }
      }

      setOrbState('idle');
      setTranscriptPreview('No speech captured. Tap Speak Command or type below.');
    };

    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      updatePermission('microphone', 'granted');

      // Web Audio live analyser for Orb amplitude + local acoustic speaker verification
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtx = new AudioCtx();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);

      const freqData = new Uint8Array(analyser.frequencyBinCount);
      const timeData = new Uint8Array(analyser.fftSize);

      levelInterval = window.setInterval(() => {
        analyser.getByteFrequencyData(freqData);
        analyser.getByteTimeDomainData(timeData);
        let sumSq = 0;
        let zcr = 0;
        let prevSign = 0;
        for (let i = 0; i < timeData.length; i++) {
          const n = (timeData[i] - 128) / 128;
          sumSq += n * n;
          const sign = n >= 0 ? 1 : -1;
          if (i > 0 && sign !== prevSign) zcr++;
          prevSign = sign;
        }
        const rms = Math.sqrt(sumSq / timeData.length);
        setAudioLevel(Math.min(1, rms * 4.5));

        if (rms > 0.012) {
          const frame = new Float32Array(freqData.length);
          for (let i = 0; i < freqData.length; i++) frame[i] = freqData[i] / 255;
          spectralFrames.push(frame);
          energySamples.push(rms);
          zcrSamples.push(zcr / timeData.length);
        }
      }, 65);

      const SpeechRec =
        (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance })
          .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance })
          .webkitSpeechRecognition;

      if (SpeechRec) {
        recognition = new SpeechRec();
        recognition.lang = language === 'ur' ? 'ur-PK' : language === 'ps' ? 'ps-AF' : 'en-US';
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;
        recognition.continuous = false;

        recognition.onresult = (event) => {
          let combined = '';
          for (let i = 0; i < event.results.length; i++) {
            combined += event.results[i][0]?.transcript ?? '';
          }
          finalTranscript = combined.trim();
          setTranscriptPreview(finalTranscript);
        };
        recognition.onerror = (ev) => {
          if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
            setErrorBanner(`Speech recognition note: ${ev.error}. You can also type commands.`);
          }
        };
        recognition.onend = () => {
          void finishSession(false);
        };
        stopListenCleanupRef.current = () => {
          void finishSession(false);
        };
        recognition.start();
      } else {
        // Fallback MediaRecorder -> server transcription
        mediaRecorder = new MediaRecorder(stream);
        mediaRecorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) recordedChunks.push(ev.data);
        };
        mediaRecorder.onstop = () => {
          void finishSession(true);
        };
        mediaRecorder.start();
        setTranscriptPreview('Recording voice command... Tap Stop when done.');
        stopListenCleanupRef.current = () => {
          if (mediaRecorder && mediaRecorder.state !== 'inactive') {
            mediaRecorder.stop();
          } else {
            void finishSession(true);
          }
        };
        window.setTimeout(() => {
          if (listeningRef.current) stopListenCleanupRef.current?.();
        }, 6000);
      }
    } catch {
      listeningRef.current = false;
      setOrbState('idle');
      updatePermission('microphone', 'denied');
      setErrorBanner(
        'Microphone access was denied. Enable microphone permission in Voice Setup or type your command.',
      );
    }
  }, [language, offlineMode, processCommand, updatePermission]);

  // Center Orb Double-Tap Wake: Speaks strict selected-language greeting -> immediately starts listening
  const triggerDoubleTapGreetingThenListen = useCallback(() => {
    if (listeningRef.current) {
      stopListenCleanupRef.current?.();
      return;
    }
    const greetings: Record<LanguageCode, string> = {
      ur: 'ہیلو، میں ہدایت ہوں۔ بتائیے میں آپ کی کیا مدد کروں؟',
      ps: 'سلام، زه هدایت یم. راته ووایه ستاسو څه مرسته وکړم؟',
      en: 'Hey, I am Hidayat. Tell me how I can help you?',
    };
    const greetingText = greetings[language];
    setTranscriptPreview(greetingText);
    setChatTurns((prev) => [
      ...prev,
      {
        id: `greet-${Date.now()}`,
        role: 'assistant',
        text: greetingText,
        language,
        timestamp: nowTime(),
        actionLabel: 'Center Orb Double-Tap',
        source: 'offline-local',
      },
    ]);
    speakText(
      greetingText,
      language,
      speechRate,
      volume,
      () => {
        setIsSpeaking(true);
        setOrbState('speaking');
      },
      () => {
        setIsSpeaking(false);
        void triggerVoiceListen();
      },
    );
  }, [language, speechRate, volume, triggerVoiceListen]);

  const handleLaunchApp = (app: LauncherAppItem) => {
    const open = () => {
      if (app.id === 'camera') {
        navigateTo('ocr');
      } else if (app.id === 'reader') {
        handleReadScreenAloud();
      } else if (app.id === 'settings') {
        navigateTo('setup');
      } else {
        setActiveAppId(app.id);
      }
    };

    if (app.sensitive) {
      requestProtectedAction(
        `Protected App: ${app.name}`,
        `${app.name} can access sensitive user settings or personal messages. Verify with your Owner PIN first.`,
        open,
      );
    } else {
      open();
    }
  };

  const navItems: Array<{ id: NavSection; label: string; icon: typeof Home }> = [
    { id: 'launcher', label: 'Home Orb', icon: Home },
    { id: 'setup', label: 'Voice Setup', icon: ShieldCheck },
    { id: 'ocr', label: 'Camera OCR', icon: Camera },
    { id: 'android', label: 'Android Code', icon: Code2 },
    { id: 'continuation', label: 'Continuation', icon: FileText },
  ];

  return (
    <div className={`min-h-screen bg-[#070912] text-slate-100 flex flex-col ${a11yLargeMode ? 'a11y-large' : ''}`}>
      {/* STRICT 3-ZONE TOP BAR CONTRACT */}
      <header className="sticky top-0 z-40 h-14 md:h-16 bg-[#070912]/90 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              setActiveAppId(null);
              navigateTo('launcher');
            }}
            className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded-lg"
          >
            Hidayat AI
          </button>

          {/* Zone 2: 5 Concise Single-Line Navigation Links (Desktop) */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
            {navItems.map((item) => {
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-white border-blue-500'
                      : 'text-slate-400 border-transparent hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action Button */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => void triggerVoiceListen()}
              aria-label={orbState === 'listening' ? 'Stop listening' : `Activate ${ownerProfile.wakeWord}`}
              className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                orbState === 'listening'
                  ? 'bg-violet-600 hover:bg-violet-500 text-white'
                  : 'bg-blue-600 hover:bg-blue-500 text-white'
              }`}
            >
              {orbState === 'listening' ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Listening
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5" />
                  {ownerProfile.wakeWord}
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT VIEWPORT */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-7 pb-24 md:pb-10">
        {activeNav === 'launcher' && (
          <LauncherHomeView
            orbState={orbState}
            audioLevel={audioLevel}
            lowPowerMode={lowPowerMode}
            orbIdleDimness={orbIdleDimness}
            onOrbIdleDimnessChange={setOrbIdleDimness}
            language={language}
            onLanguageChange={setLanguage}
            speechRate={speechRate}
            onSpeechRateChange={setSpeechRate}
            volume={volume}
            onVolumeChange={setVolume}
            offlineMode={offlineMode}
            onToggleOfflineMode={() => setOfflineMode((v) => !v)}
            a11yLargeMode={a11yLargeMode}
            onToggleA11yLargeMode={() => setA11yLargeMode((v) => !v)}
            floatingBubbleEnabled={floatingBubbleEnabled}
            onToggleFloatingBubble={() => setFloatingBubbleEnabled((v) => !v)}
            onToggleLowPowerMode={() => setLowPowerMode((v) => !v)}
            ownerProfile={ownerProfile}
            lastVerificationNote={lastVerificationNote}
            activeAppId={activeAppId}
            onLaunchApp={handleLaunchApp}
            onNavAction={(nav) => {
              if (nav === 'back') {
                if (activeAppId) {
                  setActiveAppId(null);
                } else if (navHistory.length > 1) {
                  const prev = navHistory[navHistory.length - 2];
                  setNavHistory((h) => h.slice(0, -1));
                  setActiveNav(prev);
                }
              } else {
                setActiveAppId(null);
                navigateTo('launcher');
              }
            }}
            onDoubleTapOrbWake={triggerDoubleTapGreetingThenListen}
            onTriggerVoiceListen={() => void triggerVoiceListen()}
            onSubmitCommand={(text) => void processCommand(text, null)}
            onReadScreenAloud={handleReadScreenAloud}
            onStopSpeech={() => {
              stopSpeaking();
              setIsSpeaking(false);
              setOrbState('idle');
            }}
            isSpeaking={isSpeaking}
            transcriptPreview={transcriptPreview}
            chatTurns={chatTurns}
            errorBanner={errorBanner}
          />
        )}

        {activeNav === 'setup' && (
          <VoiceAndPermissionSetup
            ownerProfile={ownerProfile}
            onUpdateOwnerProfile={setOwnerProfile}
            permissions={permissions}
            onUpdatePermission={updatePermission}
            onRequestProtectedAction={requestProtectedAction}
            onSpeakGuidance={(text) => speakResponse(text, language)}
          />
        )}

        {activeNav === 'ocr' && (
          <CameraOcrView
            defaultTargetLanguage={language}
            onSpeakText={(text, lang) => speakResponse(text, lang)}
            onCameraPermissionChange={(st) => updatePermission('camera', st)}
          />
        )}

        {activeNav === 'android' && <AndroidProjectStudio />}

        {activeNav === 'continuation' && (
          <ContinuationPromptView
            ownerProfile={ownerProfile}
            permissions={permissions}
            language={language}
          />
        )}
      </main>

      {/* MOBILE BOTTOM THUMB-ZONE TAB BAR (Compact h-14, keeps total sticky <= 15% viewport) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-[#070912]/95 backdrop-blur-md border-t border-slate-800/90 grid grid-cols-5 items-center"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateTo(item.id)}
              className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                active ? 'text-blue-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-full px-1">{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>

      {/* MOVABLE FLOATING ASSISTANT BUBBLE (Double-Tap to Wake, Dim Standby) */}
      <FloatingAssistantBubble
        visible={floatingBubbleEnabled}
        orbState={orbState}
        audioLevel={audioLevel}
        lowPowerMode={lowPowerMode}
        idleDimness={Math.max(0.45, orbIdleDimness)}
        onActivate={triggerDoubleTapGreetingThenListen}
      />

      {/* OWNER PIN SECURITY MODAL FOR SENSITIVE / UNCERTAIN COMMANDS */}
      <PinConfirmModal
        open={Boolean(pendingPinAction)}
        actionTitle={pendingPinAction?.title ?? ''}
        reason={pendingPinAction?.reason ?? ''}
        storedPinHash={ownerProfile.pinHash}
        onSetNewPin={(newHash) =>
          setOwnerProfile((prev) => ({ ...prev, pinHash: newHash }))
        }
        onConfirm={() => {
          const fn = pendingPinAction?.onConfirm;
          setPendingPinAction(null);
          fn?.();
        }}
        onCancel={() => setPendingPinAction(null)}
      />
    </div>
  );
}
