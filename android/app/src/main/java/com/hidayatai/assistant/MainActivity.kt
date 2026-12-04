package com.hidayatai.assistant

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.speech.tts.TextToSpeech
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.LifecycleOwner
import com.hidayatai.assistant.accessibility.HidayatAccessibilityService
import com.hidayatai.assistant.data.AssistantLanguage
import com.hidayatai.assistant.data.HidayatPrefs
import com.hidayatai.assistant.ocr.CameraVisionActivity
import com.hidayatai.assistant.overlay.FloatingBubbleService
import com.hidayatai.assistant.service.VoiceActivationForegroundService
import com.hidayatai.assistant.setup.OriginalHomeOrbSetup
import com.hidayatai.assistant.voice.NaturalVoiceHelper

private val ObsidianBg = Color(0xFF070912)
private val SurfaceCard = Color(0xFF0E1426)
private val BorderHairline = Color(0xFF1F2A44)
private val AccentBlue = Color(0xFF2563EB)
private val AccentViolet = Color(0xFF7C3AED)
private val TextMuted = Color(0xFF94A3B8)
private val StatusGreen = Color(0xFF34D399)
private val StatusAmber = Color(0xFFFBBF24)

class MainActivity : FragmentActivity() {

    private var previewTts: TextToSpeech? = null
    private var ttsReady = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val prefs = HidayatPrefs(this)

        previewTts = TextToSpeech(this) { status ->
            ttsReady = status == TextToSpeech.SUCCESS
            if (ttsReady) {
                NaturalVoiceHelper.configureNaturalVoice(
                    previewTts!!,
                    prefs.selectedLanguage,
                    prefs.speechRate,
                    prefs.voicePitch
                )
            }
        }

        setContent {
            val darkPalette = darkColorScheme(
                primary = AccentBlue,
                secondary = AccentViolet,
                background = ObsidianBg,
                surface = SurfaceCard,
                onPrimary = Color.White,
                onBackground = Color.White,
                onSurface = Color.White
            )
            MaterialTheme(colorScheme = darkPalette) {
                HidayatAppRoot(
                    prefs = prefs,
                    onSpeakSample = { text, lang, rate, pitch ->
                        if (ttsReady && previewTts != null) {
                            NaturalVoiceHelper.configureNaturalVoice(previewTts!!, lang, rate, pitch)
                            previewTts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "setup_sample")
                        }
                    },
                    onCloseApp = { moveTaskToBack(true) }
                )
            }
        }
    }

    override fun onDestroy() {
        previewTts?.shutdown()
        super.onDestroy()
    }
}

private data class LivePermStatus(
    val micGranted: Boolean,
    val cameraGranted: Boolean,
    val wallpaperActive: Boolean,
    val accessibilityActive: Boolean,
    val batteryUnrestricted: Boolean,
    val overlayGranted: Boolean
)

private fun readLivePermissions(context: Context): LivePermStatus {
    val mic = ContextCompat.checkSelfPermission(
        context,
        Manifest.permission.RECORD_AUDIO
    ) == PackageManager.PERMISSION_GRANTED
    val cam = ContextCompat.checkSelfPermission(
        context,
        Manifest.permission.CAMERA
    ) == PackageManager.PERMISSION_GRANTED
    val wp = OriginalHomeOrbSetup.isHidayatOrbActiveWallpaper(context)
    val a11y = HidayatAccessibilityService.instance != null
    val pm = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
    val battery = pm?.isIgnoringBatteryOptimizations(context.packageName) == true
    val overlay = Settings.canDrawOverlays(context)
    return LivePermStatus(mic, cam, wp, a11y, battery, overlay)
}

