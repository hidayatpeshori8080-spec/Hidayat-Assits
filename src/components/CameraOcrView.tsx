import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Copy,
  RefreshCw,
  Upload,
  Volume2,
  AlertCircle,
} from 'lucide-react';
import type { LanguageCode, OcrResult } from '../types';

interface CameraOcrViewProps {
  defaultTargetLanguage: LanguageCode;
  onSpeakText: (text: string, lang: LanguageCode) => void;
  onCameraPermissionChange: (status: 'granted' | 'denied') => void;
}

export function CameraOcrView({
  defaultTargetLanguage,
  onSpeakText,
  onCameraPermissionChange,
}: CameraOcrViewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [targetLanguage, setTargetLanguage] = useState<LanguageCode>(defaultTargetLanguage);
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null);
  const [localLightHint, setLocalLightHint] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [ocrResult, setOcrResult] = useState<OcrResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'src' | 'tr' | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const startCamera = async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg('Live camera capture is unavailable in this browser. Use Upload Image instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      onCameraPermissionChange('granted');
      setCameraActive(true);
      setCapturedPreview(null);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      onCameraPermissionChange('denied');
      setErrorMsg(
        'Camera permission was denied or no camera device was found. Grant camera access or upload a photo of text below.',
      );
    }
  };

  const evaluateLuminance = (ctx: CanvasRenderingContext2D, width: number, height: number): string | null => {
    try {
      const sample = ctx.getImageData(0, 0, Math.min(width, 320), Math.min(height, 180)).data;
      let totalLum = 0;
      const pixels = sample.length / 4;
      for (let i = 0; i < sample.length; i += 4) {
        totalLum += 0.2126 * sample[i] + 0.7152 * sample[i + 1] + 0.0722 * sample[i + 2];
      }
      const avg = totalLum / Math.max(1, pixels);
      if (avg < 45) return 'Image looks dark — add more light or move closer to the text.';
      if (avg > 235) return 'Image looks overexposed — tilt slightly to reduce glare.';
      return null;
    } catch {
      return null;
    }
  };

  const runOcrAndTranslate = async (dataUrl: string, mimeType: string) => {
    setIsScanning(true);
    setErrorMsg(null);
    setOcrResult(null);
    try {
      const resp = await fetch('/api/ocr/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType,
          targetLanguage,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'OCR request failed.');
      }
      setOcrResult(data as OcrResult);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete OCR and translation.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.videoWidth === 0) {
      setErrorMsg('Camera stream is not ready yet. Wait a moment and tap Capture again.');
      return;
    }
    const maxW = 1280;
    const scale = Math.min(1, maxW / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    setLocalLightHint(evaluateLuminance(ctx, canvas.width, canvas.height));

    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    setCapturedPreview(dataUrl);
    stopCamera();
    void runOcrAndTranslate(dataUrl, 'image/jpeg');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select an image file (JPEG, PNG, or WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      stopCamera();
      setCapturedPreview(dataUrl);
      setLocalLightHint(null);
      void runOcrAndTranslate(dataUrl, file.type);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCopy = async (text: string, which: 'src' | 'tr') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(which);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const isTargetRtl = targetLanguage === 'ur' || targetLanguage === 'ps';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT: Camera Viewport & Capture Controls */}
      <section className="lg:col-span-6 rounded-3xl border border-slate-800/90 bg-[#0d1222] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-white">
              Camera OCR & Translation
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Capture printed or handwritten English, Urdu, or Pashto text, translate it, and listen aloud.
            </p>
          </div>
        </div>

        {/* Target Translation Language Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="text-xs font-medium text-slate-300">Translate Into</span>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#070a14] border border-slate-800">
            {([
              { code: 'ur', label: 'اردو (Urdu)' },
              { code: 'ps', label: 'پښتو (Pashto)' },
              { code: 'en', label: 'English' },
            ] as const).map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => setTargetLanguage(item.code)}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  targetLanguage === item.code
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Camera / Captured Frame Viewport */}
        <div className="relative aspect-[4/3] w-full rounded-2xl border border-slate-800 bg-[#070a14] overflow-hidden flex items-center justify-center">
          {cameraActive ? (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              {/* Subtle framing guide for crisp OCR alignment */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-6 rounded-xl border border-blue-400/50"
              />
            </>
          ) : capturedPreview ? (
            <img
              src={capturedPreview}
              alt="Captured document frame for OCR"
              className="w-full h-full object-contain bg-black/50"
            />
          ) : (
            <div className="text-center px-6 space-y-2">
              <Camera className="w-10 h-10 text-slate-500 mx-auto" />
              <p className="text-sm font-medium text-slate-300">Camera Ready</p>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                Start your camera to scan signs, documents, or Urdu/Pashto pages—or upload an image from your device.
              </p>
            </div>
          )}
          <canvas ref={canvasRef} className="hidden" />
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          {!cameraActive ? (
            <button
              type="button"
              onClick={startCamera}
              className="min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Camera className="w-4 h-4" />
              Open Camera
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleCaptureFrame}
                disabled={isScanning}
                className="min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-xs font-semibold text-white flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Camera className="w-4 h-4" />
                Capture & Translate
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="min-h-[44px] px-4 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <CameraOff className="w-4 h-4" />
                Stop Camera
              </button>
            </>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isScanning}
            className="min-h-[44px] px-4 rounded-xl border border-slate-700 bg-[#080c18] hover:bg-slate-800 disabled:opacity-50 text-xs font-medium text-slate-200 flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            Upload Image
          </button>

          {capturedPreview && !cameraActive && (
            <button
              type="button"
              disabled={isScanning}
              onClick={() => void runOcrAndTranslate(capturedPreview, 'image/jpeg')}
              className="min-h-[44px] px-4 rounded-xl border border-violet-500/40 bg-violet-600/20 hover:bg-violet-600/30 disabled:opacity-50 text-xs font-medium text-violet-100 flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 ${isScanning ? 'animate-spin' : ''}`} />
              Re-translate
            </button>
          )}
        </div>

        {localLightHint && (
          <p className="text-xs text-amber-200 bg-amber-950/30 border border-amber-500/30 rounded-xl px-3.5 py-2.5">
            {localLightHint}
          </p>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-950/35 px-4 py-3 text-xs text-rose-200 flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </section>

      {/* RIGHT: Extracted Text, RTL Translation & Speech Output */}
      <section className="lg:col-span-6 rounded-3xl border border-slate-800/90 bg-[#0d1222] p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-semibold text-white">Recognized & Translated Text</h2>
          {ocrResult && (
            <span className="text-xs text-slate-400">
              Quality: {ocrResult.quality.replace('_', ' ')} · Source: {ocrResult.detectedLanguage.toUpperCase()}
            </span>
          )}
        </div>

        {isScanning ? (
          <div className="py-16 text-center space-y-3">
            <RefreshCw className="w-7 h-7 text-blue-400 animate-spin mx-auto" />
            <p className="text-sm text-slate-300">Recognizing text and translating...</p>
          </div>
        ) : ocrResult ? (
          <div className="space-y-5">
            {/* Quality Guidance */}
            <div className="rounded-2xl border border-slate-800 bg-[#080c18] p-4 flex items-start gap-3">
              <CheckCircle2
                className={`w-4 h-4 mt-0.5 shrink-0 ${
                  ocrResult.quality === 'good' ? 'text-emerald-400' : 'text-amber-400'
                }`}
              />
              <p className="text-xs text-slate-300 leading-relaxed">{ocrResult.qualityGuidance}</p>
            </div>

            {/* Source Extracted Text */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-300">Extracted Text</h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!ocrResult.extractedText}
                    onClick={() =>
                      onSpeakText(
                        ocrResult.extractedText,
                        ocrResult.detectedLanguage === 'ur'
                          ? 'ur'
                          : ocrResult.detectedLanguage === 'ps'
                            ? 'ps'
                            : 'en',
                      )
                    }
                    className="min-h-[36px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs text-slate-200 flex items-center gap-1.5"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    Read Aloud
                  </button>
                  <button
                    type="button"
                    disabled={!ocrResult.extractedText}
                    onClick={() => void handleCopy(ocrResult.extractedText, 'src')}
                    className="min-h-[36px] px-3 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedKey === 'src' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
              <div
                dir={ocrResult.isRtlSource ? 'rtl' : 'ltr'}
                className={`min-h-[96px] rounded-2xl border border-slate-800 bg-[#070a14] p-4 text-sm text-slate-100 whitespace-pre-wrap ${
                  ocrResult.isRtlSource ? 'font-rtl text-base' : ''
                }`}
              >
                {ocrResult.extractedText || 'No legible text detected. Adjust focus or lighting and retry.'}
              </div>
            </div>

            {/* Translated Text */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-300">
                  Translation ({targetLanguage === 'ur' ? 'Urdu' : targetLanguage === 'ps' ? 'Pashto' : 'English'})
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!ocrResult.translatedText}
                    onClick={() => onSpeakText(ocrResult.translatedText, targetLanguage)}
                    className="min-h-[36px] px-3 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-xs font-semibold text-white flex items-center gap-1.5"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    Read Translation Aloud
                  </button>
                  <button
                    type="button"
                    disabled={!ocrResult.translatedText}
                    onClick={() => void handleCopy(ocrResult.translatedText, 'tr')}
                    className="min-h-[36px] px-3 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedKey === 'tr' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
              <div
                dir={isTargetRtl ? 'rtl' : 'ltr'}
                className={`min-h-[96px] rounded-2xl border border-blue-500/30 bg-blue-950/20 p-4 text-sm text-white whitespace-pre-wrap ${
                  isTargetRtl ? 'font-rtl text-lg' : ''
                }`}
              >
                {ocrResult.translatedText || 'Translation will appear here once text is captured.'}
              </div>
            </div>
          </div>
        ) : (
          <div className="py-14 text-center space-y-2 rounded-2xl border border-slate-800/70 bg-[#080c18] px-5">
            <p className="text-sm font-medium text-slate-300">No scan yet</p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
              Capture an image using your camera or upload a photo containing English, Urdu, or Pashto text. Results support right-to-left script rendering and voice playback.
            </p>
          </div>
        )}

        <p className="text-xs text-slate-500 leading-relaxed pt-2 border-t border-slate-800/80">
          Honest device note: In this web companion, OCR and Urdu/Pashto translation run via the live server-side multimodal endpoint. In the exported Android Kotlin CameraX module, offline Urdu/Pashto Tesseract OCR models (<span className="font-mono">urd.traineddata</span>, <span className="font-mono">pus.traineddata</span>) are marked unverified until tested on a physical Android phone.
        </p>
      </section>
    </div>
  );
}
