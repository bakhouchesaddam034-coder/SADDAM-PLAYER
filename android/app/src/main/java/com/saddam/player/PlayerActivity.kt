package com.saddam.player

import android.os.Bundle
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.Toast
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.TrackSelectionOverride
import androidx.media3.common.Tracks
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.trackselection.DefaultTrackSelector
import androidx.media3.ui.PlayerView
import com.saddam.player.data.Store

class PlayerActivity : androidx.activity.ComponentActivity() {

    private var player: ExoPlayer? = null
    private var trackSelector: DefaultTrackSelector? = null
    private var url: String = ""
    private var title: String = ""
    private var histType: String = "movie"
    private var histId: String = ""
    private var resume: Long = 0
    private var retrying = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        url = intent.getStringExtra("url") ?: ""
        title = intent.getStringExtra("title") ?: ""
        histType = intent.getStringExtra("histType") ?: "movie"
        histId = intent.getStringExtra("histId") ?: ""
        resume = intent.getLongExtra("resume", 0L)

        val root = FrameLayout(this)
        val view = PlayerView(this)
        view.useController = true
        view.controllerShowTimeoutMs = 3500
        root.addView(view, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))

        // overlay track buttons (quality / audio / subtitles) — remote & touch friendly
        val bar = LinearLayout(this)
        bar.orientation = LinearLayout.HORIZONTAL
        val lp = FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT)
        lp.gravity = android.view.Gravity.TOP or android.view.Gravity.END
        lp.setMargins(16, 16, 16, 16)
        bar.layoutParams = lp
        listOf("Q" to { cycleVideo() }, "AUD" to { cycleAudio() }, "CC" to { toggleSubs() }).forEach { (label, fn) ->
            val b = Button(this)
            b.text = label
            b.isFocusable = true
            b.setOnClickListener { fn() }
            bar.addView(b)
        }
        root.addView(bar)
        setContentView(root)

        trackSelector = DefaultTrackSelector(this).apply {
            val maxH = Store.maxHeight(this@PlayerActivity)
            if (maxH > 0) parameters = buildUponParameters().setMaxVideoSize(Int.MAX_VALUE, maxH).build()
        }
        val p = ExoPlayer.Builder(this).setTrackSelector(trackSelector!!).build()
        player = p
        view.player = p
        p.setMediaItem(MediaItem.fromUri(url))
        p.playWhenReady = true
        if (resume > 1500) p.seekTo(resume)
        p.addListener(object : Player.Listener {
            override fun onPlayerError(error: PlaybackException) {
                if (Store.autoRetry(this@PlayerActivity) && !retrying) {
                    retrying = true
                    Toast.makeText(this@PlayerActivity, R.string.error_net, Toast.LENGTH_SHORT).show()
                    p.prepare()
                    p.play()
                } else {
                    Toast.makeText(this@PlayerActivity, R.string.error_net, Toast.LENGTH_LONG).show()
                }
            }

            override fun onIsPlayingChanged(isPlaying: Boolean) {
                if (isPlaying) retrying = false
            }
        })
        p.prepare()
    }

    private fun groupsOf(type: Int): List<Tracks.Group> =
        player?.currentTracks?.groups?.filter { it.type == type && it.length > 0 } ?: emptyList()

    private fun cycleVideo() {
        val p = player ?: return
        val groups = groupsOf(C.TRACK_TYPE_VIDEO)
        if (groups.isEmpty()) return
        val g = groups[0]
        val heights = (0 until g.length).map { g.getTrackFormat(it).height }
        val cur = p.trackSelectionParameters.overrides[C.TRACK_TYPE_VIDEO]?.let { o ->
            o.trackIndices.firstOrNull()?.let { heights.getOrNull(it) }
        } ?: 0
        val nextIdx = ((heights.indexOf(cur) + 1) % heights.size)
        p.trackSelectionParameters = p.trackSelectionParameters.buildUpon()
            .setOverrideForType(TrackSelectionOverride(g.mediaTrackGroup, listOf(nextIdx))).build()
        Toast.makeText(this, "${heights[nextIdx]}p", Toast.LENGTH_SHORT).show()
    }

    private fun cycleAudio() {
        val p = player ?: return
        val groups = groupsOf(C.TRACK_TYPE_AUDIO)
        if (groups.isEmpty()) return
        val g = groups[0]
        val names = (0 until g.length).map { g.getTrackFormat(it).language ?: "track$it" }
        val cur = p.trackSelectionParameters.overrides[C.TRACK_TYPE_AUDIO]?.trackIndices?.firstOrNull() ?: 0
        val next = (cur + 1) % names.size
        p.trackSelectionParameters = p.trackSelectionParameters.buildUpon()
            .setOverrideForType(TrackSelectionOverride(g.mediaTrackGroup, listOf(next))).build()
        Toast.makeText(this, names[next], Toast.LENGTH_SHORT).show()
    }

    private fun toggleSubs() {
        val p = player ?: return
        val disabled = p.trackSelectionParameters.disabledTrackTypes.contains(C.TRACK_TYPE_TEXT)
        p.trackSelectionParameters = p.trackSelectionParameters.buildUpon()
            .setTrackTypeDisabled(C.TRACK_TYPE_TEXT, !disabled).build()
        Toast.makeText(this, if (disabled) "CC ON" else "CC OFF", Toast.LENGTH_SHORT).show()
    }

    override fun onStop() {
        val p = player
        if (p != null && histId.isNotEmpty()) {
            Store.putHistory(
                this,
                com.saddam.player.data.HistEntry(histType, histId, title, p.currentPosition, p.duration.coerceAtLeast(0), System.currentTimeMillis(), url)
            )
        }
        super.onStop()
    }

    override fun onDestroy() {
        player?.release()
        player = null
        super.onDestroy()
    }

}
