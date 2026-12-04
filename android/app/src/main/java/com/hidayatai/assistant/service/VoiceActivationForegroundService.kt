package com.hidayatai.assistant.service

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.media.AudioManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.hidayatai.assistant.accessibility.HidayatAccessibilityService
import com.hidayatai.assistant.data.HidayatPrefs
import com.hidayatai.assistant.ocr.CameraVisionActivity
import com.hidayatai.assistant.voice.NaturalVoiceHelper
import com.hidayatai.assistant.wallpaper.OrbStateBus
import com.hidayatai.assistant.wallpaper.OrbVisualMode
import java.util.Locale

/**
 * Silent-Standby Foreground Voice Service.
 * NEVER responds to ambient noise or random voices.
 * Activates ONLY when the user double-taps the center AI Orb behind original icons (or optional bubble):
 * 1. Speaks the natural greeting strictly in the user's chosen language ("Hey, main Hidayat hoon...").
 * 2. Immediately listens for the user's command in that exact language.
 * 3. Executes the permitted Android mobile action directly and returns to silent dimmed standby.
 */
class VoiceActivationForegroundService : Service() {

    private val mainHandler = Handler(Looper.getMainLooper())
    private val prefs by lazy { HidayatPrefs(this) }
    private var speechRecognizer: SpeechRecognizer? = null
    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private var pendingGreetingSession = false