@Composable
private fun HidayatAppRoot(
    prefs: HidayatPrefs,
    onSpeakSample: (String, AssistantLanguage, Float, Float) -> Unit,
    onCloseApp: () -> Unit
) {
    val context = LocalContext.current
    var selectedTab by remember { mutableIntStateOf(0) }
    var activeLanguage by remember { mutableStateOf(prefs.selectedLanguage) }
    var speechRate by remember { mutableFloatStateOf(prefs.speechRate) }
    var voicePitch by remember { mutableFloatStateOf(prefs.voicePitch) }
    var orbDimness by remember { mutableFloatStateOf(prefs.orbIdleBrightness) }
    var blindLargeMode by remember { mutableStateOf(prefs.blindLargeMode) }
    var floatingBubbleOn by remember { mutableStateOf(prefs.floatingBubbleEnabled) }
    var statusBanner by remember {
        mutableStateOf("Double-tap the center AI Orb on your original home screen to wake Hidayat AI.")
    }
    var permStatus by remember { mutableStateOf(readLivePermissions(context)) }

    // Re-check all Android permissions automatically when returning from System Settings
    val lifecycleOwner = context as? LifecycleOwner
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                permStatus = readLivePermissions(context)
                if (permStatus.micGranted && prefs.backgroundAssistantEnabled) {
                    ContextCompat.startForegroundService(
                        context,
                        Intent(context, VoiceActivationForegroundService::class.java)
                    )
                }
            }
        }
        lifecycleOwner?.lifecycle?.addObserver(observer)
        onDispose { lifecycleOwner?.lifecycle?.removeObserver(observer) }
    }

    val runtimePermLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { results ->
        permStatus = readLivePermissions(context)
        val micOk = results[Manifest.permission.RECORD_AUDIO] == true || permStatus.micGranted
        if (micOk) {
            prefs.backgroundAssistantEnabled = true
            ContextCompat.startForegroundService(
                context,
                Intent(context, VoiceActivationForegroundService::class.java)
            )
            statusBanner = "Silent standby active. Hidayat AI stays quiet until you double-tap the center Orb."
            onSpeakSample(
                NaturalVoiceHelper.phrase(activeLanguage, "greeting"),
                activeLanguage,
                speechRate,
                voicePitch
            )
        } else {
            statusBanner = "Microphone permission is required so Hidayat AI can hear your commands."
        }
    }

    val readyCount = listOf(
        permStatus.micGranted,
        permStatus.wallpaperActive,
        permStatus.accessibilityActive
    ).count { it }

    Scaffold(
        containerColor = ObsidianBg,
        bottomBar = {
            NavigationBar(
                containerColor = Color(0xFF0A0F1E),
                tonalElevation = 0.dp
            ) {
                listOf("Setup", "Settings", "Commands").forEachIndexed { idx, label ->
                    NavigationBarItem(
                        selected = selectedTab == idx,
                        onClick = { selectedTab = idx },
                        icon = {
                            Text(
                                text = when (idx) {
                                    0 -> "1"
                                    1 -> "2"
                                    else -> "3"
                                },
                                fontWeight = FontWeight.Bold
                            )
                        },
                        label = { Text(label, maxLines = 1) }
                    )
                }
            }
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 18.dp, vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // Top Header with Miniature Dimmed/Glowing Orb Emblem
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Hidayat AI",
                        fontSize = if (blindLargeMode) 26.sp else 22.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    )
                    Text(
                        text = "${activeLanguage.nativeLabel} · $readyCount/3 core permissions ready",
                        fontSize = if (blindLargeMode) 14.sp else 12.sp,
                        color = TextMuted
                    )
                }
                MiniOrbPreview(brightness = orbDimness)
            }

            when (selectedTab) {
                0 -> SetupTabContent(
                    activeLanguage = activeLanguage,
                    permStatus = permStatus,
                    statusBanner = statusBanner,
                    largeMode = blindLargeMode,
                    onPickLanguage = { lang ->
                        activeLanguage = lang
                        prefs.selectedLanguage = lang
                        prefs.setupLanguageChosen = true
                        onSpeakSample(lang.greeting, lang, speechRate, voicePitch)
                    },
                    onRequestRuntimePerms = {
                        val list = mutableListOf(
                            Manifest.permission.RECORD_AUDIO,
                            Manifest.permission.CAMERA
                        )
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                            list.add(Manifest.permission.POST_NOTIFICATIONS)
                        }
                        runtimePermLauncher.launch(list.toTypedArray())
                    },
                    onApplyWallpaper = {
                        context.startActivity(OriginalHomeOrbSetup.openApplyOrbBehindIconsIntent(context))
                    },
                    onOpenAccessibility = {
                        context.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
                    },
                    onOpenBattery = {
                        val intent = Intent(
                            Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                            Uri.parse("package:${context.packageName}")
                        )
                        runCatching { context.startActivity(intent) }.onFailure {
                            context.startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
                        }
                    },
                    onOpenOverlay = {
                        context.startActivity(
                            Intent(
                                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                                Uri.parse("package:${context.packageName}")
                            )
                        )
                    },
                    onCloseApp = onCloseApp
                )

                1 -> SettingsTabContent(
                    activeLanguage = activeLanguage,
                    speechRate = speechRate,
                    voicePitch = voicePitch,
                    orbDimness = orbDimness,
                    blindLargeMode = blindLargeMode,
                    floatingBubbleOn = floatingBubbleOn,
                    overlayGranted = permStatus.overlayGranted,
                    onSelectLanguage = { lang ->
                        activeLanguage = lang
                        prefs.selectedLanguage = lang
                        onSpeakSample(lang.greeting, lang, speechRate, voicePitch)
                    },
                    onRateChange = { v ->
                        speechRate = v
                        prefs.speechRate = v
                    },
                    onPitchChange = { v ->
                        voicePitch = v
                        prefs.voicePitch = v
                    },
                    onDimnessChange = { v ->
                        orbDimness = v
                        prefs.orbIdleBrightness = v
                    },
                    onBlindLargeToggle = { enabled ->
                        blindLargeMode = enabled
                        prefs.blindLargeMode = enabled
                    },
                    onFloatingBubbleToggle = { enabled ->
                        floatingBubbleOn = enabled
                        prefs.floatingBubbleEnabled = enabled
                        val svc = Intent(context, FloatingBubbleService::class.java)
                        if (enabled && permStatus.overlayGranted) {
                            context.startService(svc)
                        } else {
                            context.stopService(svc)
                        }
                    },
                    onTestVoice = {
                        onSpeakSample(activeLanguage.greeting, activeLanguage, speechRate, voicePitch)
                    }
                )

                else -> CommandsAndCameraTab(
                    activeLanguage = activeLanguage,
                    largeMode = blindLargeMode,
                    onOpenCameraReader = {
                        context.startActivity(Intent(context, CameraVisionActivity::class.java))
                    },
                    onSpeakGuide = { guideText ->
                        onSpeakSample(guideText, activeLanguage, speechRate, voicePitch)
                    }
                )
            }
        }
    }
}

