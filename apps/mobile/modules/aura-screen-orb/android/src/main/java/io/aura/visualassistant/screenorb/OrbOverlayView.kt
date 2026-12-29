package io.aura.visualassistant.screenorb

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.DashPathEffect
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
 * Daylights Optics floating lens drawn directly to the overlay window so it
 * has no React Native or Jetpack Compose dependency. An ink disc with an open
 * paper ring, a signal-orange sun and a cobalt arc of understanding. Tap to
 * scan, drag to move.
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
    val radius = min(width, height) * 0.41f
    val scale = if (pressed) 0.93f else 1f
    canvas.save()
    canvas.scale(scale, scale, cx, cy)

    // Paper halo keeps the ink lens readable over both bright and dark apps.
    strokePaint.strokeWidth = 1.25f * density
    strokePaint.color = Color.argb(150, 245, 245, 240)
    canvas.drawCircle(cx, cy, radius + 3.2f * density, strokePaint)

    // Ink glass disc.
    fillPaint.shader = RadialGradient(
      cx,
      cy - radius * 0.35f,
      radius * 1.5f,
      intArrayOf(Color.rgb(27, 30, 37), Color.rgb(10, 11, 13)),
      floatArrayOf(0f, 1f),
      Shader.TileMode.CLAMP
    )
    canvas.drawCircle(cx, cy, radius, fillPaint)
    fillPaint.shader = null

    strokePaint.strokeWidth = 1.4f * density
    strokePaint.color = Color.rgb(245, 245, 240)
    canvas.drawCircle(cx, cy, radius, strokePaint)

    // Open aperture ring with a gap at the upper right for the orange sun.
    val ringRadius = radius * 0.63f
    arcRect.set(cx - ringRadius, cy - ringRadius, cx + ringRadius, cy + ringRadius)
    strokePaint.strokeWidth = 3.1f * density
    strokePaint.color = Color.rgb(245, 245, 240)
    canvas.drawArc(arcRect, -8f, 286f, false, strokePaint)

    // Cobalt arc of understanding on the inside.
    val arcRadius = radius * 0.42f
    arcRect.set(cx - arcRadius, cy - arcRadius, cx + arcRadius, cy + arcRadius)
    strokePaint.strokeWidth = 2.5f * density
    strokePaint.color = Color.rgb(140, 155, 255)
    canvas.drawArc(arcRect, 126f, 162f, false, strokePaint)

    // Signal-orange sun sits in the opening.
    val sunTheta = Math.toRadians(-42.0)
    val sunDistance = ringRadius
    val sunX = cx + kotlin.math.cos(sunTheta).toFloat() * sunDistance
    val sunY = cy + kotlin.math.sin(sunTheta).toFloat() * sunDistance
    fillPaint.color = Color.rgb(255, 90, 20)
    canvas.drawCircle(sunX, sunY, 5.2f * density, fillPaint)
    if (pressed) {
      fillPaint.color = Color.argb(56, 255, 90, 20)
      canvas.drawCircle(sunX, sunY, 10f * density, fillPaint)
    }

    // Sighting ticks while scanning.
    if (scanning) {
      strokePaint.strokeWidth = 2f * density
      strokePaint.color = Color.rgb(255, 90, 20)
      setLineDashEffect(strokePaint, floatArrayOf(4f * density, 6f * density))
      canvas.save()
      canvas.rotate(rotation, cx, cy)
      val scanRadius = radius + 5.4f * density
      arcRect.set(cx - scanRadius, cy - scanRadius, cx + scanRadius, cy + scanRadius)
      canvas.drawArc(arcRect, 0f, 360f, false, strokePaint)
      canvas.restore()
      clearLineDashEffect(strokePaint)
    }
    canvas.restore()
  }

  private fun setLineDashEffect(paint: Paint, intervals: FloatArray) {
    paint.pathEffect = DashPathEffect(intervals, 0f)
  }

  private fun clearLineDashEffect(paint: Paint) {
    paint.pathEffect = null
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
