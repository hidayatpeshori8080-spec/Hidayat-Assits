import React, { useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Compass,
  Eye,
  FileText,
  Globe,
  Home,
  Lock,
  MessageSquare,
  Mic,
  Phone,
  Play,
  Send,
  Settings,
  Square,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  Layers,
  Fingerprint,
} from 'lucide-react';
import { AiOrbCanvas, type OrbState } from './AiOrbCanvas';
import type { ChatTurn, LanguageCode, LauncherAppItem, OwnerVoiceProfile } from '../types';

export const LAUNCHER_APPS: LauncherAppItem[] = [
  {
    id: 'youtube',
    name: 'YouTube',
    urduName: 'یوٹیوب',
    pashtoName: 'یوټیوب',
    category: 'Media',
    accentFrom: 'from-rose-600/80',
    accentTo: 'to-red-700/80',
    launchAction: 'Media playback workspace',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    urduName: 'واٹس ایپ',
    pashtoName: 'واټس اپ',
    category: 'Messaging',
    accentFrom: 'from-emerald-600/80',
    accentTo: 'to-teal-700/80',
    launchAction: 'Quick messaging workspace',
  },
  {
    id: 'camera',
    name: 'Camera OCR',
    urduName: 'کیمرہ',
    pashtoName: 'کیمره',
    category: 'Vision',
    accentFrom: 'from-blue-600/80',
    accentTo: 'to-indigo-700/80',
    launchAction: 'Opens live Camera OCR & Translation',
  },
  {
    id: 'phone',
    name: 'Phone',
    urduName: 'فون',
    pashtoName: 'فون',
    category: 'Calls',
    accentFrom: 'from-sky-600/80',
    accentTo: 'to-blue-700/80',
    launchAction: 'Voice-assisted dialer preview',
  },
  {
    id: 'messages',
    name: 'Messages',
    urduName: 'پیغامات',
    pashtoName: 'پیغامونه',
    category: 'SMS',
    accentFrom: 'from-indigo-600/80',
    accentTo: 'to-violet-700/80',
    launchAction: 'Protected SMS inbox',
    sensitive: true,
  },
  {
    id: 'maps',
    name: 'Maps',
    urduName: 'نقشے',
    pashtoName: 'نقشې',
    category: 'Navigation',
    accentFrom: 'from-cyan-600/80',
    accentTo: 'to-blue-700/80',
    launchAction: 'Navigation companion',
  },
  {
    id: 'browser',
    name: 'Browser',
    urduName: 'براؤزر',
    pashtoName: 'براوزر',
    category: 'Web',
    accentFrom: 'from-violet-600/80',
    accentTo: 'to-purple-700/80',
    launchAction: 'Voice search browser',
  },
  {
    id: 'notes',
    name: 'Notes',
    urduName: 'نوٹس',
    pashtoName: 'نوټونه',
    category: 'Productivity',
    accentFrom: 'from-amber-600/80',
    accentTo: 'to-orange-700/80',
    launchAction: 'Spoken notes',
  },
  {
    id: 'reader',
    name: 'Read Screen',
    urduName: 'اسکرین پڑھیں',
    pashtoName: 'سکرین ولوله',
    category: 'Accessibility',
    accentFrom: 'from-blue-500/80',
    accentTo: 'to-purple-600/80',
    launchAction: 'Reads all accessible elements aloud',
  },
  {
    id: 'settings',
    name: 'Settings',
    urduName: 'ترتیبات',
    pashtoName: 'ترتیبات',
    category: 'System',
    accentFrom: 'from-slate-600/80',
    accentTo: 'to-slate-700/80',
    launchAction: 'Protected setup & permissions',
    sensitive: true,
  },
];

function AppIconGlyph({ id }: { id: string }) {
  switch (id) {
    case 'youtube':
      return <Play className="w-5 h-5" />;
    case 'whatsapp':
      return <MessageSquare className="w-5 h-5" />;
    case 'camera':
      return <Camera className="w-5 h-5" />;
    case 'phone':
      return <Phone className="w-5 h-5" />;
    case 'messages':
      return <MessageSquare className="w-5 h-5" />;
    case 'maps':
      return <Compass className="w-5 h-5" />;
    case 'browser':
      return <Globe className="w-5 h-5" />;
    case 'notes':
      return <FileText className="w-5 h-5" />;
    case 'reader':
      return <Eye className="w-5 h-5" />;
    default:
      return <Settings className="w-5 h-5" />;
  }
}

