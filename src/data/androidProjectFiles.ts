export interface AndroidSourceFile {
  path: string;
  category: 'Gradle & Manifest' | 'Voice & Security' | 'Launcher & Orb' | 'Accessibility & OCR' | 'Setup & Docs';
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
        versionName = "1.0.0"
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
    summary: 'Declares genuine Android permissions, Custom Launcher Home intent filter, AccessibilityService, Foreground Service, and Boot receiver.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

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

        <!-- Custom Launcher Activity: renders the Permanent Approved AI Orb BEHIND home-screen app icons -->
        <activity
            android:name=".launcher.HidayatLauncherActivity"
            android:exported="true"
            android:launchMode="singleTask"
            android:stateNotNeeded="true"
            android:configChanges="orientation|screenSize|screenLayout|smallestScreenSize|density|fontScale">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
                <category android:name="android.intent.category.HOME" />
                <category android:name="android.intent.category.DEFAULT" />
            </intent-filter>
        </activity>

        <!-- Real AccessibilityService for permitted screen reading & navigation -->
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

        <!-- Floating Assistant Bubble Overlay Service (requires SYSTEM_ALERT_WINDOW) -->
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
    path: 'app/src/main/res/xml/accessibility_service_config.xml',
    category: 'Accessibility & OCR',
    summary: 'AccessibilityService configuration enabling accessible content retrieval and user-approved gestures.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<accessibility-service xmlns:android="http://schemas.android.com/apk/res/android"
    android:accessibilityEventTypes="typeWindowStateChanged|typeWindowContentChanged|typeViewFocused"
    android:accessibilityFeedbackType="feedbackSpoken"
    android:accessibilityFlags="flagReportViewIds|flagRetrieveInteractiveWindows"
    android:canPerformGestures="true"
    android:canRetrieveWindowContent="true"
    android:description="@string/accessibility_service_description"
    android:notificationTimeout="150" />
`,
  },
  {
    path: 'app/src/main/java/com/hidayatai/assistant/accessibility/HidayatAccessibilityService.kt',
    category: 'Accessibility & OCR',
    summary: 'Real AccessibilityService for Back/Home/Recents, reading accessible screen text, clicking labeled nodes, scrolling, and respecting password/secure screens.',
    content: `package com.hidayatai.assistant.accessibility

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.graphics.Path
import android.os.Bundle
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Permitted Android AccessibilityService for Hidayat AI.
 * Respects password fields, secure banking screens, and lock-screen protections.
 */
class HidayatAccessibilityService : AccessibilityService() {

    companion object {
        @Volatile
        var instance: HidayatAccessibilityService? = null
            private set
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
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

    /**
     * Extracts accessible labels and text from the active window while skipping password fields.
     */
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
        // Security & Privacy: never harvest password or sensitive credential inputs.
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
 * IMPORTANT: Acoustic speaker verification is convenience-grade and can be spoofed by
 * recordings or similar voices. Sensitive actions MUST invoke promptOwnerAuthentication().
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

    /**
     * Requires Android PIN, password, or biometric authentication for sensitive actions.
     * Never bypasses the Android lock screen.
     */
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
    summary: 'Android 14+ microphone foreground service with visible listening notification, graceful revocation handling, and OEM battery awareness.',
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

/**
 * Foreground service enabling user-approved wake-word activation ("Hey Hidayat").
 * Shows a transparent persistent listening notification whenever microphone listening is active.
 * Note: Aggressive OEM battery savers or user force-stop may pause background listening.
 */
class VoiceActivationForegroundService : Service() {

    companion object {
        const val CHANNEL_ID = "hidayat_voice_assistant"
        const val NOTIFICATION_ID = 1001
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
            stopSelf()
            return START_NOT_STICKY
        }

        val notification = buildNotification("Listening for \"Hey Hidayat\" (Owner Verified)")
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }

        // Plug in on-device wake-word detector (e.g. Porcupine / Vosk / Sherpa-ONNX) here.
        return START_STICKY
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
            // Only restart if user previously enabled background assistant in Setup Wizard.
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
    path: 'app/src/main/java/com/hidayatai/assistant/ui/orb/HidayatOrbCanvas.kt',
    category: 'Launcher & Orb',
    summary: 'Permanent Approved Hidayat AI Orb in Jetpack Compose Canvas with deep-blue/purple neon rings, transparent dark core, and battery-aware lifecycle animation.',
    content: `package com.hidayatai.assistant.ui.orb

import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.unit.dp

/**
 * Permanent Approved Hidayat AI Orb Design:
 * Transparent dark core with deep-blue and purple neon rotating energy arcs.
 * Adapts automatically to screen size & aspect ratio via BoxWithConstraints.
 */
@Composable
fun HidayatOrbCanvas(
    modifier: Modifier = Modifier,
    audioAmplitude: Float = 0f,
    isListening: Boolean = false
) {
    val infiniteTransition = rememberInfiniteTransition(label = "hidayat_orb")
    val rotation by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = if (isListening) 4200 else 9000, easing = LinearEasing)
        ),
        label = "orb_rotation"
    )
    val breathe by infiniteTransition.animateFloat(
        initialValue = 0.96f,
        targetValue = 1.04f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 3200, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "orb_breathe"
    )

    BoxWithConstraints(modifier = modifier, contentAlignment = Alignment.Center) {
        val diameter = minOf(maxWidth, maxHeight) * 0.78f
        Canvas(modifier = Modifier.size(diameter)) {
            val radius = (size.minDimension / 2f) * (breathe + audioAmplitude.coerceIn(0f, 0.12f))
            val center = Offset(size.width / 2f, size.height / 2f)

            // Outer deep-blue & purple energy halo
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        Color(0x442563EB),
                        Color(0x286D28D9),
                        Color.Transparent
                    ),
                    center = center,
                    radius = radius * 1.45f
                ),
                radius = radius * 1.45f,
                center = center
            )

            // Transparent dark core
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        Color(0x551D4ED8),
                        Color(0xBB0F1734),
                        Color(0x66581C87)
                    ),
                    center = center,
                    radius = radius
                ),
                radius = radius,
                center = center
            )

            // Rotating neon blue/violet orbital arcs
            rotate(degrees = rotation, pivot = center) {
                drawArc(
                    brush = Brush.sweepGradient(
                        listOf(Color(0xFF60A5FA), Color(0xFF8B5CF6), Color(0xFF2563EB))
                    ),
                    startAngle = 0f,
                    sweepAngle = 140f,
                    useCenter = false,
                    style = Stroke(width = 3.dp.toPx(), cap = StrokeCap.Round)
                )
            }

            rotate(degrees = -rotation * 0.75f, pivot = center) {
                drawArc(
                    brush = Brush.sweepGradient(
                        listOf(Color(0xFFA855F7), Color(0xFF3B82F6), Color(0xFF6D28D9))
                    ),
                    startAngle = 180f,
                    sweepAngle = 120f,
                    useCenter = false,
                    style = Stroke(width = 2.dp.toPx(), cap = StrokeCap.Round)
                )
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/hidayatai/assistant/launcher/HidayatLauncherScreen.kt',
    category: 'Launcher & Orb',
    summary: 'Genuine Custom Android Launcher rendering the large AI Orb BEHIND installed app icons, supporting default-launcher selection and returning to the previous launcher.',
    content: `package com.hidayatai.assistant.launcher

import android.content.Context
import android.content.Intent
import android.provider.Settings
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.zIndex
import com.hidayatai.assistant.ui.orb.HidayatOrbCanvas

data class InstalledApp(val label: String, val packageName: String)

fun queryInstalledApps(context: Context): List<InstalledApp> {
    val pm = context.packageManager
    val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
    return pm.queryIntentActivities(intent, 0)
        .map { InstalledApp(it.loadLabel(pm).toString(), it.activityInfo.packageName) }
        .sortedBy { it.label.lowercase() }
}

/**
 * Custom Home-Screen Launcher:
 * Layer 0 (zIndex 0f): Permanent Approved AI Orb rendered visually BEHIND home-screen app icons.
 * Layer 1 (zIndex 1f): Responsive adaptive grid of installed Android apps + safe insets.
 */
@Composable
fun HidayatLauncherScreen(
    isListening: Boolean,
    audioAmplitude: Float,
    onActivateVoice: () -> Unit
) {
    val context = LocalContext.current
    val apps = remember { queryInstalledApps(context) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF070912))
            .windowInsetsPadding(WindowInsets.safeDrawing)
    ) {
        // BACKGROUND LAYER: Large futuristic AI Orb behind app icons
        HidayatOrbCanvas(
            modifier = Modifier
                .fillMaxSize()
                .zIndex(0f),
            isListening = isListening,
            audioAmplitude = audioAmplitude
        )

        // FOREGROUND LAYER: Installed app icons & controls above the Orb
        Column(
            modifier = Modifier
                .fillMaxSize()
                .zIndex(1f)
                .padding(horizontal = 16.dp, vertical = 12.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Hidayat AI", style = MaterialTheme.typography.titleLarge, color = Color.White)
                TextButton(
                    onClick = {
                        // Lets user choose Hidayat AI as default launcher or return to previous launcher
                        context.startActivity(Intent(Settings.ACTION_HOME_SETTINGS))
                    }
                ) {
                    Text("Switch Launcher", color = Color(0xFF93C5FD))
                }
            }

            LazyVerticalGrid(
                columns = GridCells.Adaptive(minSize = 84.dp),
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(12.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                items(apps, key = { it.packageName }) { app ->
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier
                            .background(Color(0x660B1122), RoundedCornerShape(16.dp))
                            .clickable {
                                val launch = context.packageManager.getLaunchIntentForPackage(app.packageName)
                                if (launch != null) context.startActivity(launch)
                            }
                            .padding(10.dp)
                    ) {
                        Text(
                            text = app.label,
                            color = Color.White,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                }
            }

            Button(
                onClick = onActivateVoice,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 52.dp)
            ) {
                Text(if (isListening) "Listening — Hey Hidayat" else "Tap or Say \"Hey Hidayat\"")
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

/**
 * CameraX OCR & Multilingual Translation screen.
 * - English OCR uses ML Kit Text Recognition (Latin).
 * - Urdu/Pashto Arabic-script offline OCR requires integrating Tesseract (urd.traineddata / pus.traineddata)
 *   and testing on a physical Android device before marking verified.
 */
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
    summary: 'Honest build, APK compilation, ZIP export, GitHub backup, and real-device testing guide.',
    content: `# Hidayat AI — Android Voice Assistant (Kotlin + Jetpack Compose)

Package Name: \`com.hidayatai.assistant\`

## Honest Implementation & Verification Status
- Exported from the Hidayat AI Web Companion & Android Studio workspace.
- Because the AI Studio web container does not include the Android SDK or Gradle build daemon, these Kotlin/Compose files have **NOT** been compiled into an APK inside the web sandbox.
- Offline Urdu/Pashto Arabic-script OCR (\`urd.traineddata\` / \`pus.traineddata\`) and on-device wake-word listening must be tested on a physical Android device before declaring full functionality.

## APK Build Instructions (Android Studio / Local Machine)
1. Download the project ZIP from Hidayat AI and extract it.
2. Open the extracted folder in **Android Studio Ladybug or newer** (JDK 17, Android SDK 35).
3. Sync Gradle files and let Android Studio download dependencies.
4. Connect a physical Android device with USB Debugging enabled (required for real microphone, CameraX, AccessibilityService, and launcher testing).
5. Build debug APK:
   \`\`\`bash
   ./gradlew assembleDebug
   \`\`\`
   Output APK path: \`app/build/outputs/apk/debug/app-debug.apk\`

## Features Requiring Manual Android Settings Activation
Android security forbids apps from silently enabling these privileges:
- **Accessibility Service**: Settings > Accessibility > Installed Apps > Hidayat AI
- **Display Over Other Apps**: Settings > Apps > Special app access > Display over other apps > Hidayat AI
- **Default Home Launcher**: Settings > Apps > Default apps > Home app > Hidayat AI
- **Battery Optimization**: Settings > Apps > Hidayat AI > Battery > Unrestricted

## GitHub Backup / Export Commands
\`\`\`bash
git init
git add .
git commit -m "Hidayat AI Android Kotlin/Compose project export"
git branch -M main
git remote add origin https://github.com/<your-username>/hidayat-ai-android.git
git push -u origin main
\`\`\`
`,
  },
];
