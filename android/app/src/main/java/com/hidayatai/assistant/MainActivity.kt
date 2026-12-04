package com.hidayatai.assistant

import android.Manifest
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import com.hidayatai.assistant.service.VoiceActivationForegroundService
import com.hidayatai.assistant.setup.OriginalHomeOrbSetup

class MainActivity : FragmentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(colorScheme = darkColorScheme()) {
                SetupHomeScreen(onCloseApp = { moveTaskToBack(true) })
            }
        }
    }
}

@Composable
private fun SetupHomeScreen(onCloseApp: () -> Unit) {
    val context = LocalContext.current
    var statusNote by remember {
        mutableStateOf(
            "Complete these 3 quick steps once, then close the app. Your original phone icons stay untouched with the AI Orb behind them—press Volume + twice anytime to speak."
        )
    }

    val permissionsLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { results ->
        val micGranted = results[Manifest.permission.RECORD_AUDIO] == true
        if (micGranted) {
            val prefs = context.getSharedPreferences("hidayat_setup", Context.MODE_PRIVATE)
            prefs.edit().putBoolean("background_assistant_enabled", true).apply()
            ContextCompat.startForegroundService(
                context,
                Intent(context, VoiceActivationForegroundService::class.java)
            )
            statusNote = "Microphone ready and silent standby active. Press Volume + twice anywhere to speak."
        } else {
            statusNote = "Microphone permission is required so Hidayat AI can hear your command after Volume + ×2."
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF070912))
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("Hidayat AI Setup", style = MaterialTheme.typography.headlineSmall, color = Color.White)
        Text(statusNote, style = MaterialTheme.typography.bodyMedium, color = Color(0xFFCBD5E1))

        Button(
            onClick = {
                context.startActivity(OriginalHomeOrbSetup.openApplyOrbBehindIconsIntent(context))
            },
            modifier = Modifier.fillMaxWidth().heightIn(min = 52.dp)
        ) {
            Text("1. Set AI Orb Behind Original Icons")
        }

        Button(
            onClick = {
                context.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
            },
            modifier = Modifier.fillMaxWidth().heightIn(min = 52.dp)
        ) {
            Text("2. Enable Accessibility (Volume + ×2)")
        }

        Button(
            onClick = {
                val perms = mutableListOf(Manifest.permission.RECORD_AUDIO)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    perms.add(Manifest.permission.POST_NOTIFICATIONS)
                }
                permissionsLauncher.launch(perms.toTypedArray())
            },
            modifier = Modifier.fillMaxWidth().heightIn(min = 52.dp)
        ) {
            Text("3. Allow Microphone & Start Standby")
        }

        OutlinedButton(
            onClick = onCloseApp,
            modifier = Modifier.fillMaxWidth().heightIn(min = 52.dp)
        ) {
            Text("Close App (Return to Original Screen)")
        }
    }
}
