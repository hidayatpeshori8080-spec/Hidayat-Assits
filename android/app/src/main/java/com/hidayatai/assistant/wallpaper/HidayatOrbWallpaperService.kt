package com.hidayatai.assistant.wallpaper

import android.content.Context
import android.graphics.*
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.service.wallpaper.WallpaperService
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.SurfaceHolder
import com.hidayatai.assistant.data.HidayatPrefs
import com.hidayatai.assistant.service.VoiceActivationForegroundService
import kotlinx.coroutines.flow.MutableStateFlow
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.min
import kotlin.math.sin

enum class OrbVisualMode { IDLE, LISTENING, PROCESSING, SPEAKING }

object OrbStateBus {
    val mode = MutableStateFlow(OrbVisualMode.IDLE)
    val audioAmplitude = MutableStateFlow(0f)
}

/**
 * Renders the Permanent Approved Hidayat AI Orb on the Android System Wallpaper layer—
 * visually BEHIND the phone's ORIGINAL unlocked home-screen icons (no custom launcher).
 *
 * - Dim & battery-saving (~18 FPS) in silent standby; pauses completely when screen is off or app is open.
 * - Detects a quick DOUBLE-TAP on the center Orb via GestureDetector, gives haptic feedback for blind users,
 *   brightens smoothly, and wakes Hidayat AI to speak its greeting and listen for a command.
 */
class HidayatOrbWallpaperService : WallpaperService() {

    override fun onCreateEngine(): Engine = HidayatOrbEngine()

    inner class HidayatOrbEngine : Engine() {
        private val handler = Handler(Looper.getMainLooper())
        private val prefs by lazy { HidayatPrefs(this@HidayatOrbWallpaperService) }
        private var visible = false
        private var phase = 0f
        private var currentBrightness = 0.38f
        private var surfaceW = 0f
        private var surfaceH = 0f

        private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
        }

        private val gestureDetector = GestureDetector(
            this@HidayatOrbWallpaperService,
            object : GestureDetector.SimpleOnGestureListener() {
                override fun onDoubleTap(e: MotionEvent): Boolean {
                    if (isWithinCenterOrbZone(e.x, e.y)) {
                        performGentleHapticPulse()
                        OrbStateBus.mode.value = OrbVisualMode.SPEAKING
                        VoiceActivationForegroundService.triggerDoubleTapSession(
                            this@HidayatOrbWallpaperService
                        )
                        return true
                    }
                    return false
                }
            }
        )

        private val drawRunnable = object : Runnable {
            override fun run() {
                if (!visible) return
                drawFrame()
                // Battery saver: ~18 FPS when dimmed idle; 50–60 FPS when active
                val delayMs = if (OrbStateBus.mode.value == OrbVisualMode.IDLE) 55L else 18L
                handler.postDelayed(this, delayMs)
            }
        }

        override fun onCreate(surfaceHolder: SurfaceHolder?) {
            super.onCreate(surfaceHolder)
            setTouchEventsEnabled(true)
        }

        override fun onTouchEvent(event: MotionEvent?) {
            if (event != null) {
                gestureDetector.onTouchEvent(event)
            }
            super.onTouchEvent(event)
        }

        override fun onSurfaceChanged(holder: SurfaceHolder?, format: Int, width: Int, height: Int) {
            super.onSurfaceChanged(holder, format, width, height)
            surfaceW = width.toFloat()
            surfaceH = height.toFloat()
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

        private fun isWithinCenterOrbZone(x: Float, y: Float): Boolean {
            if (surfaceW <= 0f || surfaceH <= 0f) return true
            val cx = surfaceW / 2f
            val cy = surfaceH * 0.46f
            // Generous center target (~46% of smaller screen dimension) so blind users can hit it effortlessly
            val hitRadius = min(surfaceW, surfaceH) * 0.46f
            return hypot(x - cx, y - cy) <= hitRadius
        }

        @Suppress("DEPRECATION")
        private fun performGentleHapticPulse() {
            runCatching {
                val effect = VibrationEffect.createOneShot(45L, VibrationEffect.DEFAULT_AMPLITUDE)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    val vm = getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
                    vm?.defaultVibrator?.vibrate(effect)
                } else {
                    val v = getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
                    v?.vibrate(effect)
                }
            }
        }

        private fun drawFrame() {
            val holder = surfaceHolder ?: return
            var canvas: Canvas? = null
            try {
                canvas = holder.lockCanvas() ?: return
                val w = canvas.width.toFloat()
                val h = canvas.height.toFloat()
                surfaceW = w
                surfaceH = h
                val cx = w / 2f
                val cy = h * 0.46f

                val mode = OrbStateBus.mode.value
                val amp = OrbStateBus.audioAmplitude.value.coerceIn(0f, 1f)
                val targetBrightness = if (mode == OrbVisualMode.IDLE) {
                    prefs.orbIdleBrightness
                } else {
                    1.0f
                }
                currentBrightness += (targetBrightness - currentBrightness) * 0.14f

                val speed = when (mode) {
                    OrbVisualMode.LISTENING -> 0.055f
                    OrbVisualMode.PROCESSING -> 0.072f
                    OrbVisualMode.SPEAKING -> 0.048f
                    OrbVisualMode.IDLE -> 0.018f
                }
                phase += speed

                val breathe = 1f + sin(phase) * 0.028f + amp * 0.12f
                val baseRadius = min(w, h) * 0.30f * breathe

                fun scaledAlpha(baseAlpha: Int): Int =
                    (baseAlpha * currentBrightness).toInt().coerceIn(8, 255)

                // Deep obsidian dark canvas keeping phone icons crisp & OLED battery usage minimal
                canvas.drawColor(Color.parseColor("#05070E"))

                // 1. Dimmed / active deep-blue & purple ambient energy halo
                paint.shader = RadialGradient(
                    cx, cy, baseRadius * 1.62f,
                    intArrayOf(
                        Color.argb(scaledAlpha(78), 37, 99, 235),
                        Color.argb(scaledAlpha(48), 109, 40, 217),
                        Color.TRANSPARENT
                    ),
                    floatArrayOf(0.25f, 0.62f, 1f),
                    Shader.TileMode.CLAMP
                )
                canvas.drawCircle(cx, cy, baseRadius * 1.62f, paint)

                // 2. Transparent dark obsidian orb core
                paint.shader = RadialGradient(
                    cx - baseRadius * 0.22f,
                    cy - baseRadius * 0.22f,
                    baseRadius,
                    intArrayOf(
                        Color.argb(scaledAlpha(105), 29, 78, 216),
                        Color.argb(scaledAlpha(195), 15, 23, 52),
                        Color.argb(scaledAlpha(120), 88, 28, 135)
                    ),
                    floatArrayOf(0f, 0.55f, 1f),
                    Shader.TileMode.CLAMP
                )
                canvas.drawCircle(cx, cy, baseRadius, paint)

                // 3. Rotating internal energy plume
                val px = cx + cos(phase * 0.9f) * baseRadius * 0.28f
                val py = cy + sin(phase * 0.9f) * baseRadius * 0.28f
                paint.shader = RadialGradient(
                    px, py, baseRadius * 0.72f,
                    intArrayOf(Color.argb(scaledAlpha(130), 139, 92, 246), Color.TRANSPARENT),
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
                strokePaint.alpha = scaledAlpha(235)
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
