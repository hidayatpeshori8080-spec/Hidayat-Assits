package com.hidayatai.assistant.wallpaper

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

object OrbStateBus {
    val mode = MutableStateFlow(OrbVisualMode.IDLE)
    val audioAmplitude = MutableStateFlow(0f)
}

/**
 * Renders the Permanent Approved Hidayat AI Orb on the Android System Wallpaper layer—
 * visually BEHIND the phone's original home-screen icons even after the Hidayat AI app is closed.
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

                canvas.drawColor(Color.parseColor("#070912"))

                // 1. Deep-blue & purple ambient energy halo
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