@Composable
private fun MiniOrbPreview(brightness: Float) {
    val transition = rememberInfiniteTransition(label = "mini_orb")
    val angle by transition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(tween(9000, easing = LinearEasing)),
        label = "angle"
    )
    val pulse by transition.animateFloat(
        initialValue = 0.95f,
        targetValue = 1.05f,
        animationSpec = infiniteRepeatable(tween(2800), RepeatMode.Reverse),
        label = "pulse"
    )

    Canvas(modifier = Modifier.size(54.dp)) {
        val r = (size.minDimension / 2.6f) * pulse
        val c = Offset(size.width / 2f, size.height / 2f)
        val alpha = (brightness.coerceIn(0.3f, 1f))

        drawCircle(
            brush = Brush.radialGradient(
                listOf(
                    AccentBlue.copy(alpha = 0.45f * alpha),
                    AccentViolet.copy(alpha = 0.30f * alpha),
                    Color.Transparent
                ),
                center = c,
                radius = r * 1.45f
            ),
            radius = r * 1.45f,
            center = c
        )
        drawCircle(
            brush = Brush.radialGradient(
                listOf(Color(0xFF1D4ED8).copy(alpha = 0.65f * alpha), Color(0xFF0F1734)),
                center = c,
                radius = r
            ),
            radius = r,
            center = c
        )
        rotate(angle, pivot = c) {
            drawArc(
                brush = Brush.sweepGradient(listOf(Color(0xFF60A5FA), AccentViolet, AccentBlue)),
                startAngle = 0f,
                sweepAngle = 210f,
                useCenter = false,
                style = Stroke(width = 2.5.dp.toPx(), cap = StrokeCap.Round)
            )
        }
    }
}

