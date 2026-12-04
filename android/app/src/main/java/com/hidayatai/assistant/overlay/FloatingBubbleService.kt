package com.hidayatai.assistant.overlay

import android.app.Service
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.IBinder
import android.provider.Settings
import android.view.GestureDetector
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import com.hidayatai.assistant.service.VoiceActivationForegroundService

/**
 * Optional movable transparent blue-purple floating AI Orb bubble.
 * Useful when the user is inside another app (like WhatsApp or YouTube) where the home-screen
 * wallpaper is covered: double-tap the bubble to wake Hidayat AI cleanly.
 */
class FloatingBubbleService : Service() {

    private var windowManager: WindowManager? = null
    private var bubbleView: View? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (!Settings.canDrawOverlays(this)) {
            stopSelf()
            return START_NOT_STICKY
        }
        if (bubbleView == null) {
            attachBubble()
        }
        return START_STICKY
    }

    private fun attachBubble() {
        val wm = getSystemService(WINDOW_SERVICE) as? WindowManager ?: return
        windowManager = wm

        val density = resources.displayMetrics.density
        val sizePx = (58 * density).toInt()

        val params = WindowManager.LayoutParams(
            sizePx,
            sizePx,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = (24 * density).toInt()
            y = (220 * density).toInt()
        }

        val bg = GradientDrawable(
            GradientDrawable.Orientation.TL_BR,
            intArrayOf(
                Color.argb(185, 29, 78, 216),
                Color.argb(190, 15, 23, 52),
                Color.argb(185, 124, 58, 237)
            )
        ).apply {
            shape = GradientDrawable.OVAL
            setStroke((2 * density).toInt(), Color.argb(210, 147, 197, 253))
        }

        val detector = GestureDetector(
            this,
            object : GestureDetector.SimpleOnGestureListener() {
                override fun onDoubleTap(e: MotionEvent): Boolean {
                    VoiceActivationForegroundService.triggerDoubleTapSession(this@FloatingBubbleService)
                    return true
                }
            }
        )

        var initialX = 0
        var initialY = 0
        var touchX = 0f
        var touchY = 0f

        val view = View(this).apply {
            background = bg
            contentDescription = "Hidayat AI Floating Orb. Double tap to speak."
            setOnTouchListener { _, event ->
                detector.onTouchEvent(event)
                when (event.action) {
                    MotionEvent.ACTION_DOWN -> {
                        initialX = params.x
                        initialY = params.y
                        touchX = event.rawX
                        touchY = event.rawY
                        true
                    }
                    MotionEvent.ACTION_MOVE -> {
                        params.x = initialX + (event.rawX - touchX).toInt()
                        params.y = initialY + (event.rawY - touchY).toInt()
                        runCatching { wm.updateViewLayout(this, params) }
                        true
                    }
                    else -> true
                }
            }
        }

        bubbleView = view
        runCatching { wm.addView(view, params) }
    }

    override fun onDestroy() {
        bubbleView?.let { v -> runCatching { windowManager?.removeView(v) } }
        bubbleView = null
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
