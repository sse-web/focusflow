package expo.modules.focusguard

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.os.SystemClock
import android.view.KeyEvent

/** Pauses whatever is playing while a block screen is up. A paused video does not go into a floating window. */
object MediaHush {
    private var request: AudioFocusRequest? = null
    private val listener = AudioManager.OnAudioFocusChangeListener { }
    private var lastAt = 0L

    /** Safe to call on every check: it acts when the block first appears, and again if something starts playing. */
    @Suppress("DEPRECATION")
    fun hold(c: Context, first: Boolean) {
        val am = c.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        val now = SystemClock.elapsedRealtime()
        if (!first && (!am.isMusicActive || now - lastAt < 1000L)) return
        lastAt = now
        release(c)
        if (Build.VERSION.SDK_INT >= 26) {
            val r = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).build())
                .setOnAudioFocusChangeListener(listener).build()
            request = r
            am.requestAudioFocus(r)
        } else am.requestAudioFocus(listener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN)
        am.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_MEDIA_PAUSE))
        am.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, KeyEvent.KEYCODE_MEDIA_PAUSE))
    }

    /** Pauses current playback without covering anything. Permanent focus loss means players don't resume by themselves. */
    fun pauseOnce(c: Context, handler: android.os.Handler) {
        if (!(c.getSystemService(Context.AUDIO_SERVICE) as AudioManager).isMusicActive) return
        hold(c, true)
        handler.postDelayed({ release(c) }, 1500)
    }

    @Suppress("DEPRECATION")
    fun release(c: Context) {
        val am = c.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        if (Build.VERSION.SDK_INT >= 26) request?.let { am.abandonAudioFocusRequest(it) } else am.abandonAudioFocus(listener)
        request = null
    }
}