@Composable
private fun SetupTabContent(
    activeLanguage: AssistantLanguage,
    permStatus: LivePermStatus,
    statusBanner: String,
    largeMode: Boolean,
    onPickLanguage: (AssistantLanguage) -> Unit,
    onRequestRuntimePerms: () -> Unit,
    onApplyWallpaper: () -> Unit,
    onOpenAccessibility: () -> Unit,
    onOpenBattery: () -> Unit,
    onOpenOverlay: () -> Unit,
    onCloseApp: () -> Unit
) {
    // 1. Strict Single-Language Selection Card
    SectionCard(title = "1. Select One Assistant Language") {
        Text(
            text = "Hidayat AI will speak, greet, and listen strictly in this selected language (changeable anytime in Settings).",
            fontSize = if (largeMode) 15.sp else 13.sp,
            color = TextMuted
        )
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            AssistantLanguage.entries.forEach { lang ->
                val chosen = lang == activeLanguage
                Button(
                    onClick = { onPickLanguage(lang) },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (chosen) AccentBlue else Color(0xFF151E36),
                        contentColor = Color.White
                    ),
                    modifier = Modifier
                        .weight(1f)
                        .heightIn(min = 50.dp),
                    shape = RoundedCornerShape(14.dp)
                ) {
                    Text(lang.nativeLabel, fontWeight = FontWeight.SemiBold, maxLines = 1)
                }
            }
        }
    }

    // 2. Live Permission Wizard Cards
    SectionCard(title = "2. One-Time Permissions (Original Phone Screen)") {
        Text(
            text = statusBanner,
            fontSize = if (largeMode) 15.sp else 13.sp,
            color = Color(0xFFBFDBFE)
        )

        PermissionRow(
            title = "Microphone, Camera & Notifications",
            detail = "Required for voice commands after double-tap and Camera text reading.",
            granted = permStatus.micGranted && permStatus.cameraGranted,
            buttonText = if (permStatus.micGranted && permStatus.cameraGranted) "Verified" else "Allow Now",
            largeMode = largeMode,
            onClick = onRequestRuntimePerms
        )

        PermissionRow(
            title = "AI Orb Behind Original Icons",
            detail = "Tap Set Wallpaper once so the dimmed blue-purple Orb stays behind your stock phone icons.",
            granted = permStatus.wallpaperActive,
            buttonText = if (permStatus.wallpaperActive) "Active" else "Set AI Orb",
            largeMode = largeMode,
            onClick = onApplyWallpaper
        )

        PermissionRow(
            title = "Accessibility Service (Mobile Control)",
            detail = "Enable Hidayat AI in Accessibility settings for blind screen reading, clicking buttons, scrolling, and Back/Home.",
            granted = permStatus.accessibilityActive,
            buttonText = if (permStatus.accessibilityActive) "Enabled" else "Open Settings",
            largeMode = largeMode,
            onClick = onOpenAccessibility
        )

        PermissionRow(
            title = "Battery Unrestricted (Recommended)",
            detail = "Keeps silent standby reliable after closing the app.",
            granted = permStatus.batteryUnrestricted,
            buttonText = if (permStatus.batteryUnrestricted) "Unrestricted" else "Allow",
            largeMode = largeMode,
            onClick = onOpenBattery
        )

        PermissionRow(
            title = "Floating Orb Inside Other Apps (Optional)",
            detail = "Lets you double-tap a small Orb inside WhatsApp/YouTube when wallpaper is covered.",
            granted = permStatus.overlayGranted,
            buttonText = if (permStatus.overlayGranted) "Allowed" else "Optional",
            largeMode = largeMode,
            onClick = onOpenOverlay
        )
    }

    // 3. Close App CTA -> Original Mobile Screen
    Button(
        onClick = onCloseApp,
        colors = ButtonDefaults.buttonColors(containerColor = AccentViolet),
        shape = RoundedCornerShape(16.dp),
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 58.dp)
    ) {
        Text(
            text = "Close App & Use Original Home Screen",
            fontSize = if (largeMode) 16.sp else 14.sp,
            fontWeight = FontWeight.SemiBold
        )
    }
}

