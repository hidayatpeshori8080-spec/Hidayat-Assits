package com.hidayatai.assistant.accessibility

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.graphics.Path
import android.os.Bundle
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Full Permitted Android AccessibilityService for blind & disabled users.
 * Supports Back, Home, Recents, Notifications, Quick Settings, Scroll Up/Down,
 * clicking buttons by spoken name, typing into focused fields, and reading accessible screen content.
 * Respects password fields and lock-screen security.
 */
class HidayatAccessibilityService : AccessibilityService() {

    companion object {
        @Volatile
        var instance: HidayatAccessibilityService? = null
            private set
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        // Event-driven only; zero background polling to preserve battery.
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
    fun openNotifications(): Boolean = performGlobalAction(GLOBAL_ACTION_NOTIFICATIONS)
    fun openQuickSettings(): Boolean = performGlobalAction(GLOBAL_ACTION_QUICK_SETTINGS)

    fun readAccessibleScreenSummary(maxItems: Int = 35): List<String> {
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
        val cleaned = query.trim()
        if (cleaned.isEmpty()) return false
        val root = rootInActiveWindow ?: return false

        val directMatches = root.findAccessibilityNodeInfosByText(cleaned)
        val directClickable = directMatches
            .firstOrNull { it.isVisibleToUser && !it.isPassword }
            ?.let { findClickableParent(it) }
        if (directClickable != null) {
            return directClickable.performAction(AccessibilityNodeInfo.ACTION_CLICK)
        }

        val fallbackNode = findNodeByDescription(root, cleaned.lowercase())
        val fallbackClickable = findClickableParent(fallbackNode)
        return fallbackClickable?.performAction(AccessibilityNodeInfo.ACTION_CLICK) == true
    }

    private fun findNodeByDescription(node: AccessibilityNodeInfo?, queryLower: String): AccessibilityNodeInfo? {
        if (node == null || node.isPassword) return null
        val text = (node.text ?: node.contentDescription)?.toString()?.lowercase().orEmpty()
        if (node.isVisibleToUser && text.contains(queryLower)) return node
        for (i in 0 until node.childCount) {
            val found = findNodeByDescription(node.getChild(i), queryLower)
            if (found != null) return found
        }
        return null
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

    fun scrollForward(): Boolean = performVerticalSwipe(0.74f, 0.26f)
    fun scrollBackward(): Boolean = performVerticalSwipe(0.26f, 0.74f)

    private fun performVerticalSwipe(startFraction: Float, endFraction: Float): Boolean {
        val metrics = resources.displayMetrics
        val x = metrics.widthPixels * 0.5f
        val path = Path().apply {
            moveTo(x, metrics.heightPixels * startFraction)
            lineTo(x, metrics.heightPixels * endFraction)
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
