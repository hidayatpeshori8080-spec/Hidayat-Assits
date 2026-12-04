import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function normalizeError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY')) {
    return { status: 503, message: 'Server API key is not configured. Check Settings > Secrets.' };
  }
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED')) {
    return { status: 403, message: 'API permission denied. Please verify your API key in Settings > Secrets.' };
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return { status: 429, message: 'Rate limit reached. Please retry shortly or use Offline Basic Commands.' };
  }
  if (raw.includes('400') || raw.includes('API_KEY_INVALID')) {
    return { status: 400, message: 'Invalid request or API key. Check Settings > Secrets.' };
  }
  return { status: 500, message: raw || 'Unexpected server error.' };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'hidayat-ai' });
  });

  // 1. Multilingual Voice Assistant Intent + Response Endpoint
  app.post('/api/assistant/command', async (req, res) => {
    try {
      const {
        transcript,
        language = 'ur',
        wakeWord = 'Hey Hidayat',
        screenContext = '',
        history = [],
        ownerVerified = false,
        strictLanguage = true,
      } = req.body ?? {};

      if (typeof transcript !== 'string' || !transcript.trim()) {
        res.status(400).json({ error: 'Command text is required.' });
        return;
      }

      const ai = getAiClient();
      const langNames: Record<string, string> = {
        en: 'English',
        ur: 'Urdu (natural conversational Urdu script with warm, human pronunciation — never robotic)',
        ps: 'Pashto (natural conversational Pashto script — warm and human, never robotic)',
      };
      const preferredLangLabel = langNames[language] ?? 'Urdu';

      const recentHistory = Array.isArray(history)
        ? history
            .slice(-6)
            .map((h: { role?: string; text?: string }) => `${h.role === 'user' ? 'User' : 'Hidayat AI'}: ${h.text ?? ''}`)
            .join('\n')
        : '';

      const systemInstruction = `You are Hidayat AI, a warm, respectful, natural-sounding voice assistant designed especially for blind and disabled users, fluent in Urdu, Pashto, and English.
Wake word configured: "${wakeWord}".
Selected active language: ${preferredLangLabel} (code: "${language}").
Strict language lock: ${strictLanguage ? 'ON — You MUST reply ONLY in ' + preferredLangLabel + ' and set replyLanguage="' + language + '" unless the user explicitly asks to switch language.' : 'OFF'}.
Owner voice verification status: ${ownerVerified ? 'Owner voice matched' : 'Unverified or uncertain speaker'}.

Rules:
- Understand natural commands in English, Urdu (Arabic script or Roman Urdu like "YouTube kholo", "Volume kam karo", "Screen par kya likha hai?", "Camera kholo"), and Pashto (Arabic script or Roman Pashto like "YouTube kholas ka", "Awaz kam ka", "Pa screen sa likali di").
- Always sound genuine, natural, and helpful—short, clear sentences so spoken Text-to-Speech never sounds robotic.
- Only change replyLanguage if the user explicitly asks to switch to Urdu, Pashto, or English; then set action="SWITCH_LANGUAGE", target="ur"|"ps"|"en".
- Supported actions:
  - OPEN_APP (target: app id from [youtube, whatsapp, camera, phone, messages, settings, maps, browser, notes, reader])
  - VOLUME_DOWN, VOLUME_UP, VOLUME_MUTE
  - OPEN_CAMERA (opens Camera OCR & Translation)
  - READ_SCREEN (reads current accessible screen elements aloud)
  - SWITCH_LANGUAGE (target: "ur" | "ps" | "en")
  - NAV_BACK, NAV_HOME, NAV_RECENTS
  - OPEN_SETTINGS (sensitive — requiresPinConfirmation: true)
  - GENERATE_CONTINUATION (opens the New Chat Continuation Prompt generator)
  - NONE (conversational reply)
- Security & Honesty:
  - Set requiresPinConfirmation=true for sensitive or destructive actions (opening security settings, sending messages, modifying voice enrollment, clearing data).
  - Never pretend to bypass Android lock screens or read protected/banking screens.
  - Keep spoken replies concise (1-3 clear sentences) so Text-to-Speech sounds natural and crisp.
  - If asked what is on the screen, use the provided screenContext to summarize visible buttons and labels clearly.`;

      const prompt = [
        recentHistory ? `Recent conversation:\n${recentHistory}\n` : '',
        screenContext ? `Accessible current screen summary:\n${screenContext}\n` : '',
        `Spoken/typed input: "${transcript.trim()}"`,
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: 'Concise natural spoken reply in the appropriate language (Urdu, Pashto, or English).',
              },
              replyLanguage: {
                type: Type.STRING,
                description: 'ISO language code of the reply: ur, ps, or en.',
              },
              action: {
                type: Type.STRING,
                description:
                  'One of NONE, OPEN_APP, VOLUME_DOWN, VOLUME_UP, VOLUME_MUTE, OPEN_CAMERA, READ_SCREEN, SWITCH_LANGUAGE, NAV_BACK, NAV_HOME, NAV_RECENTS, OPEN_SETTINGS, GENERATE_CONTINUATION.',
              },
              target: {
                type: Type.STRING,
                description: 'Optional target identifier (e.g. youtube, whatsapp, ur, ps, en) or empty string.',
              },
              requiresPinConfirmation: {
                type: Type.BOOLEAN,
                description: 'True if the action is sensitive or destructive and requires Owner PIN/biometric confirmation.',
              },
              confirmationReason: {
                type: Type.STRING,
                description: 'Short explanation of why confirmation is required, or empty string.',
              },
            },
            required: ['reply', 'replyLanguage', 'action', 'target', 'requiresPinConfirmation', 'confirmationReason'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (err) {
      const { status, message } = normalizeError(err);
      res.status(status).json({ error: message });
    }
  });

  // 2. Multimodal Camera OCR + Multilingual Translation (Urdu, Pashto, English)
  app.post('/api/ocr/translate', async (req, res) => {
    try {
      const { imageBase64, mimeType = 'image/jpeg', targetLanguage = 'ur' } = req.body ?? {};
      if (typeof imageBase64 !== 'string' || imageBase64.length < 32) {
        res.status(400).json({ error: 'A valid captured image is required for OCR.' });
        return;
      }

      const ai = getAiClient();
      const langNames: Record<string, string> = {
        en: 'English',
        ur: 'Urdu (proper right-to-left Urdu script)',
        ps: 'Pashto (proper right-to-left Pashto script)',
      };
      const targetName = langNames[targetLanguage] ?? 'Urdu';

      const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: typeof mimeType === 'string' && mimeType.startsWith('image/') ? mimeType : 'image/jpeg',
                data: cleanBase64,
              },
            },
            {
              text: `Inspect this camera image carefully for printed or handwritten text in English, Urdu, Pashto, or Arabic script.
1. Assess image quality honestly ("good", "blurry", "low_light", or "no_text").
2. Extract all readable text faithfully in its original script (preserve right-to-left Urdu/Pashto characters cleanly). If unreadable, return an empty string and give practical retry guidance.
3. Detect the primary source language ("en", "ur", "ps", "mixed", or "unknown").
4. Translate the extracted text accurately into ${targetName}.`,
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              quality: {
                type: Type.STRING,
                description: 'One of good, blurry, low_light, no_text.',
              },
              qualityGuidance: {
                type: Type.STRING,
                description: 'Short, helpful advice on camera framing, focus, or lighting.',
              },
              detectedLanguage: {
                type: Type.STRING,
                description: 'Detected source language code: en, ur, ps, mixed, or unknown.',
              },
              extractedText: {
                type: Type.STRING,
                description: 'Exact text extracted from the image in its original script.',
              },
              translatedText: {
                type: Type.STRING,
                description: 'Accurate translation into the requested target language.',
              },
              isRtlSource: {
                type: Type.BOOLEAN,
                description: 'True if extractedText is primarily right-to-left (Urdu/Pashto/Arabic).',
              },
            },
            required: ['quality', 'qualityGuidance', 'detectedLanguage', 'extractedText', 'translatedText', 'isRtlSource'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const { status, message } = normalizeError(err);
      res.status(status).json({ error: message });
    }
  });

  // 3. Fallback Audio Transcription for Browsers Without SpeechRecognition
  app.post('/api/assistant/transcribe', async (req, res) => {
    try {
      const { audioBase64, mimeType = 'audio/webm', preferredLanguage = 'en' } = req.body ?? {};
      if (typeof audioBase64 !== 'string' || audioBase64.length < 32) {
        res.status(400).json({ error: 'Audio recording is required.' });
        return;
      }

      const ai = getAiClient();
      const cleanBase64 = audioBase64.includes(',') ? audioBase64.split(',')[1] : audioBase64;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: typeof mimeType === 'string' && mimeType.startsWith('audio/') ? mimeType : 'audio/webm',
                data: cleanBase64,
              },
            },
            {
              text: `Transcribe this short voice assistant command verbatim. The speaker may use Urdu, Pashto, or English (preferred hint: ${preferredLanguage}), and may start with the wake phrase "Hey Hidayat". Return only the plain transcript text with no extra commentary.`,
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      res.json({ transcript: (response.text ?? '').trim() });
    } catch (err) {
      const { status, message } = normalizeError(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Hidayat AI server running at http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start Hidayat AI server:', err);
  process.exit(1);
});
