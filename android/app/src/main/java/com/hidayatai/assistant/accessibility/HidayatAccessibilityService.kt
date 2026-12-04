package com.hidayatai.assistant.accessibility

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.graphics.Path
import android.os.Bundle
import android.os.SystemClock
import android.view.KeyEvent
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import com.hidayatai.assistant.service.VoiceActivationForegroundService
import com.hidayatai.assistant.wallpaper.OrbStateBus
import com.hidayatai.assistant.wallpaper.OrbVisualMode

/**
 * Permitted Android AccessibilityService for Hidayat AI.
 * Listens for a quick DOUBLE-PRESS of Volume Up (KEYCODE_VOLUME_UP within 450ms) to trigger
 * single-command voice listening—staying silent for everyone else until triggered.
 */
class HidayatAccessibilityService : AccessibilityService() {

    private var lastVolumeUpPressMs: Long = 0L

    companion object {
        private const val DOUBLE_PRESS_WINDOW_MS = 450L

        @Volatile
        var instance: HidayatAccessibilityService? = null
            private set
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
    }

    override fun onKeyEvent(event: KeyEvent?): Boolean {
        if (event == null || event.keyCode != KeyEvent.KEYCODE_VOLUME_UP) {
            return super.onKeyEvent(event)
        }
        if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
            val now = SystemClock.uptimeMillis()
            if (now - lastVolumeUpPressMs <= DOUBLE_PRESS_WINDOW_MS) {
                lastVolumeUpPressMs = 0L
                OrbStateBus.mode.value = OrbVisualMode.LISTENING
                VoiceActivationForegroundService.triggerSingleCommandListening(this)
                return true
            }
            lastVolumeUpPressMs = now
        }
        return super.onKeyEvent(event)
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        // Event-driven only; avoid continuous polling to protect battery.
    }

    override fun onInterrupt() {
        // Gracefully yield to system accessibility interruption.
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        super.onDestroy()
    }

    fun navigateBack(): Boolean = performGlobalAction(GLOBAL_ACTION_BACK)
    fun navigateHome(): Boolean = performGlobalAction(GLOBAL_ACTION_HOME)
    fun openRecents(): Boolean = performGlobalAction(GLOBAL_ACTION_RECENTS)

    fun readAccessibleScreenSummary(maxItems: Int = 25): List<String> {
        val root = rootInActiveWindow ?: return emptyList()
        val items = mutableListOf<String>()
        collectReadableNodes(root, items, maxItems)
        return items.distinct()
    }

    private fun collectReadableNodes(
        node: AccessibilityNodeInfo?,
        output: MutableList<String>,
        limit: Int
    ) {
        if (node == null || output.size >= limit) return
        if (node.isPassword) return

        val label = (node.text ?: node.contentDescription)?.toString()?.trim()
        if (!label.isNullOrEmpty() && node.isVisibleToUser) {
            output.add(label)
        }
        for (i in 0 until node.childCount) {
            collectReadableNodes(node.getChild(i), output, limit)
            if (output.size >= limit) break
        }
    }

    fun clickElementByLabel(query: String): Boolean {
        val root = rootInActiveWindow ?: return false
        val matches = root.findAccessibilityNodeInfosByText(query)
        val clickable = matches.firstOrNull { it.isVisibleToUser && !it.isPassword }
            ?.let { findClickableParent(it) } ?: return false
        return clickable.performAction(AccessibilityNodeInfo.ACTION_CLICK)
    }

    fun typeTextInFocusedField(text: String): Boolean {
        val root = rootInActiveWindow ?: return false
        val focused = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT) ?: return false
        if (focused.isPassword) return false
        val args = Bundle().apply {
            putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text)
        }
        return focused.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
    }

    fun scrollForward(): Boolean {
        val metrics = resources.displayMetrics
        val x = metrics.widthPixels * 0.5f
        val path = Path().apply {
            moveTo(x, metrics.heightPixels * 0.72f)
            lineTo(x, metrics.heightPixels * 0.28f)
        }
        val gesture = GestureDescription.Builder()
            .addStroke(GestureDescription.StrokeDescription(path, 0L, 280L))
            .build()
        return dispatchGesture(gesture, null, null)
    }

    private fun findClickableParent(node: AccessibilityNodeInfo?): AccessibilityNodeInfo? {
        var current = node
        while (current != null) {
            if (current.isClickable) return current
            current = current.parent
        }
        return null
    }
}
