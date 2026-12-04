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
import android.provider.MediaStore
import android.provider.Settings
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.hidayatai.assistant.accessibility.HidayatAccessibilityService
import com.hidayatai.assistant.wallpaper.OrbStateBus
import com.hidayatai.assistant.wallpaper.OrbVisualMode
import java.util.Locale

/**
 * Silent-standby Foreground Voice Service.
 * Stays completely quiet until the owner double-presses Volume Up (KEYCODE_VOLUME_UP x2),
 * then captures a single voice command, pulses the Live Wallpaper AI Orb behind original icons,
 * executes the requested Android action directly, and returns to silent standby.
 */
class VoiceActivationForegroundService : Service() {

    private val mainHandler = Handler(Looper.getMainLooper())
    private var speechRecognizer: SpeechRecognizer? = null
    private var tts: TextToSpeech? = null
    private var ttsReady = false

    companion object {
        const val CHANNEL_ID = "hidayat_voice_assistant"
        const val NOTIFICATION_ID = 1001
        const val ACTION_START_VOICE_COMMAND = "com.hidayatai.assistant.ACTION_START_VOICE_COMMAND"

        fun triggerSingleCommandListening(context: Context) {
            val intent = Intent(context, VoiceActivationForegroundService::class.java).apply {
                action = ACTION_START_VOICE_COMMAND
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
                tts?.language = Locale.forLanguageTag("ur-PK")
            }
        }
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

        val triggered = intent?.action == ACTION_START_VOICE_COMMAND
        val statusText = if (triggered) {
            "Listening for command (Volume + ×2)..."
        } else {
            "Standby — Press Volume + twice to speak"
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

        if (triggered) {
            mainHandler.post { startSingleVoiceCapture() }
        } else {
            OrbStateBus.mode.value = OrbVisualMode.IDLE
        }

        return START_STICKY
    }

    private fun startSingleVoiceCapture() {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            OrbStateBus.mode.value = OrbVisualMode.IDLE
            speakOut("Speech recognition is not available on this device.")
            return
        }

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
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ur-PK")
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false)
        }
        speechRecognizer?.startListening(recIntent)
    }

    private fun executeSpokenCommand(rawCommand: String) {
        val lower = rawCommand.lowercase(Locale.ROOT)
        val a11y = HidayatAccessibilityService.instance
        val audio = getSystemService(Context.AUDIO_SERVICE) as? AudioManager

        when {
            lower.contains("youtube") || rawCommand.contains("یوٹیوب") -> {
                launchAppOrSearch("com.google.android.youtube", "YouTube")
            }
            lower.contains("whatsapp") || rawCommand.contains("واٹس ایپ") -> {
                launchAppOrSearch("com.whatsapp", "WhatsApp")
            }
            lower.contains("camera") || rawCommand.contains("کیمرہ") || rawCommand.contains("کیمره") -> {
                startActivity(Intent(MediaStore.ACTION_IMAGE_CAPTURE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                speakOut("Camera open kar raha hoon")
            }
            lower.contains("settings") || rawCommand.contains("ترتیبات") -> {
                startActivity(Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                speakOut("Settings open kar raha hoon")
            }
            lower.contains("volume kam") || lower.contains("volume down") || lower.contains("awaz kam") -> {
                audio?.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_LOWER, AudioManager.FLAG_SHOW_UI)
                speakOut("Awaz kam kar di")
            }
            lower.contains("volume zyada") || lower.contains("volume up") || lower.contains("awaz barhao") -> {
                audio?.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_RAISE, AudioManager.FLAG_SHOW_UI)
                speakOut("Awaz barha di")
            }
            lower.contains("back") || lower.contains("wapas") || rawCommand.contains("واپس") -> {
                a11y?.navigateBack()
                speakOut("Wapas ja raha hoon")
            }
            lower.contains("home") || rawCommand.contains("ہوم") -> {
                a11y?.navigateHome()
                speakOut("Home screen par aa gaya")
            }
            lower.contains("recents") -> {
                a11y?.openRecents()
            }
            lower.contains("scroll") || lower.contains("neeche") -> {
                a11y?.scrollForward()
            }
            lower.contains("screen") || lower.contains("kya likha") || rawCommand.contains("اسکرین") -> {
                val items = a11y?.readAccessibleScreenSummary(12).orEmpty()
                if (items.isEmpty()) {
                    speakOut("Screen par koi readable text nahi mila")
                } else {
                    speakOut(items.joinToString(", "))
                }
            }
            else -> {
                if (!tryLaunchInstalledAppByName(lower)) {
                    speakOut("Command sun liya: $rawCommand")
                }
            }
        }
        OrbStateBus.mode.value = OrbVisualMode.IDLE
    }

    private fun launchAppOrSearch(packageName: String, label: String) {
        val launch = packageManager.getLaunchIntentForPackage(packageName)
        if (launch != null) {
            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            startActivity(launch)
            speakOut("$label open kar raha hoon")
        } else {
            speakOut("$label is phone mein install nahi hai")
        }
    }

    private fun tryLaunchInstalledAppByName(spokenLower: String): Boolean {
        val mainIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        val apps = packageManager.queryIntentActivities(mainIntent, 0)
        for (info in apps) {
            val appLabel = info.loadLabel(packageManager).toString().lowercase(Locale.ROOT)
            if (appLabel.length >= 3 && spokenLower.contains(appLabel)) {
                val launch = packageManager.getLaunchIntentForPackage(info.activityInfo.packageName)
                if (launch != null) {
                    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    startActivity(launch)
                    speakOut("$appLabel open kar raha hoon")
                    return true
                }
            }
        }
        return false
    }

    private fun speakOut(message: String) {
        if (!ttsReady) return
        OrbStateBus.mode.value = OrbVisualMode.SPEAKING
        tts?.speak(message, TextToSpeech.QUEUE_FLUSH, null, "hidayat_reply")
        mainHandler.postDelayed({ OrbStateBus.mode.value = OrbVisualMode.IDLE }, 2200L)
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
            val prefs = context.getSharedPreferences("hidayat_setup", Context.MODE_PRIVATE)
            if (prefs.getBoolean("background_assistant_enabled", false)) {
                val serviceIntent = Intent(context, VoiceActivationForegroundService::class.java)
                ContextCompat.startForegroundService(context, serviceIntent)
            }
        }
    }
}
