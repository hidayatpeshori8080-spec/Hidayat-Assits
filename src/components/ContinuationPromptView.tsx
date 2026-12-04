import { useMemo, useState } from 'react';
import { Check, Copy, Download, RefreshCw } from 'lucide-react';
import type { LanguageCode, OwnerVoiceProfile, PermissionItemState } from '../types';
import { ANDROID_PACKAGE_NAME, ANDROID_PROJECT_FILES } from '../data/androidProjectFiles';

interface ContinuationPromptViewProps {
  ownerProfile: OwnerVoiceProfile;
  permissions: PermissionItemState[];
  language: LanguageCode;
}

export function ContinuationPromptView({
  ownerProfile,
  permissions,
  language,
}: ContinuationPromptViewProps) {
  const [latestErrors, setLatestErrors] = useState(
    'No Gradle/APK compilation run yet inside the web sandbox (Android SDK unavailable in web environment).',
  );
  const [nextTask, setNextTask] = useState(
    'Open the exported Kotlin/Jetpack Compose project in Android Studio (JDK 17, compileSdk 35), run ./gradlew assembleDebug, and verify real-device AccessibilityService, Custom Launcher default-home Orb rendering, wake-word Foreground Service, and Urdu/Pashto Tesseract OCR models.',
  );
  const [copied, setCopied] = useState(false);

  const generatedPrompt = useMemo(() => {
    const grantedPerms = permissions.filter((p) => p.status === 'granted').map((p) => p.title);
    const manualPerms = permissions
      .filter((p) => p.status === 'android_manual' || p.status === 'prompt')
      .map((p) => p.title);
    const androidFilesList = ANDROID_PROJECT_FILES.map((f) => `- ${f.path}`).join('\n');

    return `# HIDAYAT AI — NEW CHAT CONTINUATION PROMPT
Continue developing the SAME existing Hidayat AI project. Do NOT create a new project from scratch and do NOT delete or rewrite verified working features unnecessarily.

## 1. Project Name & Technology
- Project Name: Hidayat AI
- Target Native Mobile Stack: Android (Kotlin, Jetpack Compose, Material 3 Adaptive, CameraX, BiometricPrompt, EncryptedSharedPreferences, AccessibilityService, Foreground Service)
- Companion Web Runtime (current workspace): React 19 + TypeScript + Vite + Express + Gemini 4 Hydrogen server endpoints

## 2. Existing Architecture & Package Name
- Android Package Name: ${ANDROID_PACKAGE_NAME}
- Architecture: Modular feature packages (wallpaper/, voice/, service/, accessibility/, ocr/, setup/, continuation/) using Android WallpaperService so the AI Orb sits directly behind the user's ORIGINAL phone home-screen icons without replacing the stock launcher.

## 3. Approved Design & Requirements (Preserve Permanently)
- Permanent Approved AI Orb: Large futuristic transparent dark Orb with deep-blue (#1d4ed8/#2563eb) and purple (#6d28d9/#7c3aed/#a855f7) neon rotating light arcs, smooth breathing aura, battery-efficient rendering.
- Mandatory Position (NO Custom Launcher): Large AI Orb rendered directly BEHIND the phone's ORIGINAL unlocked home-screen icons via official Android Live Wallpaper (HidayatOrbWallpaperService + OrbStateBus). The phone stays 100% stock; after one-time setup the user closes the Hidayat AI app and never needs to open another launcher.
- Trigger Rule (Zero Random Activation): Hidayat AI stays completely silent in standby and starts listening ONLY when the user double-presses the hardware Volume Up button (KEYCODE_VOLUME_UP twice within 450ms via HidayatAccessibilityService.onKeyEvent), then directly executes the spoken command.
- Floating Assistant Bubble: Optional smaller movable transparent blue-purple neon Orb bubble using user-approved SYSTEM_ALERT_WINDOW overlay permission.
- Languages: Urdu, Pashto, and English (active session preference: ${language.toUpperCase()}). Wake word: "${ownerProfile.wakeWord}".

## 4. Features Already Implemented & Verified (Web Companion)
- Approved AI Orb animated Canvas 2D renderer with audio reactivity, reduced-motion support, and 24fps battery-saver toggle (verified in web build).
- Original Mobile Home Screen preview placing the large AI Orb behind original app icons with "Close App (Keep Orb Behind Icons)" mode, Back/Home/Recents bar, and movable Floating Assistant Bubble (verified in web build).
- Local 3-sample Owner Voice Enrollment (${ownerProfile.samples.length}/3 samples currently enrolled locally for "${ownerProfile.ownerName}"), local cosine acoustic verification, and SHA-256 Owner PIN gate (${ownerProfile.pinHash ? 'PIN configured' : 'PIN not yet set'}) for sensitive actions.
- Guided Permission Setup Wizard with saved progress (Browser-verified: ${grantedPerms.length > 0 ? grantedPerms.join(', ') : 'None granted yet'}).
- Multilingual voice & text command routing (Online Gemini 4 Hydrogen + Offline local basic command fallback for Urdu, Pashto, and English) + Web Speech TTS with adjustable speed and Accessible Screen Reader mode.
- Live Camera OCR & Translation (English, Urdu, Pashto with RTL display & speech playback) via server-side multimodal endpoint.
- Android Kotlin/Jetpack Compose source project viewer & one-click JSZip exporter.
- Permanent "Generate New Chat Continuation Prompt" generator.

## 5. Features Currently Being Developed / Unverified on Physical Android Device
- UNVERIFIED (requires Android Studio + physical Android device):
  - Gradle compilation & APK signing for ${ANDROID_PACKAGE_NAME}.
  - On-device wake-word detection engine integration (e.g., Sherpa-ONNX / Porcupine / Vosk) inside VoiceActivationForegroundService.
  - Real-device AccessibilityService traversal, clicking, scrolling, and typing across third-party apps.
  - Real-device offline Arabic-script OCR for Urdu & Pashto (Tesseract urd.traineddata / pus.traineddata).
  - Multi-device responsive testing across small/medium/large Android screens, display cutouts, landscape mode, and accessibility font scaling.
  - Service restart recovery after reboot and OEM battery restrictions.

## 6. Remaining Work
- Compile the exported Kotlin project in Android Studio and fix any Gradle/dependency version mismatches.
- Wire an actual on-device wake-word detector and speaker embedding model (e.g., ECAPA-TDNN / Sherpa-ONNX) into OwnerVoiceVerifier.kt.
- Bundle and test Urdu & Pashto OCR models on real Android hardware before marking offline Urdu/Pashto OCR working.
- Complete Permissions requiring manual Android Settings activation: ${manualPerms.join(', ') || 'None'}.
- Build and test signed release APK across multiple Android API levels (API 26–35) and screen sizes.

## 7. Current Development Stage
- Stage: Interactive Web Companion & Complete Android Kotlin/Compose Architecture Scaffolded & Exportable; awaiting Android Studio compilation and physical-device verification.

## 8. Latest Errors & Fixes
- ${latestErrors}

## 9. Files Created or Modified
Web Companion Files:
- /server.ts (Express + Vite + Gemini 4 Hydrogen API routes)
- /src/types.ts
- /src/utils/voiceEngine.ts
- /src/components/AiOrbCanvas.tsx
- /src/components/FloatingAssistantBubble.tsx
- /src/components/LauncherHomeView.tsx
- /src/components/PinConfirmModal.tsx
- /src/components/VoiceAndPermissionSetup.tsx
- /src/components/CameraOcrView.tsx
- /src/components/AndroidProjectStudio.tsx
- /src/components/ContinuationPromptView.tsx
- /src/data/androidProjectFiles.ts
- /src/App.tsx

Exportable Android Kotlin/Compose Files (${ANDROID_PACKAGE_NAME}):
${androidFilesList}

## 10. Important Technical Decisions
- Voice matching is treated as convenience-level owner focus—never sole security. Sensitive/destructive actions always require Android BiometricPrompt / Device Credential (or local PIN in web). Lock screen is NEVER bypassed.
- Orb-behind-icons is implemented strictly via a real Custom Launcher (CATEGORY_HOME), never by claiming a standard overlay can draw behind another launcher's icons.
- Voice templates stay strictly local (EncryptedSharedPreferences AES-256 on Android; localStorage on web) with zero hidden recording.

## 11. Known Android Limitations (Be Honest Always)
- Android forbids silently granting AccessibilityService, SYSTEM_ALERT_WINDOW, Default Home Launcher, or Battery Optimization exemption; the user must manually approve each in Android Settings.
- Background microphone listening cannot be guaranteed uninterrupted on every OEM (Xiaomi, Samsung, Oppo, Vivo) after force-stop or strict Doze mode.
- AccessibilityService cannot and must not read FLAG_SECURE banking screens or password inputs.
- Offline Urdu/Pashto OCR is NOT claimed working until tested with real Urdu/Pashto samples on physical Android hardware.

## 12. Exact Next Development Task
${nextTask}

INSTRUCTIONS FOR NEXT ASSISTANT:
Continue this SAME project without restarting from scratch. Preserve all verified features and the Permanent Approved AI Orb visual design. Never invent completed work or claim untested Android device features are working.`;
  }, [ownerProfile, permissions, language, latestErrors, nextTask]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([generatedPrompt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hidayat-ai-continuation-prompt.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-slate-800/90 bg-[#0d1222] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-white">
              Generate New Chat Continuation Prompt
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Always-updated, honest continuation brief containing all 12 required project sections—ready to paste into a new chat without repeating completed work.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied Prompt' : 'Copy Continuation Prompt'}
            </button>
            <button
              type="button"
              onClick={handleDownloadTxt}
              className="min-h-[44px] px-4 rounded-xl border border-slate-700 bg-[#080c18] hover:bg-slate-800 text-xs font-medium text-slate-200 flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Export .txt
            </button>
          </div>
        </div>

        {/* Editable fields for Latest Errors and Exact Next Task */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block">
            <span className="block text-xs font-medium text-slate-300 mb-1.5">
              Latest Errors / Device Test Notes (Section 8)
            </span>
            <textarea
              rows={2}
              value={latestErrors}
              onChange={(e) => setLatestErrors(e.target.value)}
              className="w-full p-3 rounded-xl bg-[#070a14] border border-slate-700/80 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
            />
          </label>
          <label className="block">
            <span className="block text-xs font-medium text-slate-300 mb-1.5">
              Exact Next Development Task (Section 12)
            </span>
            <textarea
              rows={2}
              value={nextTask}
              onChange={(e) => setNextTask(e.target.value)}
              className="w-full p-3 rounded-xl bg-[#070a14] border border-slate-700/80 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
            />
          </label>
        </div>

        {/* Copy-Ready Prompt Output */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Live Continuation Prompt · Synced with current enrollment & setup progress</span>
            <span className="font-mono tabular-nums flex items-center gap-1.5">
              <RefreshCw className="w-3 h-3 text-blue-400" />
              {generatedPrompt.length.toLocaleString()} chars
            </span>
          </div>
          <pre className="p-5 rounded-2xl bg-[#070a14] border border-slate-800 text-xs font-mono leading-relaxed text-slate-200 whitespace-pre-wrap max-h-[540px] overflow-y-auto select-all">
            {generatedPrompt}
          </pre>
        </div>
      </section>
    </div>
  );
}