interface LauncherHomeViewProps {
  orbState: OrbState;
  audioLevel: number;
  lowPowerMode: boolean;
  orbIdleDimness: number;
  onOrbIdleDimnessChange: (val: number) => void;
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  speechRate: number;
  onSpeechRateChange: (rate: number) => void;
  volume: number;
  onVolumeChange: (vol: number) => void;
  offlineMode: boolean;
  onToggleOfflineMode: () => void;
  a11yLargeMode: boolean;
  onToggleA11yLargeMode: () => void;
  floatingBubbleEnabled: boolean;
  onToggleFloatingBubble: () => void;
  onToggleLowPowerMode: () => void;
  ownerProfile: OwnerVoiceProfile;
  lastVerificationNote: string;
  activeAppId: string | null;
  onLaunchApp: (app: LauncherAppItem) => void;
  onNavAction: (nav: 'back' | 'home' | 'recents') => void;
  onDoubleTapOrbWake: () => void;
  onTriggerVoiceListen: () => void;
  onSubmitCommand: (text: string) => void;
  onReadScreenAloud: () => void;
  onStopSpeech: () => void;
  isSpeaking: boolean;
  transcriptPreview: string;
  chatTurns: ChatTurn[];
  errorBanner: string | null;
}

const SAMPLE_COMMANDS: Array<{ label: string; command: string; lang: LanguageCode }> = [
  { label: 'YouTube kholo', command: 'Hey Hidayat, YouTube kholo.', lang: 'ur' },
  { label: 'WhatsApp open karo', command: 'WhatsApp open karo.', lang: 'ur' },
  { label: 'Volume kam karo', command: 'Volume kam karo.', lang: 'ur' },
  { label: 'Screen par kya likha hai?', command: 'Screen par kya likha hai?', lang: 'ur' },
  { label: 'Camera kholo', command: 'Camera kholo.', lang: 'ur' },
  { label: 'Mujhe Urdu mein jawab do', command: 'Mujhe Urdu mein jawab do.', lang: 'ur' },
  { label: 'پښتو کې ځواب راکړه', command: 'ما ته په پښتو کې ځواب راکړه', lang: 'ps' },
];

