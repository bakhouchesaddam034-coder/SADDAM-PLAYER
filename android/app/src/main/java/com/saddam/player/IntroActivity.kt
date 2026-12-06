package com.saddam.player

import android.content.Intent
import android.media.MediaPlayer
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.saddam.player.ui.Gold
import com.saddam.player.ui.SaddamTheme
import kotlinx.coroutines.delay
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.sin

class IntroActivity : ComponentActivity() {

    private var mp: MediaPlayer? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        playIntroSound()
        setContent {
            SaddamTheme {
                IntroView { finishToMain() }
            }
        }
    }

    @Composable
    private fun IntroView(onDone: () -> Unit) {
        var stage by remember { mutableStateOf(0) }
        LaunchedEffect(Unit) {
            delay(150); stage = 1
            delay(750); stage = 2
            delay(700); stage = 3
            delay(1500); onDone()
        }
        val scale by animateFloatAsState(if (stage >= 1) 1f else 0.55f, tween(700), label = "s")
        val alpha by animateFloatAsState(if (stage >= 1) 1f else 0f, tween(700), label = "a")
        Box(
            Modifier.fillMaxSize().background(Color.Black).clickable { onDone() },
            contentAlignment = Alignment.Center
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Box(
                    Modifier.size(150.dp).scale(scale).alpha(alpha)
                        .background(Gold, CircleShape),
                    contentAlignment = Alignment.Center
                ) {
                    Box(Modifier.size(122.dp).background(Color(0xFF0A1120), CircleShape), contentAlignment = Alignment.Center) {
                        Text("▶", color = Gold, fontSize = 54.sp)
                    }
                }
                Spacer(Modifier.height(22.dp))
                Row {
                    "SADDAM PLAYER".forEachIndexed { i, c ->
                        val ca by animateFloatAsState(if (stage >= 3) 1f else 0f, tween(400 + i * 40), label = "c$i")
                        Text(c.toString(), color = Gold, fontSize = 30.sp, fontWeight = FontWeight.Black, modifier = Modifier.alpha(ca))
                    }
                }
                Spacer(Modifier.height(8.dp))
                val ta by animateFloatAsState(if (stage >= 3) 1f else 0f, tween(600), label = "t")
                Text("IPTV • VOD • SERIES • EPG", color = Color.White.copy(alpha = 0.4f), fontSize = 11.sp, modifier = Modifier.alpha(ta))
            }
        }
    }

    private fun finishToMain() {
        startActivity(Intent(this, MainActivity::class.java))
        finish()
    }

    // ---- synthesized intro sound: whoosh + sub thump + shimmer chord ----
    private fun playIntroSound() {
        try {
            val file = File(cacheDir, "intro.wav")
            if (!file.exists()) file.writeBytes(synthWav())
            mp = MediaPlayer().apply {
                setDataSource(file.absolutePath)
                setOnCompletionListener { release() }
                prepare()
                start()
            }
        } catch (_: Exception) {
        }
    }

    private fun synthWav(): ByteArray {
        val sr = 44100
        val secs = 3.2f
        val n = (sr * secs).toInt()
        val samples = FloatArray(n)
        var prev = 0f
        val rnd = java.util.Random(42)
        for (i in 0 until n) {
            val t = i.toFloat() / sr
            // whoosh: noise through one-pole lowpass with rising cutoff approximated by mix
            val noise = rnd.nextFloat() * 2f - 1f
            val cut = 0.02f + 0.5f * (t / 1.8f).coerceIn(0f, 1f)
            prev = prev + cut * (noise - prev)
            val whooshEnv = (t / 1.8f).coerceIn(0f, 1f) * (1f - (t / 2.4f).coerceIn(0f, 1f))
            var s = prev * whooshEnv * 0.5f
            // sub thump 70->38Hz
            if (t in 0.85f..2.0f) {
                val f = 70f - 32f * ((t - 0.85f) / 1.15f)
                val env = ((t - 0.85f) / 0.1f).coerceIn(0f, 1f) * (1f - ((t - 0.95f) / 1.05f)).coerceIn(0f, 1f)
                s += (sin(2.0 * Math.PI * f * (t - 0.85f)) * env * 0.8f).toFloat()
            }
            // shimmer chord
            val freqs = floatArrayOf(523.25f, 659.25f, 783.99f)
            freqs.forEachIndexed { k, f ->
                val t0 = 1.15f + k * 0.09f
                if (t > t0) {
                    val env = ((t - t0) / 0.12f).coerceIn(0f, 1f) * (1f - ((t - t0) / 1.4f)).coerceIn(0f, 1f)
                    s += (sin(2.0 * Math.PI * f * (t - t0)) * env * 0.12f).toFloat()
                }
            }
            samples[i] = s.coerceIn(-1f, 1f)
        }
        val pcm = ByteBuffer.allocate(n * 2).order(ByteOrder.LITTLE_ENDIAN)
        samples.forEach { pcm.putShort((it * 32767f).toInt().toShort()) }
        val data = pcm.array()
        val header = ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN)
        header.put("RIFF".toByteArray()); header.putInt(36 + data.size); header.put("WAVE".toByteArray())
        header.put("fmt ".toByteArray()); header.putInt(16); header.putShort(1.toShort()); header.putShort(1.toShort())
        header.putInt(sr); header.putInt(sr * 2); header.putShort(2.toShort()); header.putShort(16.toShort())
        header.put("data".toByteArray()); header.putInt(data.size)
        return header.array() + data
    }

    override fun onDestroy() {
        mp?.release()
        mp = null
        super.onDestroy()
    }
}
