package com.saddam.player

import android.os.Bundle
import android.widget.Button
import android.widget.ImageButton
import android.widget.TextView
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.TrackSelectionOverride
import androidx.media3.common.Tracks
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.trackselection.DefaultTrackSelector
import androidx.media3.ui.PlayerView
import com.saddam.player.data.HistEntry
import com.saddam.player.data.Store

class PlayerActivity : ComponentActivity() {

    private var player: ExoPlayer? = null
    private var trackSelector: DefaultTrackSelector? = null
    private var url: String = ""
    private var title: String = ""
    private var histType: String = "movie"
    private var histId: String = ""
    private var resume: Long = 0
    private var retrying = false
    private var videoIdx = -1
    private var audioIdx = -1

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_player)
        url = intent.getStringExtra("url") ?: ""
        title = intent.getStringExtra("title") ?: ""
        histType = intent.getStringExtra("histType") ?: "movie"
        histId = intent.getStringExtra("histId") ?: ""
        resume = intent.getLongExtra("resume", 0L)

        val pv = findViewById<PlayerView>(R.id.player_view)
        findViewById<TextView>(R.id.title_txt).text = title
        findViewById<TextView>(R.id.pill_title).text = title
        findViewById<ImageButton>(R.id.back_btn).setOnClickListener { finish() }
        findViewById<Button>(R.id.btn_quality).setOnClickListener { cycleVideo() }
        findViewById<Button>(R.id.btn_audio).setOnClickListener { cycleAudio() }
        findViewById<Button>(R.id.btn_subs).setOnClickListener { toggleSubs() }

        // channel list overlay (live zapping inside the player)
        val names = intent.getStringArrayListExtra("names")
        val urls = intent.getStringArrayListExtra("urls")
        val ids = intent.getStringArrayListExtra("ids")
        val overlay = findViewById<android.widget.FrameLayout>(R.id.overlay_list)
        val listBtn = findViewById<ImageButton>(R.id.btn_list)
        if (names != null && urls != null && names.isNotEmpty()) {
            val lv = findViewById<android.widget.ListView>(R.id.list_view)
            lv.adapter = android.widget.ArrayAdapter(this, android.R.layout.simple_list_item_1, names)
            lv.setOnItemClickListener { _, _, pos, _ ->
                url = urls[pos]
                title = names[pos]
                if (ids != null && pos < ids.size) histId = ids[pos]
                findViewById<TextView>(R.id.title_txt).text = title
                findViewById<TextView>(R.id.pill_title).text = title
                player?.setMediaItem(MediaItem.fromUri(url))
                player?.prepare()
                player?.playWhenReady = true
                overlay.visibility = android.view.View.GONE
            }
            listBtn.setOnClickListener {
                overlay.visibility = if (overlay.visibility == android.view.View.VISIBLE) android.view.View.GONE else android.view.View.VISIBLE
            }
        } else {
            listBtn.visibility = android.view.View.GONE
        }

        trackSelector = DefaultTrackSelector(this).apply {
            val maxH = Store.maxHeight(this@PlayerActivity)
            if (maxH > 0) parameters = buildUponParameters().setMaxVideoSize(Int.MAX_VALUE, maxH).build()
        }
        val p = ExoPlayer.Builder(this).setTrackSelector(trackSelector!!).build()
        player = p
        pv.player = p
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
        val g = groups.firstOrNull() ?: return
        val count = g.length
        if (count <= 0) return
        videoIdx = (videoIdx + 1) % count
        val h = g.getTrackFormat(videoIdx).height
        p.trackSelectionParameters = p.trackSelectionParameters.buildUpon()
            .setOverrideForType(TrackSelectionOverride(g.mediaTrackGroup, listOf(videoIdx))).build()
        Toast.makeText(this, if (h > 0) "${h}p" else "Q${videoIdx + 1}", Toast.LENGTH_SHORT).show()
    }

    private fun cycleAudio() {
        val p = player ?: return
        val groups = groupsOf(C.TRACK_TYPE_AUDIO)
        val g = groups.firstOrNull() ?: return
        val count = g.length
        if (count <= 0) return
        audioIdx = (audioIdx + 1) % count
        val lang = g.getTrackFormat(audioIdx).language ?: "track${audioIdx + 1}"
        p.trackSelectionParameters = p.trackSelectionParameters.buildUpon()
            .setOverrideForType(TrackSelectionOverride(g.mediaTrackGroup, listOf(audioIdx))).build()
        Toast.makeText(this, lang, Toast.LENGTH_SHORT).show()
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
            Store.putHistory(this, HistEntry(histType, histId, title, p.currentPosition, p.duration.coerceAtLeast(0), System.currentTimeMillis(), url))
        }
        super.onStop()
    }

    override fun onDestroy() {
        player?.release()
        player = null
        super.onDestroy()
    }
}
