package com.hidayatai.assistant.data

import android.content.Context

enum class AssistantLanguage(
    val code: String,
    val displayName: String,
    val nativeLabel: String,
    val localeTag: String,
    val greeting: String
) {
    URDU(
        code = "ur",
        displayName = "Urdu",
        nativeLabel = "اردو",
        localeTag = "ur-PK",
        greeting = "ہیلو، میں ہدایت ہوں۔ بتائیے میں آپ کی کیا مدد کروں؟"
    ),
    PASHTO(
        code = "ps",
        displayName = "Pashto",
        nativeLabel = "پښتو",
        localeTag = "ps-AF",
        greeting = "سلام، زه هدایت یم. راته ووایه ستاسو څه مرسته وکړم؟"
    ),
    ENGLISH(
        code = "en",
        displayName = "English",
        nativeLabel = "English",
        localeTag = "en-US",
        greeting = "Hey, I am Hidayat. Tell me how I can help you?"
    );

    companion object {
        fun fromCode(code: String?): AssistantLanguage =
            entries.firstOrNull { it.code == code } ?: URDU
    }
}

/**
 * Persistent local preferences for Hidayat AI.
 * Strictly enforces the single language chosen during setup (changeable anytime in Settings).
 */
class HidayatPrefs(context: Context) {
    private val prefs = context.getSharedPreferences("hidayat_setup", Context.MODE_PRIVATE)

    var selectedLanguage: AssistantLanguage
        get() = AssistantLanguage.fromCode(prefs.getString("selected_language", "ur"))
        set(value) = prefs.edit().putString("selected_language", value.code).apply()

    var speechRate: Float
        get() = prefs.getFloat("speech_rate", 0.96f)
        set(value) = prefs.edit().putFloat("speech_rate", value.coerceIn(0.65f, 1.45f)).apply()

    var voicePitch: Float
        get() = prefs.getFloat("voice_pitch", 1.0f)
        set(value) = prefs.edit().putFloat("voice_pitch", value.coerceIn(0.8f, 1.2f)).apply()

    /** Standby dimness behind original icons (0.25f = very dim battery saver, 0.85f = bright). */
    var orbIdleBrightness: Float
        get() = prefs.getFloat("orb_idle_brightness", 0.38f)
        set(value) = prefs.edit().putFloat("orb_idle_brightness", value.coerceIn(0.22f, 0.85f)).apply()

    var blindLargeMode: Boolean
        get() = prefs.getBoolean("blind_large_mode", true)
        set(value) = prefs.edit().putBoolean("blind_large_mode", value).apply()

    var backgroundAssistantEnabled: Boolean
        get() = prefs.getBoolean("background_assistant_enabled", false)
        set(value) = prefs.edit().putBoolean("background_assistant_enabled", value).apply()

    var floatingBubbleEnabled: Boolean
        get() = prefs.getBoolean("floating_bubble_enabled", false)
        set(value) = prefs.edit().putBoolean("floating_bubble_enabled", value).apply()

    var setupLanguageChosen: Boolean
        get() = prefs.getBoolean("setup_language_chosen", false)
        set(value) = prefs.edit().putBoolean("setup_language_chosen", value).apply()
}
