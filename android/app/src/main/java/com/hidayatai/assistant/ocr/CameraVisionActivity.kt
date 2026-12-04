package com.hidayatai.assistant.ocr

import android.Manifest
import android.content.pm.PackageManager
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import androidx.activity.compose.setContent
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import com.hidayatai.assistant.data.AssistantLanguage
import com.hidayatai.assistant.data.HidayatPrefs
import com.hidayatai.assistant.voice.NaturalVoiceHelper

/**
 * CameraX Text & Vision Reader for blind and visually impaired users.
 * Captures what is in front of the camera, extracts text on-device, and reads it aloud
 * strictly in the user's selected language voice configuration.
 */
class CameraVisionActivity : FragmentActivity() {

    companion object {
        const val EXTRA_AUTO_SCAN = "extra_auto_scan"
    }

    private lateinit var prefs: HidayatPrefs
    private var imageCapture: ImageCapture? = null
    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private val mainHandler = Handler(Looper.getMainLooper())

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        prefs = HidayatPrefs(this)
        val autoScan = intent.getBooleanExtra(EXTRA_AUTO_SCAN, false)

        tts = TextToSpeech(this) { status ->
            ttsReady = status == TextToSpeech.SUCCESS
            if (ttsReady) {
                NaturalVoiceHelper.configureNaturalVoice(
                    tts!!,
                    prefs.selectedLanguage,
                    prefs.speechRate,
                    prefs.voicePitch
                )
            }
        }

        val hasCamera = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.CAMERA
        ) == PackageManager.PERMISSION_GRANTED

        setContent {
            var statusText by remember {
                mutableStateOf(
                    if (hasCamera) "Point camera at text and tap Read Aloud."
                    else "Camera permission not granted yet. Enable Camera in Hidayat AI Setup."
                )
            }
            var capturedText by remember { mutableStateOf("") }
            var scanning by remember { mutableStateOf(false) }

            val triggerScan: () -> Unit = {
                if (hasCamera && !scanning) {
                    scanning = true
                    statusText = "Scanning..."
                    captureAndRead { ok, text ->
                        scanning = false
                        if (ok && text.isNotBlank()) {
                            capturedText = text
                            statusText = "Text recognized and reading aloud."
                            speakAloud(text)
                        } else {
                            statusText = text
                            speakAloud(text)
                        }
                    }
                }
            }

            LaunchedEffect(autoScan, hasCamera) {
                if (autoScan && hasCamera) {
                    mainHandler.postDelayed({ triggerScan() }, 2200L)
                }
            }

            MaterialTheme(colorScheme = darkColorScheme()) {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color(0xFF070912))
                        .windowInsetsPadding(WindowInsets.safeDrawing)
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            "Hidayat Camera Reader",
                            style = MaterialTheme.typography.titleLarge,
                            color = Color.White
                        )
                        OutlinedButton(onClick = { finish() }) {
                            Text("Close")
                        }
                    }

                    if (hasCamera) {
                        AndroidView(
                            factory = { ctx ->
                                PreviewView(ctx).also { previewView ->
                                    bindCamera(previewView)
                                }
                            },
                            modifier = Modifier
                                .fillMaxWidth()
                                .weight(1f)
                        )
                    } else {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .weight(1f)
                                .background(Color(0xFF0E1426)),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(statusText, color = Color(0xFFCBD5E1), modifier = Modifier.padding(20.dp))
                        }
                    }

                    Text(statusText, style = MaterialTheme.typography.bodyMedium, color = Color(0xFF93C5FD))

                    if (capturedText.isNotBlank()) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(max = 140.dp)
                                .background(Color(0xFF0E1426))
                                .verticalScroll(rememberScrollState())
                                .padding(12.dp)
                        ) {
                            Text(capturedText, color = Color.White, style = MaterialTheme.typography.bodyLarge)
                        }
                    }

                    Button(
                        onClick = triggerScan,
                        enabled = hasCamera && !scanning,
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 58.dp)
                    ) {
                        Text(if (scanning) "Reading..." else "Capture & Read Aloud")
                    }
                }
            }
        }
    }

    private fun bindCamera(previewView: PreviewView) {
        val future = ProcessCameraProvider.getInstance(this)
        future.addListener({
            val provider = future.get()
            val preview = Preview.Builder().build().also {
                it.surfaceProvider = previewView.surfaceProvider
            }
            val capture = ImageCapture.Builder()
                .setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY)
                .build()
            imageCapture = capture
            runCatching {
                provider.unbindAll()
                provider.bindToLifecycle(this, CameraSelector.DEFAULT_BACK_CAMERA, preview, capture)
            }
        }, ContextCompat.getMainExecutor(this))
    }

    private fun captureAndRead(onResult: (Boolean, String) -> Unit) {
        val capture = imageCapture ?: run {
            onResult(false, "Camera is still starting. Please tap Capture again.")
            return
        }
        capture.takePicture(
            ContextCompat.getMainExecutor(this),
            object : ImageCapture.OnImageCapturedCallback() {
                override fun onCaptureSuccess(image: ImageProxy) {
                    val bitmap = image.toBitmap()
                    val rotation = image.imageInfo.rotationDegrees
                    image.close()

                    val input = InputImage.fromBitmap(bitmap, rotation)
                    val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
                    recognizer.process(input)
                        .addOnSuccessListener { visionText ->
                            val clean = visionText.text.trim()
                            if (clean.isEmpty()) {
                                val msg = when (prefs.selectedLanguage) {
                                    AssistantLanguage.URDU -> "کوئی واضح متن نظر نہیں آیا۔ روشنی بہتر کریں اور کیمرہ سیدھا رکھیں۔"
                                    AssistantLanguage.PASHTO -> "روښانه متن ونه لیدل شو. رڼا زیاته کړئ او موبایل سم ونیسئ."
                                    AssistantLanguage.ENGLISH -> "No clear text detected. Add more light, hold steady, and try again."
                                }
                                onResult(false, msg)
                            } else {
                                onResult(true, clean)
                            }
                        }
                        .addOnFailureListener {
                            onResult(false, "Unable to read text from image. Please retry.")
                        }
                }

                override fun onError(exception: ImageCaptureException) {
                    onResult(false, "Camera capture failed. Please try again.")
                }
            }
        )
    }

    private fun speakAloud(text: String) {
        if (!ttsReady) return
        NaturalVoiceHelper.configureNaturalVoice(
            tts!!,
            prefs.selectedLanguage,
            prefs.speechRate,
            prefs.voicePitch
        )
        tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "camera_ocr_read")
    }

    override fun onDestroy() {
        tts?.shutdown()
        super.onDestroy()
    }
}