    companion object {
        const val CHANNEL_ID = "hidayat_voice_assistant"
        const val NOTIFICATION_ID = 1001
        const val ACTION_DOUBLE_TAP_WAKE = "com.hidayatai.assistant.ACTION_DOUBLE_TAP_WAKE"
        private const val UTTERANCE_GREETING = "hidayat_greeting_done"
        private const val UTTERANCE_REPLY = "hidayat_reply_done"

        fun triggerDoubleTapSession(context: Context) {
            val intent = Intent(context, VoiceActivationForegroundService::class.java).apply {
                action = ACTION_DOUBLE_TAP_WAKE
            }
            ContextCompat.startForegroundService(context, intent)
        }
    }

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
        tts = TextToSpeech(this) { status ->
            ttsReady = status == TextToSpeech.SUCCESS
            if (ttsReady) {
                applyStrictVoiceConfig()
                tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(utteranceId: String?) {
                        OrbStateBus.mode.value = OrbVisualMode.SPEAKING
                    }

                    override fun onDone(utteranceId: String?) {
                        if (utteranceId == UTTERANCE_GREETING) {
                            mainHandler.post { startSingleVoiceCapture() }
                        } else {
                            OrbStateBus.mode.value = OrbVisualMode.IDLE
                        }
                    }

                    @Deprecated("Deprecated in Java")
                    override fun onError(utteranceId: String?) {
                        if (utteranceId == UTTERANCE_GREETING) {
                            mainHandler.post { startSingleVoiceCapture() }
                        } else {
                            OrbStateBus.mode.value = OrbVisualMode.IDLE
                        }
                    }
                })
                if (pendingGreetingSession) {
                    pendingGreetingSession = false
                    mainHandler.post { speakGreetingThenListen() }
                }
            }
        }
    }

    private fun applyStrictVoiceConfig() {
        val engine = tts ?: return
        NaturalVoiceHelper.configureNaturalVoice(
            tts = engine,
            language = prefs.selectedLanguage,
            rate = prefs.speechRate,
            pitch = prefs.voicePitch
        )
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val hasMic = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED

        if (!hasMic) {
            OrbStateBus.mode.value = OrbVisualMode.IDLE
            stopSelf()
            return START_NOT_STICKY
        }

        val triggeredByDoubleTap = intent?.action == ACTION_DOUBLE_TAP_WAKE
        val statusText = if (triggeredByDoubleTap) {
            "Active — Listening after Center Orb double-tap"
        } else {
            "Silent Standby — Double-tap center AI Orb to speak"
        }

        val notification = buildNotification(statusText)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }

        if (triggeredByDoubleTap) {
            mainHandler.post { speakGreetingThenListen() }
        } else {
            OrbStateBus.mode.value = OrbVisualMode.IDLE
        }

        return START_STICKY
    }

    private fun speakGreetingThenListen() {
        speechRecognizer?.cancel()
        if (!ttsReady || tts == null) {
            pendingGreetingSession = true
            return
        }
        applyStrictVoiceConfig()
        val greeting = NaturalVoiceHelper.phrase(prefs.selectedLanguage, "greeting")
        OrbStateBus.mode.value = OrbVisualMode.SPEAKING
        tts?.speak(greeting, TextToSpeech.QUEUE_FLUSH, null, UTTERANCE_GREETING)
    }

    private fun startSingleVoiceCapture() {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            OrbStateBus.mode.value = OrbVisualMode.IDLE
            return
        }

        val lang = prefs.selectedLanguage
        speechRecognizer?.destroy()
        speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this).apply {
            setRecognitionListener(object : RecognitionListener {
                override fun onReadyForSpeech(params: Bundle?) {
                    OrbStateBus.mode.value = OrbVisualMode.LISTENING
                }

                override fun onBeginningOfSpeech() {}

                override fun onRmsChanged(rmsdB: Float) {
                    val normalized = ((rmsdB + 2f) / 12f).coerceIn(0f, 1f)
                    OrbStateBus.audioAmplitude.value = normalized
                }

                override fun onBufferReceived(buffer: ByteArray?) {}

                override fun onEndOfSpeech() {
                    OrbStateBus.audioAmplitude.value = 0f
                    OrbStateBus.mode.value = OrbVisualMode.PROCESSING
                }

                override fun onError(error: Int) {
                    OrbStateBus.audioAmplitude.value = 0f
                    OrbStateBus.mode.value = OrbVisualMode.IDLE
                    if (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                        speakReply(NaturalVoiceHelper.phrase(lang, "no_speech"))
                    }
                }

                override fun onResults(results: Bundle?) {
                    OrbStateBus.audioAmplitude.value = 0f
                    val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                    val spoken = matches?.firstOrNull()?.trim().orEmpty()
                    if (spoken.isNotEmpty()) {
                        executeSpokenCommand(spoken)
                    } else {
                        OrbStateBus.mode.value = OrbVisualMode.IDLE
                    }
                }

                override fun onPartialResults(partialResults: Bundle?) {}
                override fun onEvent(eventType: Int, params: Bundle?) {}
            })
        }

        val recIntent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang.localeTag)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang.localeTag)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false)
        }
        speechRecognizer?.startListening(recIntent)
    }

    private fun executeSpokenCommand(rawCommand: String) {
        val lang = prefs.selectedLanguage
        val lower = rawCommand.lowercase(Locale.ROOT)
        val a11y = HidayatAccessibilityService.instance
        val audio = getSystemService(Context.AUDIO_SERVICE) as? AudioManager

        when {
            // Camera Vision & Text Reading for Blind Users
            lower.contains("camera") || lower.contains("parh") || lower.contains("samne") ||
                rawCommand.contains("کیمرہ") || rawCommand.contains("کیمره") ||
                rawCommand.contains("پڑھ") || rawCommand.contains("ولوله") -> {
                val camIntent = Intent(this, CameraVisionActivity::class.java).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    putExtra(CameraVisionActivity.EXTRA_AUTO_SCAN, true)
                }
                startActivity(camIntent)
                speakReply(NaturalVoiceHelper.phrase(lang, "camera_opening"))
            }

            // Read Screen Aloud
            lower.contains("screen") || lower.contains("kya likha") || lower.contains("read") ||
                rawCommand.contains("اسکرین") || rawCommand.contains("سکرین") -> {
                val items = a11y?.readAccessibleScreenSummary(25).orEmpty()
                if (items.isEmpty()) {
                    speakReply(NaturalVoiceHelper.phrase(lang, "screen_empty"))
                } else {
                    speakReply(items.joinToString(". "))
                }
            }

            // Click button by label (e.g. "click send", "send dabao", "کلک")
            lower.startsWith("click ") || lower.startsWith("tap ") || lower.contains("dabao") -> {
                val target = rawCommand
                    .replace(Regex("(?i)(click|tap|par|dabao|karo)"), "")
                    .trim()
                val ok = a11y?.clickElementByLabel(target) == true
                speakReply(
                    NaturalVoiceHelper.phrase(lang, if (ok) "clicked" else "not_found", target)
                )
            }

            // Type text into active input field (e.g. "type hello", "likho salam")
            lower.startsWith("type ") || lower.startsWith("likho ") || rawCommand.startsWith("لکھو ") -> {
                val content = rawCommand
                    .replaceFirst(Regex("(?i)^(type|likho|لکھو)\\s+"), "")
                    .trim()
                if (content.isNotEmpty() && a11y?.typeTextInFocusedField(content) == true) {
                    speakReply(NaturalVoiceHelper.phrase(lang, "typed"))
                } else {
                    speakReply(NaturalVoiceHelper.phrase(lang, "not_found", content))
                }
            }

            // Popular Apps
            lower.contains("youtube") || rawCommand.contains("یوٹیوب") || rawCommand.contains("یوټیوب") -> {
                launchPackage("com.google.android.youtube", "YouTube")
            }
            lower.contains("whatsapp") || rawCommand.contains("واٹس ایپ") || rawCommand.contains("واټس اپ") -> {
                launchPackage("com.whatsapp", "WhatsApp")
            }
            lower.contains("phone") || lower.contains("call") || lower.contains("dial") || rawCommand.contains("فون") -> {
                startActivity(Intent(Intent.ACTION_DIAL).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                speakReply(NaturalVoiceHelper.phrase(lang, "opening", "Phone"))
            }
            lower.contains("settings") || rawCommand.contains("ترتیبات") -> {
                startActivity(Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                speakReply(NaturalVoiceHelper.phrase(lang, "opening", "Settings"))
            }

            // Volume Control
            lower.contains("volume kam") || lower.contains("volume down") || lower.contains("awaz kam") ||
                rawCommand.contains("آواز کم") || rawCommand.contains("غږ کم") -> {
                audio?.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_LOWER, AudioManager.FLAG_SHOW_UI)
                speakReply(NaturalVoiceHelper.phrase(lang, "vol_down"))
            }
            lower.contains("volume zyada") || lower.contains("volume up") || lower.contains("awaz barhao") ||
                rawCommand.contains("آواز زیادہ") || rawCommand.contains("غږ زیات") -> {
                audio?.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_RAISE, AudioManager.FLAG_SHOW_UI)
                speakReply(NaturalVoiceHelper.phrase(lang, "vol_up"))
            }
            lower.contains("mute") || lower.contains("silent") || rawCommand.contains("خاموش") -> {
                audio?.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_MUTE, AudioManager.FLAG_SHOW_UI)
                speakReply(NaturalVoiceHelper.phrase(lang, "muted"))
            }

            // Navigation & Gestures
            lower.contains("back") || lower.contains("wapas") || rawCommand.contains("واپس") || rawCommand.contains("شاته") -> {
                a11y?.navigateBack()
                speakReply(NaturalVoiceHelper.phrase(lang, "back"))
            }
            lower.contains("home") || rawCommand.contains("ہوم") || rawCommand.contains("کور") -> {
                a11y?.navigateHome()
                speakReply(NaturalVoiceHelper.phrase(lang, "home"))
            }
            lower.contains("recent") || rawCommand.contains("حالیہ") -> {
                a11y?.openRecents()
                speakReply(NaturalVoiceHelper.phrase(lang, "recents"))
            }
            lower.contains("notification") || rawCommand.contains("نوٹیفکیشن") || rawCommand.contains("خبرتیا") -> {
                a11y?.openNotifications()
                speakReply(NaturalVoiceHelper.phrase(lang, "notifications"))
            }
            lower.contains("scroll up") || lower.contains("upar") || rawCommand.contains("اوپر") || rawCommand.contains("پورته") -> {
                a11y?.scrollBackward()
                speakReply(NaturalVoiceHelper.phrase(lang, "scroll_up"))
            }
            lower.contains("scroll") || lower.contains("neeche") || rawCommand.contains("نیچے") || rawCommand.contains("لاندې") -> {
                a11y?.scrollForward()
                speakReply(NaturalVoiceHelper.phrase(lang, "scroll_down"))
            }

            // Fuzzy match ANY installed app on the device
            else -> {
                if (!tryLaunchInstalledAppByName(lower)) {
                    speakReply(NaturalVoiceHelper.phrase(lang, "unrecognized", rawCommand))
                }
            }
        }
    }

    private fun launchPackage(packageName: String, label: String) {
        val lang = prefs.selectedLanguage
        val launch = packageManager.getLaunchIntentForPackage(packageName)
        if (launch != null) {
            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            startActivity(launch)
            speakReply(NaturalVoiceHelper.phrase(lang, "opening", label))
        } else {
            speakReply(NaturalVoiceHelper.phrase(lang, "not_installed", label))
        }
    }

    private fun tryLaunchInstalledAppByName(spokenLower: String): Boolean {
        val lang = prefs.selectedLanguage
        val mainIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        val apps = packageManager.queryIntentActivities(mainIntent, 0)
        for (info in apps) {
            val appLabel = info.loadLabel(packageManager).toString()
            if (appLabel.length >= 3 && spokenLower.contains(appLabel.lowercase(Locale.ROOT))) {
                val launch = packageManager.getLaunchIntentForPackage(info.activityInfo.packageName)
                if (launch != null) {
                    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    startActivity(launch)
                    speakReply(NaturalVoiceHelper.phrase(lang, "opening", appLabel))
                    return true
                }
            }
        }
        return false
    }

    private fun speakReply(message: String) {
        if (!ttsReady || tts == null) {
            OrbStateBus.mode.value = OrbVisualMode.IDLE
            return
        }
        applyStrictVoiceConfig()
        OrbStateBus.mode.value = OrbVisualMode.SPEAKING
        tts?.speak(message, TextToSpeech.QUEUE_FLUSH, null, UTTERANCE_REPLY)
    }

    override fun onDestroy() {
        speechRecognizer?.destroy()
        tts?.shutdown()
        OrbStateBus.mode.value = OrbVisualMode.IDLE
        OrbStateBus.audioAmplitude.value = 0f
        super.onDestroy()
    }

    private fun buildNotification(statusText: String): Notification {
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Hidayat AI")
            .setContentText(statusText)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setOngoing(true)
            .setSilent(true)
            .build()
    }

    private fun createNotificationChannel() {
        val channel = NotificationChannel(
            CHANNEL_ID,
            "Hidayat AI Standby & Listening",
            NotificationManager.IMPORTANCE_LOW
        )
        getSystemService(NotificationManager::class.java)?.createNotificationChannel(channel)
    }

    override fun onBind(intent: Intent?): IBinder? = null
}

class BootRecoveryReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED ||
            intent.action == Intent.ACTION_MY_PACKAGE_REPLACED
        ) {
            val prefs = HidayatPrefs(context)
            if (prefs.backgroundAssistantEnabled) {
                val serviceIntent = Intent(context, VoiceActivationForegroundService::class.java)
                ContextCompat.startForegroundService(context, serviceIntent)
            }
        }
    }
}
