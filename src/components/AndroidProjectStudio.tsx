import { useState } from 'react';
import JSZip from 'jszip';
import { Check, Copy, Download, FileCode2, FolderTree, ShieldAlert } from 'lucide-react';
import { ANDROID_PACKAGE_NAME, ANDROID_PROJECT_FILES } from '../data/androidProjectFiles';

export function AndroidProjectStudio() {
  const [selectedPath, setSelectedPath] = useState(ANDROID_PROJECT_FILES[0].path);
  const [copied, setCopied] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [zipFeedback, setZipFeedback] = useState<string | null>(null);

  const selectedFile =
    ANDROID_PROJECT_FILES.find((f) => f.path === selectedPath) ?? ANDROID_PROJECT_FILES[0];

  const handleCopyFile = async () => {
    try {
      await navigator.clipboard.writeText(selectedFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownloadZip = async () => {
    setZipping(true);
    setZipFeedback(null);
    try {
      const zip = new JSZip();
      const root = zip.folder('hidayat-ai-android');
      if (!root) throw new Error('Unable to initialize ZIP archive.');

      for (const file of ANDROID_PROJECT_FILES) {
        root.file(file.path, file.content);
      }

      // Add root settings.gradle.kts so Android Studio recognizes the project structure immediately
      root.file(
        'settings.gradle.kts',
        `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "HidayatAI"
include(":app")
`,
      );

      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'hidayat-ai-android-kotlin-compose.zip';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setZipFeedback('Downloaded hidayat-ai-android-kotlin-compose.zip.');
    } catch (err) {
      setZipFeedback(err instanceof Error ? err.message : 'ZIP export failed.');
    } finally {
      setZipping(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Honest Notice & Export Action */}
      <section className="rounded-3xl border border-slate-800/90 bg-[#0d1222] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <h1 className="text-xl sm:text-2xl font-semibold text-white">
            Android Kotlin & Jetpack Compose Project
          </h1>
          <p className="text-sm text-slate-400">
            Package: <span className="font-mono text-slate-200">{ANDROID_PACKAGE_NAME}</span>
            <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
            <span>{ANDROID_PROJECT_FILES.length} Kotlin, Compose, Gradle & XML source files</span>
            <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
            <span className="text-amber-300">Gradle APK compile requires local Android Studio</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={zipping}
            onClick={() => void handleDownloadZip()}
            className="min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-xs font-semibold text-white flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            {zipping ? 'Creating ZIP...' : 'Download Android Project ZIP'}
          </button>
        </div>
      </section>

      {zipFeedback && (
        <p className="text-xs text-emerald-300 bg-emerald-950/35 border border-emerald-500/30 rounded-xl px-4 py-2.5">
          {zipFeedback}
        </p>
      )}

      {/* Honest Environment & Android Restrictions Banner */}
      <div className="rounded-2xl border border-amber-500/30 bg-amber-950/20 p-4 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div className="text-xs text-amber-100/90 space-y-1 leading-relaxed">
          <p className="font-semibold text-amber-200">Honest Build & Device Verification Notice</p>
          <p>
            This workspace runs in a Web/Node.js runtime without the Android SDK or Gradle daemon, so these Kotlin/Compose source files have not been compiled into a signed APK here. Download the ZIP, open it in Android Studio (JDK 17, compileSdk 35), and verify AccessibilityService, Custom Launcher home rendering, Floating Bubble overlay, wake-word Foreground Service, and Urdu/Pashto OCR on a physical Android phone.
          </p>
        </div>
      </div>

      {/* File Tree + Source Viewer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside
          aria-label="Android project source files"
          className="lg:col-span-4 rounded-3xl border border-slate-800/90 bg-[#0d1222] p-4 space-y-2"
        >
          <div className="flex items-center gap-2 px-2 pb-2 border-b border-slate-800/80">
            <FolderTree className="w-4 h-4 text-blue-400" />
            <h2 className="text-sm font-semibold text-white">Source Files</h2>
          </div>

          <div className="space-y-1">
            {ANDROID_PROJECT_FILES.map((file) => {
              const active = file.path === selectedFile.path;
              const shortName = file.path.split('/').pop() ?? file.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors min-h-[48px] ${
                    active
                      ? 'bg-blue-600/20 border border-blue-500/40 text-white'
                      : 'border border-transparent text-slate-300 hover:bg-slate-800/70 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <FileCode2 className="w-4 h-4 text-blue-400 shrink-0" />
                    <span className="text-xs font-mono font-medium truncate">{shortName}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5 truncate">{file.category}</p>
                </button>
              );
            })}
          </div>
        </aside>

        <section className="lg:col-span-8 rounded-3xl border border-slate-800/90 bg-[#0d1222] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-mono text-blue-300 truncate">{selectedFile.path}</p>
              <p className="text-xs text-slate-400 mt-0.5">{selectedFile.summary}</p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyFile()}
              className="min-h-[40px] px-3.5 rounded-xl border border-slate-700 bg-[#080c18] hover:bg-slate-800 text-xs font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied File' : 'Copy Code'}
            </button>
          </div>
          <pre className="p-5 overflow-x-auto text-xs font-mono leading-relaxed text-slate-200 bg-[#070a14] max-h-[540px]">
            <code>{selectedFile.content}</code>
          </pre>
        </section>
      </div>

      {/* APK Build, ZIP Export & GitHub Backup Instructions */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="rounded-2xl border border-slate-800/90 bg-[#0d1222] p-5 space-y-2">
          <h3 className="text-sm font-semibold text-white">01. APK Build Instructions</h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Extract the ZIP, open in Android Studio (JDK 17, SDK 35), run Gradle Sync, connect a physical Android device, and build with:
          </p>
          <pre className="p-3 rounded-xl bg-[#070a14] border border-slate-800 text-[11px] font-mono text-blue-200 overflow-x-auto">
            ./gradlew assembleDebug
          </pre>
        </div>

        <div className="rounded-2xl border border-slate-800/90 bg-[#0d1222] p-5 space-y-2">
          <h3 className="text-sm font-semibold text-white">02. Manual Android Settings</h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Android prohibits silent activation of Accessibility Service, Display Over Other Apps, Default Home Launcher, and Battery Optimization exceptions. The Setup Wizard opens each official Settings screen and verifies status in <span className="font-mono text-slate-200">ON_RESUME</span>.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800/90 bg-[#0d1222] p-5 space-y-2">
          <h3 className="text-sm font-semibold text-white">03. GitHub Backup Commands</h3>
          <pre className="p-3 rounded-xl bg-[#070a14] border border-slate-800 text-[11px] font-mono text-blue-200 overflow-x-auto">{`git init && git add .
git commit -m "Hidayat AI Android"
git branch -M main
git remote add origin <repo-url>
git push -u origin main`}</pre>
        </div>
      </section>
    </div>
  );
}
