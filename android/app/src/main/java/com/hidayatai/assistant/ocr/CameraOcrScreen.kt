package com.hidayatai.assistant.ocr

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
