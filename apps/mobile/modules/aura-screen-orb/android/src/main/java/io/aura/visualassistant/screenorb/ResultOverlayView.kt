package io.aura.visualassistant.screenorb

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.os.Handler
import android.os.Looper
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.VelocityTracker
import android.view.View
import android.view.ViewConfiguration
import android.view.animation.AccelerateInterpolator
import android.view.animation.DecelerateInterpolator
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView

data class OrbOverlayUpdate(
  val state: String = "loading",
  val text: String = "",
  val detail: String = "",
  val sessionId: String? = null
)

/**
 * Bottom-docked answer sheet shown over the current app. It is deliberately a
 * single open surface with no nested cards: loading, streamed result, error,
 * Copy and Open in LocalPilot. Drag down anywhere off the action labels (or use
 * the chevron) to dismiss.
 */
internal class ResultOverlayView(
  context: Context,
  bottomInset: Int,
  private val onDismiss: () -> Unit,
  private val onOpen: (String) -> Unit
) : FrameLayout(context) {
  private val density = resources.displayMetrics.density
  private val touchSlop = ViewConfiguration.get(context).scaledTouchSlop.toFloat()
  private val handler = Handler(Looper.getMainLooper())

  // LocalPilot Vision dark instrument: charcoal sheet, light ink, signal orange for actions and blue for local trust.
  private val paper = Color.rgb(20, 21, 25)
  private val ink = Color.rgb(245, 245, 240)
  private val muted = Color.rgb(164, 167, 175)
  private val faint = Color.rgb(138, 142, 151)
  private val orange = Color.rgb(255, 90, 20)
  private val cobalt = Color.rgb(140, 155, 255)
  private val rule = Color.rgb(36, 38, 44)
  private val ruleStrong = Color.rgb(43, 46, 53)
  private val orangeWash = Color.rgb(42, 24, 16)
  private val danger = Color.rgb(255, 138, 92)
  private val onOrange = Color.rgb(10, 11, 13)

  private val statusRow: LinearLayout
  private val spinner: ProgressBar
  private val statusTitle: TextView
  private val statusDetail: TextView
  private val answerText: TextView
  private val actionsRow: LinearLayout
  private val copyAction: TextView
  private val openAction: TextView
  private val privacyLabel: TextView

  private var currentState = "loading"
  private var currentText = ""
  private var currentSessionId: String? = null
  private var dismissing = false
  private var dragging = false
  private var downRawY = 0f
  private var startTranslation = 0f
  private var velocityTracker: VelocityTracker? = null

  private val copyReset = Runnable { copyAction.text = "Copy" }

  init {
    isClickable = true

    val content = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      background = GradientDrawable().apply {
        setColor(paper)
        setStroke(dp(1), ruleStrong)
        val top = dp(22).toFloat()
        cornerRadii = floatArrayOf(top, top, top, top, 0f, 0f, 0f, 0f)
      }
      setPadding(0, 0, 0, bottomInset + dp(10))
    }
    addView(content, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))

    val topEdge = View(context).apply {
      setBackgroundColor(orange)
    }
    content.addView(topEdge, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(3)))

    val handle = View(context).apply {
      background = GradientDrawable().apply {
        setColor(ruleStrong)
        cornerRadius = dp(2).toFloat()
      }
    }
    content.addView(
      handle,
      LinearLayout.LayoutParams(dp(36), dp(4)).apply {
        gravity = Gravity.CENTER_HORIZONTAL
        topMargin = dp(10)
      }
    )

    val header = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      setPadding(dp(20), dp(2), dp(16), 0)
    }
    val mark = ImageView(context).apply {
      setImageResource(R.drawable.ic_screen_orb)
      setColorFilter(ink)
    }
    header.addView(mark, LinearLayout.LayoutParams(dp(22), dp(22)))
    val headerLabel = makeText(16f, ink, medium = true).apply {
      text = "Screen result"
    }
    header.addView(
      headerLabel,
      LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
        marginStart = dp(8)
      }
    )
    val closeButton = ImageView(context).apply {
      setImageResource(R.drawable.ic_orb_close)
      setColorFilter(ink)
      contentDescription = "Close result"
      isClickable = true
      isFocusable = true
      setPadding(dp(11), dp(11), dp(11), dp(11))
      background = rippleBackground()
      setOnClickListener { onDismiss() }
    }
    header.addView(closeButton, LinearLayout.LayoutParams(dp(44), dp(44)))
    content.addView(header, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(48)))

    statusRow = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      setPadding(dp(24), dp(6), dp(24), 0)
    }
    spinner = ProgressBar(context, null, android.R.attr.progressBarStyleSmall).apply {
      indeterminateTintList = ColorStateList.valueOf(orange)
      isFocusable = false
    }
    statusRow.addView(spinner, LinearLayout.LayoutParams(dp(20), dp(20)).apply { marginEnd = dp(10) })
    statusTitle = makeText(20f, ink, medium = true).apply {
      text = "Reading this screen"
    }
    statusRow.addView(statusTitle, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
    content.addView(statusRow, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))

    statusDetail = makeText(15f, muted).apply {
      setLineSpacing(0f, 1.22f)
      setPadding(dp(24), dp(6), dp(24), 0)
      text = "Getting ready…"
    }
    content.addView(statusDetail, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))

    answerText = makeText(19f, ink).apply {
      setLineSpacing(0f, 1.3f)
      setPadding(dp(24), dp(8), dp(24), dp(4))
      visibility = View.GONE
    }
    content.addView(answerText, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))

    actionsRow = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      setPadding(dp(16), dp(8), dp(24), dp(6))
      visibility = View.GONE
    }
    copyAction = makeAction("Copy").apply {
      contentDescription = "Copy result"
      setTextColor(cobalt)
      setOnClickListener { copyCurrent() }
    }
    actionsRow.addView(copyAction, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, dp(44)))
    openAction = makeAction("Open in LocalPilot").apply {
      visibility = View.GONE
      setTextColor(onOrange)
      background = GradientDrawable().apply {
        setColor(orange)
        cornerRadius = dp(9).toFloat()
      }
      setOnClickListener {
        val sessionId = currentSessionId
        if (!sessionId.isNullOrEmpty()) onOpen(sessionId)
      }
    }
    actionsRow.addView(
      openAction,
      LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, dp(44)).apply { marginStart = dp(8) }
    )
    actionsRow.addView(View(context), LinearLayout.LayoutParams(0, dp(1), 1f))
    privacyLabel = makeText(12f, cobalt).apply { text = "Kept on this phone" }
    actionsRow.addView(privacyLabel)
    content.addView(actionsRow, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))

    render(OrbOverlayUpdate())
  }

  fun render(update: OrbOverlayUpdate) {
    if (dismissing) return
    val previousState = currentState
    currentState = update.state
    if (!update.sessionId.isNullOrEmpty()) currentSessionId = update.sessionId
    when (update.state) {
      "loading" -> {
        statusRow.visibility = View.VISIBLE
        spinner.visibility = View.VISIBLE
        statusTitle.text = "Reading this screen"
        statusTitle.setTextColor(ink)
        statusDetail.visibility = View.VISIBLE
        statusDetail.text = update.detail.ifEmpty { "Getting ready…" }
        answerText.visibility = View.GONE
        actionsRow.visibility = View.GONE
      }
      "streaming" -> {
        statusRow.visibility = View.GONE
        statusDetail.visibility = View.GONE
        val next = update.text.trim()
        if (next.isNotEmpty()) {
          currentText = next
          answerText.text = next
          answerText.visibility = View.VISIBLE
        }
        actionsRow.visibility = View.GONE
      }
      "complete" -> {
        currentText = update.text.trim()
        statusRow.visibility = View.GONE
        statusDetail.visibility = View.GONE
        answerText.text = currentText
        answerText.visibility = if (currentText.isEmpty()) View.GONE else View.VISIBLE
        actionsRow.visibility = View.VISIBLE
        copyAction.visibility = if (currentText.isEmpty()) View.GONE else View.VISIBLE
        openAction.visibility = if (currentSessionId.isNullOrEmpty()) View.GONE else View.VISIBLE
        privacyLabel.visibility = View.VISIBLE
        if (previousState != "complete") answerText.announceForAccessibility("Result ready")
      }
      "error" -> {
        statusRow.visibility = View.VISIBLE
        spinner.visibility = View.GONE
        statusTitle.text = "Could not finish"
        statusTitle.setTextColor(danger)
        statusDetail.visibility = View.VISIBLE
        statusDetail.text = update.text.ifEmpty { update.detail.ifEmpty { "Something went wrong. Tap the orb and try again." } }
        answerText.visibility = View.GONE
        actionsRow.visibility = View.GONE
      }
      else -> Unit
    }
    requestLayout()
  }

  fun animateIn() {
    if (height <= 0) {
      post { animateIn() }
      return
    }
    translationY = height.toFloat().coerceAtLeast(dp(240).toFloat())
    alpha = 0f
    animate().cancel()
    animate()
      .translationY(0f)
      .alpha(1f)
      .setDuration(280L)
      .setInterpolator(DecelerateInterpolator())
      .start()
  }

  override fun onDetachedFromWindow() {
    handler.removeCallbacks(copyReset)
    velocityTracker?.recycle()
    velocityTracker = null
    super.onDetachedFromWindow()
  }

  override fun onTouchEvent(event: MotionEvent): Boolean {
    if (dismissing) return true
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        animate().cancel()
        dragging = false
        downRawY = event.rawY
        startTranslation = translationY
        velocityTracker?.recycle()
        velocityTracker = VelocityTracker.obtain().also { it.addMovement(event) }
        return true
      }
      MotionEvent.ACTION_MOVE -> {
        velocityTracker?.addMovement(event)
        val dy = event.rawY - downRawY
        if (!dragging && dy > touchSlop) dragging = true
        if (dragging) {
          translationY = (startTranslation + dy).coerceAtLeast(0f)
        }
        return true
      }
      MotionEvent.ACTION_UP -> {
        velocityTracker?.addMovement(event)
        if (dragging) {
          val dy = event.rawY - downRawY
          velocityTracker?.computeCurrentVelocity(1000)
          val velocityY = velocityTracker?.yVelocity ?: 0f
          if (dy > dp(84) || velocityY > dp(650)) {
            dismissWithAnimation()
          } else {
            snapBack()
          }
        }
        dragging = false
        return true
      }
      MotionEvent.ACTION_CANCEL -> {
        if (dragging) snapBack()
        dragging = false
        return true
      }
    }
    return super.onTouchEvent(event)
  }

  private fun dismissWithAnimation() {
    if (dismissing) return
    dismissing = true
    val target = height.toFloat().coerceAtLeast(dp(240).toFloat())
    animate().cancel()
    animate()
      .translationY(target)
      .alpha(0f)
      .setDuration(180L)
      .setInterpolator(AccelerateInterpolator())
      .withEndAction { onDismiss() }
      .start()
  }

  private fun snapBack() {
    animate().cancel()
    animate()
      .translationY(0f)
      .alpha(1f)
      .setDuration(180L)
      .setInterpolator(DecelerateInterpolator())
      .start()
  }

  private fun copyCurrent() {
    if (currentText.isEmpty()) return
    val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager ?: return
    clipboard.setPrimaryClip(ClipData.newPlainText("LocalPilot Vision", currentText))
    copyAction.text = "Copied"
    handler.removeCallbacks(copyReset)
    handler.postDelayed(copyReset, 1500L)
  }

  private fun makeText(sizeSp: Float, color: Int, medium: Boolean = false): TextView {
    return TextView(context).apply {
      setTextSize(TypedValue.COMPLEX_UNIT_SP, sizeSp)
      setTextColor(color)
      includeFontPadding = false
      typeface = Typeface.create(if (medium) "sans-serif-medium" else "sans-serif", Typeface.NORMAL)
    }
  }

  private fun makeAction(label: String): TextView {
    return makeText(14f, ink, medium = true).apply {
      text = label
      gravity = Gravity.CENTER
      isClickable = true
      isFocusable = true
      setPadding(dp(10), 0, dp(10), 0)
      background = rippleBackground()
    }
  }

  private fun rippleBackground(): RippleDrawable =
    RippleDrawable(ColorStateList.valueOf(Color.argb(28, 245, 245, 240)), null, null)

  private fun dp(value: Int): Int = (value * density).toInt()
}