export function LauncherHomeView({
  orbState,
  audioLevel,
  lowPowerMode,
  orbIdleDimness,
  onOrbIdleDimnessChange,
  language,
  onLanguageChange,
  speechRate,
  onSpeechRateChange,
  volume,
  onVolumeChange,
  offlineMode,
  onToggleOfflineMode,
  a11yLargeMode,
  onToggleA11yLargeMode,
  floatingBubbleEnabled,
  onToggleFloatingBubble,
  onToggleLowPowerMode,
  ownerProfile,
  lastVerificationNote,
  activeAppId,
  onLaunchApp,
  onNavAction,
  onDoubleTapOrbWake,
  onTriggerVoiceListen,
  onSubmitCommand,
  onReadScreenAloud,
  onStopSpeech,
  isSpeaking,
  transcriptPreview,
  chatTurns,
  errorBanner,
}: LauncherHomeViewProps) {
  const [commandInput, setCommandInput] = useState('');
  const [appMinimizedToOriginalHome, setAppMinimizedToOriginalHome] = useState(false);
  const [orbTapArmed, setOrbTapArmed] = useState(false);
  const lastOrbTapRef = React.useRef(0);
  const orbTapResetRef = React.useRef<number | null>(null);

  const registerCenterOrbTap = () => {
    const now = performance.now();
    if (orbTapResetRef.current !== null) {
      window.clearTimeout(orbTapResetRef.current);
      orbTapResetRef.current = null;
    }
    if (now - lastOrbTapRef.current <= 550) {
      lastOrbTapRef.current = 0;
      setOrbTapArmed(false);
      onDoubleTapOrbWake();
      return;
    }
    lastOrbTapRef.current = now;
    setOrbTapArmed(true);
    orbTapResetRef.current = window.setTimeout(() => {
      setOrbTapArmed(false);
      lastOrbTapRef.current = 0;
    }, 550);
  };

  const handleHomeStageClick = (e: React.MouseEvent<HTMLElement>) => {
    // Ignore clicks on buttons or interactive controls so app icons open normally
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input, textarea, a')) return;
    registerCenterOrbTap();
  };

  const activeApp = LAUNCHER_APPS.find((a) => a.id === activeAppId) ?? null;

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commandInput.trim()) return;
    onSubmitCommand(commandInput.trim());
    setCommandInput('');
  };

  const getAppLabel = (app: LauncherAppItem) => {
    if (language === 'ur') return app.urduName;
    if (language === 'ps') return app.pashtoName;
    return app.name;
  };

  const stateHeadline =
    orbState === 'listening'
      ? 'Listening for your command...'
      : orbState === 'processing'
        ? 'Executing your command...'
        : orbState === 'speaking'
          ? 'Speaking response...'
          : orbTapArmed
            ? 'Tap center Orb once more to wake Hidayat AI'
            : 'Standby (Silent & Dim) — Double-tap center AI Orb to wake';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* LEFT COLUMN: Original Mobile Home Screen with Dimmed Battery-Saving AI Orb Live Wallpaper BEHIND Original Icons */}
      <section
        aria-label="Original Mobile Home Screen with Hidayat AI Orb Wallpaper"
        onClick={handleHomeStageClick}
        className={`${
          appMinimizedToOriginalHome ? 'lg:col-span-12 max-w-4xl mx-auto w-full' : 'lg:col-span-7'
        } relative rounded-3xl border border-slate-800/90 bg-[#070a15] overflow-hidden flex flex-col justify-between min-h-[540px] lg:min-h-[660px]`}
      >
        {/* Background Layer (z-0): Permanent Approved Dimmed AI Orb rendered as Live Wallpaper BEHIND original mobile icons */}
        <div
          className="absolute inset-0 z-0 flex items-center justify-center pointer-events-none"
          aria-hidden="true"
        >
          <div className="w-[340px] h-[340px] sm:w-[440px] sm:h-[440px] md:w-[500px] md:h-[500px] max-w-[92%] max-h-[82%]">
            <AiOrbCanvas
              variant="hero"
              orbState={orbState}
              audioLevel={audioLevel}
              lowPowerMode={lowPowerMode}
              idleDimness={orbIdleDimness}
              className="w-full h-full"
            />
          </div>
        </div>

        {/* Top Strip (z-10) */}
        <div className="relative z-10 px-5 pt-5 pb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-white">
              {appMinimizedToOriginalHome ? 'Original Mobile Home Screen' : 'Hidayat Orb Home Preview'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              <span>Dim Live Wallpaper Behind Original Icons</span>
              <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
              <span>Double-Tap Center Orb to Wake</span>
              <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
              <span>{offlineMode ? 'Offline Commands' : 'Online AI'}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => setAppMinimizedToOriginalHome((v) => !v)}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 backdrop-blur-md ${
              appMinimizedToOriginalHome
                ? 'border-blue-500/50 bg-blue-600/25 text-blue-100 hover:bg-blue-600/35'
                : 'border-slate-700/80 bg-[#0c1122]/85 text-slate-200 hover:bg-slate-800/90'
            }`}
          >
            {appMinimizedToOriginalHome ? 'Reopen Companion UI' : 'Close App (Keep Orb Behind Icons)'}
          </button>
        </div>

        {/* Center Foreground Layer (z-10): Home-Screen App Icons floating cleanly ABOVE the Orb */}
        <div className="relative z-10 flex-1 px-5 py-4 flex flex-col justify-between gap-5">
          {activeApp ? (
            <div className="my-auto rounded-2xl border border-slate-700/70 bg-[#090d1b]/88 backdrop-blur-xl p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-400">
                    {activeApp.category} · Launched via Hidayat Launcher
                  </p>
                  <h2 className="text-xl font-semibold text-white mt-1">
                    {activeApp.name}
                  </h2>
                  <p className="text-sm text-slate-300 mt-2">
                    {activeApp.launchAction}. On an Android device running the exported Kotlin app, Hidayat AI launches this installed package directly via <span className="font-mono text-xs text-blue-300">PackageManager.getLaunchIntentForPackage</span> and navigates accessible nodes via <span className="font-mono text-xs text-blue-300">HidayatAccessibilityService</span>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavAction('home')}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white whitespace-nowrap shrink-0"
                >
                  Close App
                </button>
              </div>
              <div className="mt-5 pt-4 border-t border-slate-800 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onReadScreenAloud}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-600/25 border border-blue-500/40 text-xs font-medium text-blue-100 hover:bg-blue-600/35 transition-colors whitespace-nowrap"
                >
                  Describe Screen Aloud
                </button>
                <button
                  type="button"
                  onClick={() => onNavAction('back')}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800/80 border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap"
                >
                  Navigate Back
                </button>
              </div>
            </div>
          ) : (
            <div
              className="grid grid-cols-4 sm:grid-cols-5 gap-3 sm:gap-4 my-auto"
              role="grid"
              aria-label="Home screen applications"
            >
              {LAUNCHER_APPS.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => onLaunchApp(app)}
                  aria-label={`Open ${app.name}${app.sensitive ? ' (requires Owner PIN)' : ''}`}
                  className="group flex flex-col items-center justify-start gap-2 p-2 rounded-2xl bg-[#070b18]/50 hover:bg-[#111833]/75 backdrop-blur-sm border border-white/10 hover:border-blue-400/40 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 min-h-[84px]"
                >
                  <span
                    className={`relative w-12 h-12 rounded-2xl bg-gradient-to-br ${app.accentFrom} ${app.accentTo} flex items-center justify-center text-white shadow-md group-hover:scale-105 transition-transform duration-150`}
                  >
                    <AppIconGlyph id={app.id} />
                    {app.sensitive && (
                      <Lock
                        className="w-3.5 h-3.5 absolute -top-1 -right-1 text-slate-100 bg-slate-900 rounded-full p-0.5"
                        aria-hidden="true"
                      />
                    )}
                  </span>
                  <span
                    dir={language === 'en' ? 'ltr' : 'rtl'}
                    className={`text-xs text-slate-100 font-medium text-center leading-tight line-clamp-1 max-w-full ${
                      language !== 'en' ? 'font-rtl' : ''
                    }`}
                  >
                    {getAppLabel(app)}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Live Voice Status & Real-Time Audio Level Bar (Only active bar when listening) */}
          <div className="rounded-2xl border border-slate-800/80 bg-[#080c19]/80 backdrop-blur-md p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-white truncate">{stateHeadline}</p>
                <p className="text-xs text-slate-400 truncate mt-0.5">
                  {transcriptPreview || lastVerificationNote}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isSpeaking && (
                  <button
                    type="button"
                    onClick={onStopSpeech}
                    aria-label="Stop speaking"
                    className="min-h-[44px] min-w-[44px] px-3 rounded-xl border border-slate-700 bg-slate-800/90 text-slate-200 hover:bg-slate-700 flex items-center justify-center gap-1.5 text-xs font-medium"
                  >
                    <VolumeX className="w-4 h-4" />
                    <span className="hidden sm:inline">Mute</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={registerCenterOrbTap}
                  aria-label="Double-tap Center Orb to wake Hidayat AI with spoken greeting"
                  title="Tap twice quickly (or double-tap anywhere on the center AI Orb)"
                  className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                    orbTapArmed
                      ? 'border-blue-400 bg-blue-600/30 text-blue-100'
                      : 'border-slate-700 bg-[#0d1428] hover:bg-slate-800 text-slate-200'
                  }`}
                >
                  <Fingerprint className="w-4 h-4" />
                  {orbTapArmed ? 'Tap Orb Again (1/2)' : 'Double-Tap Center Orb'}
                </button>
                <button
                  type="button"
                  onClick={onTriggerVoiceListen}
                  aria-label={orbState === 'listening' ? 'Stop listening' : 'Start voice listening'}
                  className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                    orbState === 'listening'
                      ? 'bg-violet-600 hover:bg-violet-500 text-white'
                      : 'bg-blue-600 hover:bg-blue-500 text-white'
                  }`}
                >
                  {orbState === 'listening' ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-current" />
                      Stop Listening
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4" />
                      Speak Now
                    </>
                  )}
                </button>
              </div>
            </div>

            {orbState === 'listening' && (
              <div className="mt-3 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden" aria-hidden="true">
                <div
                  className="h-full bg-gradient-to-r from-blue-500 to-violet-500 transition-transform duration-75 origin-left"
                  style={{ transform: `scaleX(${Math.max(0.08, Math.min(1, audioLevel * 1.4))})` }}
                />
              </div>
            )}
          </div>
        </div>

        {/* Bottom Android System Navigation Bar (Back · Home · Recents) */}
        <div className="relative z-10 px-5 py-3 border-t border-slate-800/80 bg-[#070a14]/85 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavAction('back')}
              aria-label="Android Back"
              className="min-h-[44px] min-w-[44px] px-3 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800/80 flex items-center justify-center gap-1.5 text-xs font-medium transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Back</span>
            </button>
            <button
              type="button"
              onClick={() => onNavAction('home')}
              aria-label="Android Home"
              className="min-h-[44px] min-w-[44px] px-3 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800/80 flex items-center justify-center gap-1.5 text-xs font-medium transition-colors"
            >
              <Home className="w-4 h-4" />
              <span className="hidden sm:inline">Home</span>
            </button>
            <button
              type="button"
              onClick={() => onNavAction('recents')}
              aria-label="Android Recents"
              className="min-h-[44px] min-w-[44px] px-3 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800/80 flex items-center justify-center gap-1.5 text-xs font-medium transition-colors"
            >
              <Layers className="w-4 h-4" />
              <span className="hidden sm:inline">Recents</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleFloatingBubble}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap ${
                floatingBubbleEnabled
                  ? 'border-blue-500/50 bg-blue-600/20 text-blue-100'
                  : 'border-slate-700 bg-slate-800/60 text-slate-300 hover:text-white'
              }`}
            >
              {floatingBubbleEnabled ? 'Floating Bubble On' : 'Floating Bubble Off'}
            </button>
          </div>
        </div>
      </section>

      {/* RIGHT COLUMN: Multilingual Interaction Console, Accessibility & Quick Commands */}
      {!appMinimizedToOriginalHome && (
      <section
        aria-label="Multilingual Voice Console and Controls"
        className="lg:col-span-5 rounded-3xl border border-slate-800/90 bg-[#0d1222] flex flex-col justify-between min-h-[540px] lg:min-h-[660px]"
      >
        {/* Language & Mode Bar */}
        <div className="p-5 border-b border-slate-800/80 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-white">Multilingual Assistant</h2>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#070a14] border border-slate-800">
              {([
                { code: 'en', label: 'English' },
                { code: 'ur', label: 'اردو' },
                { code: 'ps', label: 'پښتو' },
              ] as const).map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => onLanguageChange(item.code)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    language === item.code
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Speech Speed, Volume, and Battery-Saving Standby Orb Brightness */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <label className="block text-xs text-slate-400">
              <div className="flex justify-between mb-1">
                <span>Speech Speed</span>
                <span className="font-mono tabular-nums text-slate-200">{speechRate.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min="0.6"
                max="1.8"
                step="0.1"
                value={speechRate}
                onChange={(e) => onSpeechRateChange(Number(e.target.value))}
                className="w-full accent-blue-500 cursor-pointer"
              />
            </label>

            <label className="block text-xs text-slate-400">
              <div className="flex justify-between mb-1">
                <span className="flex items-center gap-1">
                  <Volume2 className="w-3.5 h-3.5" />
                  Volume
                </span>
                <span className="font-mono tabular-nums text-slate-200">{Math.round(volume * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.1"
                max="1"
                step="0.1"
                value={volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                className="w-full accent-violet-500 cursor-pointer"
              />
            </label>

            <label className="block text-xs text-slate-400">
              <div className="flex justify-between mb-1">
                <span>Standby Orb Dim</span>
                <span className="font-mono tabular-nums text-slate-200">{Math.round(orbIdleDimness * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.22"
                max="0.85"
                step="0.03"
                value={orbIdleDimness}
                onChange={(e) => onOrbIdleDimnessChange(Number(e.target.value))}
                className="w-full accent-blue-500 cursor-pointer"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleOfflineMode}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-medium border flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                offlineMode
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                  : 'border-slate-700/80 bg-[#080c18] text-slate-300 hover:text-white'
              }`}
            >
              {offlineMode ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
              {offlineMode ? 'Offline Commands Only' : 'Online AI Active'}
            </button>

            <button
              type="button"
              onClick={onToggleA11yLargeMode}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-medium border flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                a11yLargeMode
                  ? 'border-blue-500/50 bg-blue-600/20 text-blue-100'
                  : 'border-slate-700/80 bg-[#080c18] text-slate-300 hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              {a11yLargeMode ? 'Large Accessible Text On' : 'Accessible Large Text'}
            </button>

            <button
              type="button"
              onClick={onToggleLowPowerMode}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap ${
                lowPowerMode
                  ? 'border-violet-500/50 bg-violet-600/20 text-violet-100'
                  : 'border-slate-700/80 bg-[#080c18] text-slate-300 hover:text-white'
              }`}
            >
              {lowPowerMode ? 'Battery Saver Orb (24fps)' : 'Smooth Orb (60fps)'}
            </button>
          </div>
        </div>

        {/* Conversation Transcript */}
        <div
          className="flex-1 overflow-y-auto p-5 space-y-4 max-h-[340px] lg:max-h-[380px]"
          aria-live="polite"
        >
          {errorBanner && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-xs text-rose-200"
            >
              {errorBanner}
            </div>
          )}

          {chatTurns.map((turn) => {
            const isRtl = turn.language === 'ur' || turn.language === 'ps';
            return (
              <div
                key={turn.id}
                className={`flex flex-col ${turn.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  dir={isRtl ? 'rtl' : 'ltr'}
                  className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    isRtl ? 'font-rtl text-base' : ''
                  } ${
                    turn.role === 'user'
                      ? 'bg-blue-600/25 border border-blue-500/35 text-slate-100'
                      : 'bg-[#121930] border border-slate-800 text-slate-100'
                  }`}
                >
                  {turn.text}
                </div>
                <p className="mt-1 px-1 text-[11px] text-slate-500 tabular-nums">
                  <span>{turn.role === 'user' ? 'You' : 'Hidayat AI'}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>{turn.timestamp}</span>
                  {turn.actionLabel && (
                    <>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span className="text-blue-400">{turn.actionLabel}</span>
                    </>
                  )}
                  {turn.source && (
                    <>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{turn.source === 'offline-local' ? 'Offline Engine' : 'Online AI'}</span>
                    </>
                  )}
                </p>
              </div>
            );
          })}
        </div>

        {/* Example Multilingual Voice Commands + Manual Input */}
        <div className="p-5 border-t border-slate-800/80 space-y-3">
          <div className="flex flex-wrap gap-1.5" aria-label="Try sample multilingual commands">
            {SAMPLE_COMMANDS.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => onSubmitCommand(sample.command)}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg bg-[#080c18] hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 hover:text-white transition-colors whitespace-nowrap ${
                  sample.lang === 'ps' ? 'font-rtl' : ''
                }`}
              >
                {sample.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              placeholder={`Type in English, Urdu, or Pashto (e.g. "${ownerProfile.wakeWord}, YouTube kholo")`}
              aria-label="Type a voice assistant command"
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#070a14] border border-slate-700/80 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              aria-label="Send command"
              className="min-h-[44px] min-w-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium text-sm flex items-center justify-center transition-colors shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </section>
      )}
    </div>
  );
}