@Composable
private fun SettingsTabContent(
    activeLanguage: AssistantLanguage,
    speechRate: Float,
    voicePitch: Float,
    orbDimness: Float,
    blindLargeMode: Boolean,
    floatingBubbleOn: Boolean,
    overlayGranted: Boolean,
    onSelectLanguage: (AssistantLanguage) -> Unit,
    onRateChange: (Float) -> Unit,
    onPitchChange: (Float) -> Unit,
    onDimnessChange: (Float) -> Unit,
    onBlindLargeToggle: (Boolean) -> Unit,
    onFloatingBubbleToggle: (Boolean) -> Unit,
    onTestVoice: () -> Unit
) {
    SectionCard(title = "Language & Natural Voice") {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            AssistantLanguage.entries.forEach { lang ->
                val chosen = lang == activeLanguage
                Button(
                    onClick = { onSelectLanguage(lang) },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (chosen) AccentBlue else Color(0xFF151E36)
                    ),
                    modifier = Modifier
                        .weight(1f)
                        .heightIn(min = 48.dp),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Text(lang.nativeLabel, maxLines = 1)
                }
            }
        }

        Text("Speech Speed: ${"%.2f".format(speechRate)}x", color = Color.White, fontSize = 14.sp)
        Slider(value = speechRate, onValueChange = onRateChange, valueRange = 0.65f..1.45f)

        Text("Voice Tone (Natural Pitch): ${"%.2f".format(voicePitch)}", color = Color.White, fontSize = 14.sp)
        Slider(value = voicePitch, onValueChange = onPitchChange, valueRange = 0.80f..1.20f)

        Button(
            onClick = onTestVoice,
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 50.dp)
        ) {
            Text("Test Greeting Voice (${activeLanguage.nativeLabel})")
        }
    }

    SectionCard(title = "AI Orb Battery & Accessibility") {
        Text(
            text = "Standby Orb Brightness (Dim saves battery): ${(orbDimness * 100).toInt()}%",
            color = Color.White,
            fontSize = 14.sp
        )
        Slider(value = orbDimness, onValueChange = onDimnessChange, valueRange = 0.22f..0.85f)

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text("Blind & Low-Vision Large Mode", color = Color.White, fontWeight = FontWeight.Medium)
                Text("Larger readable controls and text", color = TextMuted, fontSize = 12.sp)
            }
            Switch(checked = blindLargeMode, onCheckedChange = onBlindLargeToggle)
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text("Floating Orb Inside Other Apps", color = Color.White, fontWeight = FontWeight.Medium)
                Text(
                    text = if (overlayGranted) "Double-tap bubble inside WhatsApp/YouTube" else "Allow Overlay in Setup tab first",
                    color = TextMuted,
                    fontSize = 12.sp
                )
            }
            Switch(
                checked = floatingBubbleOn && overlayGranted,
                enabled = overlayGranted,
                onCheckedChange = onFloatingBubbleToggle
            )
        }
    }
}

