package com.hidayatai.assistant.voice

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
