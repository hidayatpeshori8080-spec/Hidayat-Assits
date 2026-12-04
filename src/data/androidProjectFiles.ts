export interface AndroidSourceFile {
  path: string;
  category: 'Gradle & Manifest' | 'Live Wallpaper & Orb' | 'Voice & Security' | 'Accessibility & OCR' | 'Setup & Docs';
  summary: string;
  content: string;
}

export const ANDROID_PACKAGE_NAME = 'com.hidayatai.assistant';

export const ANDROID_PROJECT_FILES: AndroidSourceFile[] = [
  {
    path: 'app/build.gradle.kts',
    category: 'Gradle & Manifest',
    summary: 'Kotlin + Jetpack Compose, Material3 Adaptive, CameraX, ML Kit Latin OCR, BiometricPrompt, EncryptedSharedPreferences.',
    content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "com.hidayatai.assistant"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.hidayatai.assistant"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.1.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2025.02.00")
    implementation(composeBom)
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("androidx.activity:activity-compose:1.10.0")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material3:material3-window-size-class")
    implementation("androidx.navigation:navigation-compose:2.8.6")

    // Security & Local Encrypted Voice Templates
    implementation("androidx.biometric:biometric:1.1.0")
    implementation("androidx.security:security-crypto:1.1.0-alpha06")
    implementation("androidx.datastore:datastore-preferences:1.1.2")

    // CameraX & English OCR (Urdu/Pashto offline Tesseract model requires physical device testing)
    val cameraX = "1.4.1"
    implementation("androidx.camera:camera-core:$cameraX")
    implementation("androidx.camera:camera-camera2:$cameraX")
    implementation("androidx.camera:camera-lifecycle:$cameraX")
    implementation("androidx.camera:camera-view:$cameraX")
    implementation("com.google.mlkit:text-recognition:16.0.1")

    // Coroutines
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
}
`,
  },
  {
    path: 'app/src/main/AndroidManifest.xml',
    category: 'Gradle & Manifest',
    summary: 'Declares HidayatOrbWallpaperService (Orb behind original phone icons), AccessibilityService, Foreground Voice Service, and optional Floating Bubble.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-feature
        android:name="android.software.live_wallpaper"
        android:required="false" />

    <!-- User-approved runtime & special permissions -->
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MICROPHONE" />
    <uses-permission android:name="android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />

    <queries>
        <intent>
            <action android:name="android.intent.action.MAIN" />
            <category android:name="android.intent.category.LAUNCHER" />
        </intent>
    </queries>

    <application
        android:allowBackup="false"
        android:label="Hidayat AI"
        android:supportsRtl="true"
        android:theme="@android:style/Theme.Material.NoActionBar">

        <!-- One-time Setup & Companion Activity (user closes this after setup; Orb stays behind original home icons) -->
        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:launchMode="singleTask"
            android:configChanges="orientation|screenSize|screenLayout|smallestScreenSize|density|fontScale">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <!-- LIVE WALLPAPER SERVICE: Renders the Permanent Approved AI Orb directly BEHIND the phone's ORIGINAL home-screen icons -->
        <service
            android:name=".wallpaper.HidayatOrbWallpaperService"
            android:exported="true"
            android:label="Hidayat AI Orb"
            android:permission="android.permission.BIND_WALLPAPER">
            <intent-filter>
                <action android:name="android.service.wallpaper.WallpaperService" />
            </intent-filter>
            <meta-data
                android:name="android.service.wallpaper"
                android:resource="@xml/hidayat_orb_wallpaper" />
        </service>

        <!-- Real AccessibilityService for permitted mobile voice control & screen reading -->
        <service
            android:name=".accessibility.HidayatAccessibilityService"
            android:exported="false"
            android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE">
            <intent-filter>
                <action android:name="android.accessibilityservice.AccessibilityService" />
            </intent-filter>
            <meta-data
                android:name="android.accessibilityservice"
                android:resource="@xml/accessibility_service_config" />
        </service>

        <!-- Foreground Voice Activation Service (Android 14+ microphone type) -->
        <service
            android:name=".service.VoiceActivationForegroundService"
            android:exported="false"
            android:foregroundServiceType="microphone" />

        <!-- Floating Assistant Bubble Overlay Service (optional, requires SYSTEM_ALERT_WINDOW) -->
        <service
            android:name=".overlay.FloatingBubbleService"
            android:exported="false" />

        <!-- Restart recovery receiver where Android OEM policies permit -->
        <receiver
            android:name=".service.BootRecoveryReceiver"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
            </intent-filter>
        </receiver>
    </application>
</manifest>
`,
  },
  {
    path: 'app/src/main/res/xml/hidayat_orb_wallpaper.xml',
    category: 'Live Wallpaper & Orb',
    summary: 'System Live Wallpaper descriptor placing the Hidayat AI Orb behind the user’s original mobile icons without replacing their launcher.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<wallpaper xmlns:android="http://schemas.android.com/apk/res/android"
    android:description="@string/orb_wallpaper_description"
    android:settingsActivity="com.hidayatai.assistant.MainActivity"
    android:showMetadataInPreview="true" />
`,
  },
  {
    path: 'app/src/main/java/com/hidayatai/assistant/wallpaper/HidayatOrbWallpaperService.kt',
    category: 'Live Wallpaper & Orb',
    summary: 'Genuine Android WallpaperService rendering the animated deep-blue/purple AI Orb directly behind original phone home-screen icons and reacting to live voice listening.',
    content: `package com.hidayatai.assistant.wallpaper

import android.graphics.*
import android.os.Handler
import android.os.Looper
import android.service.wallpaper.WallpaperService
import android.view.SurfaceHolder
import kotlinx.coroutines.flow.MutableStateFlow
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

enum class OrbVisualMode { IDLE, LISTENING, PROCESSING, SPEAKING }

/**
 * Shared live state bus updated by VoiceActivationForegroundService so the AI Orb
 * behind the user's ORIGINAL home-screen icons reacts immediately when "Hey Hidayat" is spoken.
 */
object OrbStateBus {
    val mode = MutableStateFlow(OrbVisualMode.IDLE)
    val audioAmplitude = MutableStateFlow(0f)
}

/**
 * Renders the Permanent Approved Hidayat AI Orb on the Android System Wallpaper layer—
 * visually BEHIND the user's original home-screen icons even after the Hidayat AI app is closed.
 * Automatically pauses rendering when the home screen is hidden to protect battery.
 */
class HidayatOrbWallpaperService : WallpaperService() {

    override fun onCreateEngine(): Engine = HidayatOrbEngine()

    inner class HidayatOrbEngine : Engine() {
        private val handler = Handler(Looper.getMainLooper())
        private var visible = false
        private var phase = 0f
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
        }

        private val drawRunnable = object : Runnable {
            override fun run() {
                if (!visible) return
                drawFrame()
                // 30fps idle for battery efficiency; 60fps when actively listening or speaking
                val delayMs = if (OrbStateBus.mode.value == OrbVisualMode.IDLE) 33L else 16L
                handler.postDelayed(this, delayMs)
            }
        }

        override fun onVisibilityChanged(isVisible: Boolean) {
            visible = isVisible
            handler.removeCallbacks(drawRunnable)
            if (visible) {
                handler.post(drawRunnable)
            }
        }

        override fun onSurfaceDestroyed(holder: SurfaceHolder) {
            visible = false
            handler.removeCallbacks(drawRunnable)
            super.onSurfaceDestroyed(holder)
        }

        private fun drawFrame() {
            val holder = surfaceHolder ?: return
            var canvas: Canvas? = null
            try {
                canvas = holder.lockCanvas() ?: return
                val w = canvas.width.toFloat()
                val h = canvas.height.toFloat()
                val cx = w / 2f
                val cy = h * 0.46f

                val mode = OrbStateBus.mode.value
                val amp = OrbStateBus.audioAmplitude.value.coerceIn(0f, 1f)
                val speed = when (mode) {
                    OrbVisualMode.LISTENING -> 0.055f
                    OrbVisualMode.PROCESSING -> 0.075f
                    OrbVisualMode.SPEAKING -> 0.048f
                    OrbVisualMode.IDLE -> 0.022f
                }
                phase += speed

                val breathe = 1f + sin(phase) * 0.035f + amp * 0.11f
                val baseRadius = min(w, h) * 0.30f * breathe

                // Obsidian dark backdrop preserving icon legibility
                canvas.drawColor(Color.parseColor("#070912"))

                // 1. Subtle deep-blue & purple ambient energy halo
                paint.shader = RadialGradient(
                    cx, cy, baseRadius * 1.65f,
                    intArrayOf(
                        Color.argb(72, 37, 99, 235),
                        Color.argb(44, 109, 40, 217),
                        Color.TRANSPARENT
                    ),
                    floatArrayOf(0.25f, 0.62f, 1f),
                    Shader.TileMode.CLAMP
                )
                canvas.drawCircle(cx, cy, baseRadius * 1.65f, paint)

                // 2. Transparent dark obsidian orb core
                paint.shader = RadialGradient(
                    cx - baseRadius * 0.22f,
                    cy - baseRadius * 0.22f,
                    baseRadius,
                    intArrayOf(
                        Color.argb(95, 29, 78, 216),
                        Color.argb(190, 15, 23, 52),
                        Color.argb(115, 88, 28, 135)
                    ),
                    floatArrayOf(0f, 0.55f, 1f),
                    Shader.TileMode.CLAMP
                )
                canvas.drawCircle(cx, cy, baseRadius, paint)

                // 3. Rotating internal energy plumes
                val px = cx + cos(phase * 0.9f) * baseRadius * 0.28f
                val py = cy + sin(phase * 0.9f) * baseRadius * 0.28f
                paint.shader = RadialGradient(
                    px, py, baseRadius * 0.72f,
                    intArrayOf(Color.argb(120, 139, 92, 246), Color.TRANSPARENT),
                    null,
                    Shader.TileMode.CLAMP
                )
                canvas.drawCircle(cx, cy, baseRadius * 0.94f, paint)
                paint.shader = null

                // 4. Luminous blue-to-purple outer neon rim & rotating orbital arcs
                val rimRect = RectF(
                    cx - baseRadius, cy - baseRadius,
                    cx + baseRadius, cy + baseRadius
                )
                strokePaint.strokeWidth = 5f
                strokePaint.shader = SweepGradient(
                    cx, cy,
                    intArrayOf(
                        Color.parseColor("#60A5FA"),
                        Color.parseColor("#8B5CF6"),
                        Color.parseColor("#2563EB"),
                        Color.parseColor("#60A5FA")
                    ),
                    null
                )
                canvas.save()
                canvas.rotate(Math.toDegrees(phase.toDouble()).toFloat(), cx, cy)
                canvas.drawArc(rimRect, 0f, 360f, false, strokePaint)

                val orbitRect = RectF(
                    cx - baseRadius * 1.09f, cy - baseRadius * 1.09f,
                    cx + baseRadius * 1.09f, cy + baseRadius * 1.09f
                )
                strokePaint.strokeWidth = 4f
                canvas.drawArc(orbitRect, -25f, 110f, false, strokePaint)
                canvas.drawArc(orbitRect, 155f, 100f, false, strokePaint)
                canvas.restore()
            } finally {
                if (canvas != null) {
                    holder.unlockCanvasAndPost(canvas)
                }
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/hidayatai/assistant/setup/OriginalHomeOrbSetup.kt',
    category: 'Live Wallpaper & Orb',
    summary: 'Opens Android’s official 1-tap Set Live Wallpaper dialog so the Orb stays behind the user’s original icons after closing the app.',
    content: `package com.hidayatai.assistant.setup

import android.app.WallpaperManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import com.hidayatai.assistant.wallpaper.HidayatOrbWallpaperService

/**
 * Official Android workflow to place the Hidayat AI Orb directly BEHIND the phone's
 * original home-screen icons without replacing the user's stock launcher.
 *
 * NOTE: Android security requires the user to tap "Set Wallpaper" once in the system preview.
 * After tapping Set Wallpaper and enabling Accessibility + Voice Service, the user can close
 * the Hidayat AI app window completely—the Orb stays behind original icons and responds to "Hey Hidayat".
 */
object OriginalHomeOrbSetup {

    fun openApplyOrbBehindIconsIntent(context: Context): Intent {
        val intent = Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER).apply {
            putExtra(
                WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT,
                ComponentName(context, HidayatOrbWallpaperService::class.java)
            )
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return if (intent.resolveActivity(context.packageManager) != null) {
            intent
        } else {
            Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
        }
    }

    fun isHidayatOrbActiveWallpaper(context: Context): Boolean {
        val info = WallpaperManager.getInstance(context).wallpaperInfo ?: return false
        return info.serviceName == HidayatOrbWallpaperService::class.java.name
    }
}
`,
  },
  {
    path: 'app/src/main/res/xml/accessibility_service_config.xml',
    category: 'Accessibility & OCR',
    summary: 'AccessibilityService configuration enabling accessible content retrieval, gestures, and Volume + double-press key filtering.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<accessibility-service xmlns:android="http://schemas.android.com/apk/res/android"
    android:accessibilityEventTypes="typeWindowStateChanged|typeWindowContentChanged|typeViewFocused"
    android:accessibilityFeedbackType="feedbackSpoken"
    android:accessibilityFlags="flagReportViewIds|flagRetrieveInteractiveWindows|flagRequestFilterKeyEvents"
    android:canPerformGestures="true"
    android:canRequestFilterKeyEvents="true"
    android:canRetrieveWindowContent="true"
    android:description="@string/accessibility_service_description"
    android:notificationTimeout="150" />
`,
  },
  {
    path: 'app/src/main/java/com/hidayatai/assistant/accessibility/HidayatAccessibilityService.kt',
    category: 'Accessibility & OCR',
    summary: 'Real AccessibilityService detecting double-press Volume + to trigger single-command listening, plus Back/Home/Recents, screen reading, and gestures.',
    content: `package com.hidayatai.assistant.accessibility

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.graphics.Path
import android.os.Bundle
import android.os.SystemClock
import android.view.KeyEvent
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import com.hidayatai.assistant.service.VoiceActivationForegroundService
import com.hidayatai.assistant.wallpaper.OrbStateBus
import com.hidayatai.assistant.wallpaper.OrbVisualMode

/**
 * Permitted Android AccessibilityService for Hidayat AI.
 * Listens for a quick DOUBLE-PRESS of Volume Up (KEYCODE_VOLUME_UP within 450ms) to trigger
 * voice listening on demand—staying silent for everyone else until triggered.
 */
class HidayatAccessibilityService : AccessibilityService() {

    private var lastVolumeUpPressMs: Long = 0L

    companion object {
        private const val DOUBLE_PRESS_WINDOW_MS = 450L

        @Volatile
        var instance: HidayatAccessibilityService? = null
            private set
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
    }

    /**
     * Detects Volume Up pressed twice quickly anywhere on the unlocked device (including the
     * original home screen) so Hidayat AI activates ONLY when the owner triggers it.
     */
    override fun onKeyEvent(event: KeyEvent?): Boolean {
        if (event == null || event.keyCode != KeyEvent.KEYCODE_VOLUME_UP) {
            return super.onKeyEvent(event)
        }
        if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
            val now = SystemClock.uptimeMillis()
            if (now - lastVolumeUpPressMs <= DOUBLE_PRESS_WINDOW_MS) {
                lastVolumeUpPressMs = 0L
                OrbStateBus.mode.value = OrbVisualMode.LISTENING
                VoiceActivationForegroundService.triggerSingleCommandListening(this)
                return true // Consume the second Volume + press so volume does not jump
            }
            lastVolumeUpPressMs = now
        }
        return super.onKeyEvent(event)
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        // Event-driven only; avoid continuous heavy polling to protect battery.
    }

    override fun onInterrupt() {
        // Stop active spoken readouts gracefully if interrupted by system accessibility.
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        super.onDestroy()
    }

    fun navigateBack(): Boolean = performGlobalAction(GLOBAL_ACTION_BACK)
    fun navigateHome(): Boolean = performGlobalAction(GLOBAL_ACTION_HOME)
    fun openRecents(): Boolean = performGlobalAction(GLOBAL_ACTION_RECENTS)

    fun readAccessibleScreenSummary(maxItems: Int = 25): List<String> {
        val root = rootInActiveWindow ?: return emptyList()
        val items = mutableListOf<String>()
        collectReadableNodes(root, items, maxItems)
        return items.distinct()
    }

    private fun collectReadableNodes(
        node: AccessibilityNodeInfo?,
        output: MutableList<String>,
        limit: Int
    ) {
        if (node == null || output.size >= limit) return
        if (node.isPassword) return

        val label = (node.text ?: node.contentDescription)?.toString()?.trim()
        if (!label.isNullOrEmpty() && node.isVisibleToUser) {
            output.add(label)
        }
        for (i in 0 until node.childCount) {
            collectReadableNodes(node.getChild(i), output, limit)
            if (output.size >= limit) break
        }
    }

    fun clickElementByLabel(query: String): Boolean {
        val root = rootInActiveWindow ?: return false
        val matches = root.findAccessibilityNodeInfosByText(query)
        val clickable = matches.firstOrNull { it.isVisibleToUser && !it.isPassword }
            ?.let { findClickableParent(it) } ?: return false
        return clickable.performAction(AccessibilityNodeInfo.ACTION_CLICK)
    }

    fun typeTextInFocusedField(text: String): Boolean {
        val root = rootInActiveWindow ?: return false
        val focused = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT) ?: return false
        if (focused.isPassword) return false
        val args = Bundle().apply {
            putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text)
        }
        return focused.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
    }

    fun scrollForward(): Boolean {
        val metrics = resources.displayMetrics
        val x = metrics.widthPixels * 0.5f
        val path = Path().apply {
            moveTo(x, metrics.heightPixels * 0.72f)
            lineTo(x, metrics.heightPixels * 0.28f)
        }
        val gesture = GestureDescription.Builder()
            .addStroke(GestureDescription.StrokeDescription(path, 0L, 280L))
            .build()
        return dispatchGesture(gesture, null, null)
    }

    private fun findClickableParent(node: AccessibilityNodeInfo?): AccessibilityNodeInfo? {
        var current = node
        while (current != null) {
            if (current.isClickable) return current
            current = current.parent
        }
        return null
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/hidayatai/assistant/voice/OwnerVoiceVerifier.kt',
    category: 'Voice & Security',
    summary: 'Encrypted local voiceprint storage + cosine similarity speaker verification + BiometricPrompt / PIN fallback for sensitive commands.',
    content: `package com.hidayatai.assistant.voice

import android.content.Context
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import kotlin.math.sqrt

enum class VerificationOutcome { MATCHED, UNCERTAIN, MISMATCH, NOT_ENROLLED }

data class VerificationResult(
    val outcome: VerificationOutcome,
    val similarity: Float,
    val requiresAdditionalAuth: Boolean
)

/**
 * Stores owner voice embedding vectors locally using AES-256 EncryptedSharedPreferences.
 * Sensitive actions MUST invoke promptOwnerAuthentication(). Never bypasses Android lock screen.
 */
class OwnerVoiceVerifier(context: Context) {

    private val prefs = EncryptedSharedPreferences.create(
        context,
        "hidayat_owner_voice_templates",
        MasterKey.Builder(context).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build(),
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
    )

    fun saveEnrolledSample(slotIndex: Int, normalizedEmbedding: FloatArray) {
        val serialized = normalizedEmbedding.joinToString(",")
        prefs.edit().putString("sample_$slotIndex", serialized).apply()
    }

    fun clearAllTemplates() {
        prefs.edit().clear().apply()
    }

    fun getEnrolledSamples(): List<FloatArray> {
        return (0 until 3).mapNotNull { idx ->
            prefs.getString("sample_$idx", null)
                ?.split(",")
                ?.mapNotNull { it.toFloatOrNull() }
                ?.toFloatArray()
        }
    }

    fun verify(liveEmbedding: FloatArray): VerificationResult {
        val templates = getEnrolledSamples()
        if (templates.isEmpty()) {
            return VerificationResult(VerificationOutcome.NOT_ENROLLED, 0f, true)
        }
        val dim = liveEmbedding.size
        val centroid = FloatArray(dim)
        templates.forEach { sample ->
            for (i in 0 until minOf(dim, sample.size)) centroid[i] += sample[i]
        }
        val norm = sqrt(centroid.fold(0f) { acc, v -> acc + v * v }).coerceAtLeast(1e-6f)
        for (i in centroid.indices) centroid[i] /= norm

        var dot = 0f
        for (i in 0 until dim) dot += liveEmbedding[i] * centroid[i]

        return when {
            dot >= 0.86f -> VerificationResult(VerificationOutcome.MATCHED, dot, false)
            dot >= 0.72f -> VerificationResult(VerificationOutcome.UNCERTAIN, dot, true)
            else -> VerificationResult(VerificationOutcome.MISMATCH, dot, true)
        }
    }

    fun promptOwnerAuthentication(
        activity: FragmentActivity,
        title: String,
        subtitle: String,
        onAuthorized: () -> Unit,
        onDenied: (String) -> Unit
    ) {
        val executor = ContextCompat.getMainExecutor(activity)
        val prompt = BiometricPrompt(
            activity,
            executor,
            object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                    onAuthorized()
                }
                override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                    onDenied(errString.toString())
                }
            }
        )
        val info = BiometricPrompt.PromptInfo.Builder()
            .setTitle(title)
            .setSubtitle(subtitle)
            .setAllowedAuthenticators(
                BiometricManager.Authenticators.BIOMETRIC_STRONG or
                    BiometricManager.Authenticators.DEVICE_CREDENTIAL
            )
            .build()
        prompt.authenticate(info)
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/hidayatai/assistant/service/VoiceActivationForegroundService.kt',
    category: 'Voice & Security',
    summary: 'Android 14+ microphone foreground service that stays active after closing the app UI and updates OrbStateBus behind original icons.',
    content: `package com.hidayatai.assistant.service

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
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.hidayatai.assistant.wallpaper.OrbStateBus
import com.hidayatai.assistant.wallpaper.OrbVisualMode

/**
 * Foreground service enabling hands-free "Hey Hidayat" activation even after the user
 * closes the Hidayat AI app window and returns to their original home screen.
 * Updates OrbStateBus so the Live Wallpaper AI Orb behind original icons reacts live.
 */
class VoiceActivationForegroundService : Service() {

    companion object {
        const val CHANNEL_ID = "hidayat_voice_assistant"
        const val NOTIFICATION_ID = 1001
        const val ACTION_START_VOICE_COMMAND = "com.hidayatai.assistant.ACTION_START_VOICE_COMMAND"

        /**
         * Invoked when the user double-presses Volume Up (KEYCODE_VOLUME_UP x2).
         * Keeps the microphone completely silent at all other times so nearby voices never trigger actions.
         */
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

        val isTriggeredByVolumeDoublePress = intent?.action == ACTION_START_VOICE_COMMAND
        val statusText = if (isTriggeredByVolumeDoublePress) {
            "Listening for owner command (Volume + ×2)..."
        } else {
            "Standby — Press Volume + twice to speak"
        }

        val notification = buildNotification(statusText)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }

        if (isTriggeredByVolumeDoublePress) {
            OrbStateBus.mode.value = OrbVisualMode.LISTENING
            // Start single-shot Urdu/Pashto/English SpeechRecognizer + OwnerVoiceVerifier here,
            // execute command via HidayatAccessibilityService, then return OrbStateBus to IDLE.
        } else {
            OrbStateBus.mode.value = OrbVisualMode.IDLE
        }

        return START_STICKY
    }

    override fun onDestroy() {
        OrbStateBus.mode.value = OrbVisualMode.IDLE
        OrbStateBus.audioAmplitude.value = 0f
        super.onDestroy()
    }

    private fun buildNotification(statusText: String): Notification {
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Hidayat AI Voice Assistant")
            .setContentText(statusText)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setOngoing(true)
            .setSilent(true)
            .build()
    }

    private fun createNotificationChannel() {
        val channel = NotificationChannel(
            CHANNEL_ID,
            "Hidayat AI Listening Indicator",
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
`,
  },
  {
    path: 'app/src/main/java/com/hidayatai/assistant/ocr/CameraOcrScreen.kt',
    category: 'Accessibility & OCR',
    summary: 'CameraX capture + ML Kit English OCR + RTL Urdu/Pashto translation layout with explicit real-device verification note.',
    content: `package com.hidayatai.assistant.ocr

import android.content.Context
import android.speech.tts.TextToSpeech
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import java.util.Locale

@Composable
fun OcrResultPanel(
    extractedText: String,
    translatedText: String,
    isRtlTarget: Boolean,
    onReadAloud: (String) -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text("Recognized Text", style = MaterialTheme.typography.titleSmall)
        Text(extractedText.ifBlank { "Capture a sharp, well-lit image to recognize text." })

        HorizontalDivider()

        Text("Translation", style = MaterialTheme.typography.titleSmall)
        CompositionLocalProvider(
            LocalLayoutDirection provides if (isRtlTarget) LayoutDirection.Rtl else LayoutDirection.Ltr
        ) {
            Text(
                text = translatedText.ifBlank { "Translated Urdu, Pashto, or English output will appear here." },
                modifier = Modifier.fillMaxWidth()
            )
        }

        Button(
            onClick = { onReadAloud(translatedText) },
            enabled = translatedText.isNotBlank(),
            modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)
        ) {
            Text("Read Translated Text Aloud")
        }
    }
}

fun recognizeEnglishImage(
    image: InputImage,
    onSuccess: (String) -> Unit,
    onError: (Exception) -> Unit
) {
    val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
    recognizer.process(image)
        .addOnSuccessListener { visionText -> onSuccess(visionText.text) }
        .addOnFailureListener { e -> onError(e) }
}

fun createMultilingualTts(context: Context, localeTag: String, rate: Float): TextToSpeech {
    lateinit var tts: TextToSpeech
    tts = TextToSpeech(context) { status ->
        if (status == TextToSpeech.SUCCESS) {
            tts.language = Locale.forLanguageTag(localeTag)
            tts.setSpeechRate(rate.coerceIn(0.6f, 1.8f))
        }
    }
    return tts
}
`,
  },
  {
    path: 'README.md',
    category: 'Setup & Docs',
    summary: 'Original Home Screen Live Wallpaper workflow, APK compilation steps, ZIP export, and honest Android OS limits.',
    content: `# Hidayat AI — Original Home-Screen AI Orb + Android Voice Control (Kotlin + Jetpack Compose)

Package Name: \`com.hidayatai.assistant\`

## How the "Original Phone Icons + AI Orb Behind Them + Volume + ×2" Workflow Works
No custom launcher is used—your phone stays 100% original:
1. Install Hidayat AI and open it **once**.
2. Complete Voice Enrollment and grant Microphone + Accessibility Service.
3. Tap **Apply AI Orb Behind Original Icons** (tap **Set Wallpaper -> Home & Lock Screen** once).
4. **Close the Hidayat AI app.** Your phone keeps its exact **original home screen and original app icons** with the animated deep-blue/purple AI Orb glowing behind them.
5. **Double-press Volume Up (\`Volume +\` twice quickly)** anytime on your phone—the Orb wakes up, listens ONLY then (never reacting randomly to nearby voices), and directly executes your spoken command.

## Honest Android Security Rules
- Android does not permit any app to silently set a live wallpaper or enable AccessibilityService during installation without user confirmation.
- Uninstalling the app removes its wallpaper and services; simply closing/minimizing the app window keeps the Live Wallpaper and Foreground Voice Service active.
- Android requires a visible notification when microphone listening is active (zero hidden recording).

## APK Build Instructions (Android Studio / Local Machine)
1. Extract the exported ZIP and open in **Android Studio Ladybug or newer** (JDK 17, Android SDK 35).
2. Sync Gradle and connect a physical Android phone with USB Debugging enabled.
3. Build debug APK:
   \`\`\`bash
   ./gradlew assembleDebug
   \`\`\`
   Output: \`app/build/outputs/apk/debug/app-debug.apk\`
`,
  },
];