@Composable
private fun CommandsAndCameraTab(
    activeLanguage: AssistantLanguage,
    largeMode: Boolean,
    onOpenCameraReader: () -> Unit,
    onSpeakGuide: (String) -> Unit
) {
    val commandsList = when (activeLanguage) {
        AssistantLanguage.URDU -> listOf(
            "درمیان میں دو دفعہ ٹچ کریں — ہدایت سلام کہے گا اور آپ کا حکم سنے گا",
            "یوٹیوب کھولو / واٹس ایپ کھولو / فون کھولو",
            "اسکرین پر کیا لکھا ہے؟ (پوری اسکرین پڑھ کر سنائے گا)",
            "کیمرہ کھولو / سامنے کیا لکھا ہے (کیمرہ سے متن پڑھ کر سنائے گا)",
            "آواز کم کرو / آواز زیادہ کرو / واپس جاؤ / ہوم جاؤ",
            "نیچے اسکرول کرو / اوپر اسکرول کرو / نوٹیفکیشن کھولو"
        )
        AssistantLanguage.PASHTO -> listOf(
            "د سکرین په منځ کې دوه ځله ټچ وکړئ — هدایت به سلام ووايي او غږ به واوري",
            "یوټیوب خلاص کړه / واټس اپ خلاص کړه / فون خلاص کړه",
            "په سکرین څه لیکل شوي دي؟",
            "کیمره خلاصه کړه / مخامخ متن ولوله",
            "غږ کم کړه / غږ زیات کړه / شاته لاړ شه / اصلي سکرین ته لاړ شه"
        )
        AssistantLanguage.ENGLISH -> listOf(
            "Double-tap the center AI Orb — Hidayat greets you and listens once",
            "Open YouTube / Open WhatsApp / Open Phone / Open Settings",
            "Read screen (reads every accessible button and label aloud)",
            "Open Camera (captures printed text and reads it aloud)",
            "Volume down / Volume up / Back / Home / Scroll down / Notifications"
        )
    }

    SectionCard(title = "Camera Reader for Blind Users") {
        Text(
            text = "Open CameraX Reader to scan printed text in front of your phone and hear it spoken aloud.",
            fontSize = if (largeMode) 15.sp else 13.sp,
            color = TextMuted
        )
        Button(
            onClick = onOpenCameraReader,
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 54.dp)
        ) {
            Text("Open Camera Text Reader")
        }
    }

    SectionCard(title = "Voice Commands (${activeLanguage.nativeLabel})") {
        commandsList.forEach { line ->
            Text(
                text = "• $line",
                color = Color.White,
                fontSize = if (largeMode) 15.sp else 13.sp,
                lineHeight = if (largeMode) 22.sp else 19.sp
            )
        }
        OutlinedButton(
            onClick = { onSpeakGuide(commandsList.joinToString(". ")) },
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 50.dp)
        ) {
            Text("Read Commands Guide Aloud")
        }
    }
}

@Composable
private fun SectionCard(
    title: String,
    content: @Composable ColumnScope.() -> Unit
) {
    Card(
        colors = CardDefaults.cardColors(containerColor = SurfaceCard),
        border = BorderStroke(1.dp, BorderHairline),
        shape = RoundedCornerShape(22.dp),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = title,
                fontSize = 16.sp,
                fontWeight = FontWeight.SemiBold,
                color = Color.White
            )
            content()
        }
    }
}

@Composable
private fun PermissionRow(
    title: String,
    detail: String,
    granted: Boolean,
    buttonText: String,
    largeMode: Boolean,
    onClick: () -> Unit
) {
    HorizontalDivider(color = BorderHairline)
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(
            modifier = Modifier
                .weight(1f)
                .padding(end = 10.dp),
            verticalArrangement = Arrangement.spacedBy(3.dp)
        ) {
            Text(
                text = title,
                color = Color.White,
                fontWeight = FontWeight.Medium,
                fontSize = if (largeMode) 15.sp else 14.sp
            )
            Text(
                text = if (granted) "Ready · $detail" else "Action needed · $detail",
                color = if (granted) StatusGreen else StatusAmber,
                fontSize = if (largeMode) 13.sp else 12.sp
            )
        }
        Button(
            onClick = onClick,
            colors = ButtonDefaults.buttonColors(
                containerColor = if (granted) Color(0xFF15263B) else AccentBlue
            ),
            shape = RoundedCornerShape(12.dp),
            modifier = Modifier.heightIn(min = 44.dp)
        ) {
            Text(buttonText, maxLines = 1, fontSize = 12.sp)
        }
    }
}
