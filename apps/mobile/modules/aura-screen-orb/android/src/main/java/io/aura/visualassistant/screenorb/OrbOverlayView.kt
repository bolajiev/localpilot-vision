package io.aura.visualassistant.screenorb

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.animation.LinearInterpolator
import kotlin.math.hypot
import kotlin.math.min

/**
 * Monochrome Shazam-style scan orb drawn directly to the overlay window so it
 * has no React Native or Jetpack Compose dependency. Tap to scan, drag to move.
 */
internal class OrbOverlayView(
  context: Context,
  private val onTap: () -> Unit,
  private val onDrag: (Float, Float) -> Unit,
  private val onMoveEnd: () -> Unit
) : View(context) {
  private val density = resources.displayMetrics.density
  private val touchSlop = ViewConfiguration.get(context).scaledTouchSlop.toFloat()
  private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
  private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    strokeCap = Paint.Cap.ROUND
  }
  private val arcRect = RectF()

  private var pressed = false
  private var dragging = false
  private var downRawX = 0f
  private var downRawY = 0f
  private var lastRawX = 0f
  private var lastRawY = 0f
  private var rotation = 0f
  private var scanning = false
  private var animator: ValueAnimator? = null

  init {
    isClickable = true
    importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_YES
    contentDescription = "Scan this screen with LocalPilot Vision"
    elevation = 6f * density
  }

  fun setScanning(active: Boolean) {
    if (scanning == active) return
    scanning = active
    if (active) {
      animator?.cancel()
      animator = ValueAnimator.ofFloat(0f, 360f).apply {
        duration = 850L
        repeatCount = ValueAnimator.INFINITE
        interpolator = LinearInterpolator()
        addUpdateListener { animation ->
          rotation = animation.animatedValue as Float
          invalidate()
        }
        start()
      }
    } else {
      animator?.cancel()
      animator = null
      rotation = 0f
      invalidate()
    }
  }

  override fun onDetachedFromWindow() {
    animator?.cancel()
    animator = null
    super.onDetachedFromWindow()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val cx = width / 2f
    val cy = height / 2f
    val radius = min(width, height) * 0.4f
    val scale = if (pressed) 0.93f else 1f
    canvas.save()
    canvas.scale(scale, scale, cx, cy)

    // Wide faint monochrome halo keeps the orb legible over bright screens.
    strokePaint.strokeWidth = density
    strokePaint.color = Color.argb(42, 255, 255, 255)
    canvas.drawCircle(cx, cy, radius + 3.5f * density, strokePaint)

    // Orb body: deep black lens with a subtle graphite highlight.
    fillPaint.shader = RadialGradient(
      cx,
      cy - radius * 0.3f,
      radius * 1.45f,
      intArrayOf(Color.rgb(48, 48, 48), Color.rgb(10, 10, 10)),
      floatArrayOf(0f, 1f),
      Shader.TileMode.CLAMP
    )
    canvas.drawCircle(cx, cy, radius, fillPaint)
    fillPaint.shader = null

    strokePaint.strokeWidth = 1.25f * density
    strokePaint.color = Color.argb(96, 255, 255, 255)
    canvas.drawCircle(cx, cy, radius, strokePaint)

    // Open scan ring: the Shazam-like signature mark.
    val arcRadius = radius * 0.54f
    arcRect.set(cx - arcRadius, cy - arcRadius, cx + arcRadius, cy + arcRadius)
    strokePaint.strokeWidth = 2.35f * density
    strokePaint.color = Color.rgb(245, 245, 243)
    canvas.drawArc(arcRect, -90f + rotation, 250f, false, strokePaint)

    strokePaint.strokeWidth = 1.45f * density
    strokePaint.color = Color.argb(126, 245, 245, 243)
    canvas.drawArc(arcRect, 42f + rotation, 92f, false, strokePaint)

    fillPaint.color = Color.rgb(245, 245, 243)
    canvas.drawCircle(cx, cy, 3.35f * density, fillPaint)
    canvas.restore()
  }

  override fun onTouchEvent(event: MotionEvent): Boolean {
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        pressed = true
        dragging = false
        downRawX = event.rawX
        downRawY = event.rawY
        lastRawX = event.rawX
        lastRawY = event.rawY
        invalidate()
        return true
      }

      MotionEvent.ACTION_MOVE -> {
        if (!dragging) {
          val distance = hypot((event.rawX - downRawX).toDouble(), (event.rawY - downRawY).toDouble())
          if (distance > touchSlop) {
            dragging = true
            pressed = false
            invalidate()
          }
        }
        if (dragging) {
          val dx = event.rawX - lastRawX
          val dy = event.rawY - lastRawY
          if (dx != 0f || dy != 0f) onDrag(dx, dy)
        }
        lastRawX = event.rawX
        lastRawY = event.rawY
        return true
      }

      MotionEvent.ACTION_UP -> {
        pressed = false
        invalidate()
        if (dragging) {
          dragging = false
          onMoveEnd()
        } else {
          performClick()
        }
        return true
      }

      MotionEvent.ACTION_CANCEL -> {
        if (dragging) onMoveEnd()
        dragging = false
        pressed = false
        invalidate()
        return true
      }
    }
    return super.onTouchEvent(event)
  }

  override fun performClick(): Boolean {
    super.performClick()
    onTap()
    return true
  }
}
