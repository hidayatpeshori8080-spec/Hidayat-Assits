package com.hidayatai.assistant.voice

import android.speech.tts.TextToSpeech
import android.speech.tts.Voice
import com.hidayatai.assistant.data.AssistantLanguage
import java.util.Locale

/**
 * Selects the highest-quality natural-sounding Android TTS voice available on the device
 * for the strictly chosen language (Urdu, Pashto, or English) to avoid robotic speech.
 */
object NaturalVoiceHelper {

    fun configureNaturalVoice(
        tts: TextToSpeech,
        language: AssistantLanguage,
        rate: Float,
        pitch: Float
    ) {
        val targetLocale = Locale.forLanguageTag(language.localeTag)
        val fallbackLocales = when (language) {
            AssistantLanguage.URDU -> listOf(
                Locale.forLanguageTag("ur-PK"),
                Locale.forLanguageTag("ur-IN"),
                Locale.forLanguageTag("ur")
            )
            AssistantLanguage.PASHTO -> listOf(
                Locale.forLanguageTag("ps-AF"),
                Locale.forLanguageTag("ps-PK"),
                Locale.forLanguageTag("ps"),
                Locale.forLanguageTag("ur-PK")
            )
            AssistantLanguage.ENGLISH -> listOf(
                Locale.forLanguageTag("en-US"),
                Locale.forLanguageTag("en-GB"),
                Locale.ENGLISH
            )
        }

        val allVoices = runCatching { tts.voices?.toList().orEmpty() }.getOrDefault(emptyList())
        var bestVoice: Voice? = null

        for (loc in fallbackLocales) {
            val matching = allVoices.filter { v ->
                v.locale.language.equals(loc.language, ignoreCase = true)
            }
            if (matching.isNotEmpty()) {
                // Prefer exact region match + highest quality (400/500 = high/very-high neural quality)
                bestVoice = matching.sortedWith(
                    compareByDescending<Voice> { it.locale.country.equals(loc.country, ignoreCase = true) }
                        .thenByDescending { it.quality }
                        .thenBy { it.latency }
                ).firstOrNull()
                if (bestVoice != null) break
            }
        }

        if (bestVoice != null) {
            tts.voice = bestVoice
        } else {
            tts.language = targetLocale
        }

        tts.setSpeechRate(rate.coerceIn(0.65f, 1.45f))
        tts.setPitch(pitch.coerceIn(0.8f, 1.2f))
    }

    fun phrase(language: AssistantLanguage, key: String, arg: String = ""): String {
        return when (language) {
            AssistantLanguage.URDU -> when (key) {
                "greeting" -> language.greeting
                "opening" -> "$arg کھول رہا ہوں۔"
                "not_installed" -> "$arg آپ کے موبائل میں انسٹال نہیں ہے۔"
                "vol_down" -> "آواز کم کر دی ہے۔"
                "vol_up" -> "آواز بڑھا دی ہے۔"
                "muted" -> "آواز بند کر دی ہے۔"
                "back" -> "پیچھے جا رہا ہوں۔"
                "home" -> "ہوم اسکرین پر آ گیا ہوں۔"
                "recents" -> "حالیہ ایپس دکھا رہا ہوں۔"
                "notifications" -> "نوٹیفکیشن پینل کھول رہا ہوں۔"
                "scroll_down" -> "نیچے اسکرول کر رہا ہوں۔"
                "scroll_up" -> "اوپر اسکرول کر رہا ہوں۔"
                "clicked" -> "$arg پر کلک کر دیا ہے۔"
                "not_found" -> "$arg اسکرین پر نہیں ملا۔"
                "typed" -> "لکھ دیا گیا ہے۔"
                "screen_empty" -> "اسکرین پر پڑھنے کے لیے کوئی متن نہیں ملا۔"
                "no_speech" -> "کوئی آواز سنائی نہیں دی۔ دوبارہ درمیان میں دو دفعہ ٹچ کریں۔"
                "camera_opening" -> "کیمرہ ریڈر کھول رہا ہوں، فون کو متن کے سامنے رکھیں۔"
                "unrecognized" -> "معاف کیجیے، آپ کی بات سمجھ نہیں آئی: $arg"
                else -> arg
            }
            AssistantLanguage.PASHTO -> when (key) {
                "greeting" -> language.greeting
                "opening" -> "$arg خلاصوم."
                "not_installed" -> "$arg ستاسو په موبایل کې نشته."
                "vol_down" -> "غږ مې کم کړ."
                "vol_up" -> "غږ مې زیات کړ."
                "muted" -> "غږ مې بند کړ."
                "back" -> "شاته ځم."
                "home" -> "اصلي سکرین ته راغلم."
                "recents" -> "وروستي ایپونه ښیم."
                "notifications" -> "خبرتیاوې خلاصوم."
                "scroll_down" -> "لاندې ځم."
                "scroll_up" -> "پورته ځم."
                "clicked" -> "په $arg کلیک وشو."
                "not_found" -> "$arg په سکرین ونه موندل شو."
                "typed" -> "متن ولیکل شو."
                "screen_empty" -> "په سکرین د لوستلو لپاره متن ونه موندل شو."
                "no_speech" -> "غږ وانه ورېدل شو. بیا د سکرین په منځ کې دوه ځله ټچ وکړئ."
                "camera_opening" -> "کیمره خلاصوم، موبایل د متن مخې ته ونیسئ."
                "unrecognized" -> "وبښئ، ستاسو خبره مې ونه پېژنده: $arg"
                else -> arg
            }
            AssistantLanguage.ENGLISH -> when (key) {
                "greeting" -> language.greeting
                "opening" -> "Opening $arg."
                "not_installed" -> "$arg is not installed on this phone."
                "vol_down" -> "Lowering volume."
                "vol_up" -> "Increasing volume."
                "muted" -> "Volume muted."
                "back" -> "Going back."
                "home" -> "Returning to home screen."
                "recents" -> "Opening recent apps."
                "notifications" -> "Opening notifications."
                "scroll_down" -> "Scrolling down."
                "scroll_up" -> "Scrolling up."
                "clicked" -> "Tapped $arg."
                "not_found" -> "Could not find $arg on this screen."
                "typed" -> "Text entered."
                "screen_empty" -> "No readable text was found on this screen."
                "no_speech" -> "I did not hear a command. Double-tap the center orb to try again."
                "camera_opening" -> "Opening camera reader. Hold the phone steady in front of text."
                "unrecognized" -> "I heard $arg, but did not match a device action."
                else -> arg
            }
        }
    }
}
