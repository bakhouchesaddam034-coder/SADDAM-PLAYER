package com.saddam.player.ui

import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.MediaItem
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.PlayerView
import coil.compose.AsyncImage
import com.saddam.player.R
import com.saddam.player.data.Channel
import com.saddam.player.data.Store
import com.saddam.player.data.Sub
import com.saddam.player.data.Xtream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private fun favKey(ch: Channel, list: String) = "channel:${ch.id}:$list"
private fun isFavAny(ctx: Context, ch: Channel) = listOf("main", "fav1", "fav2").any { Store.isFav(ctx, favKey(ch, it)) }

@Composable
fun LiveScreen(ctx: Context) {
    val sub = remember { Store.activeSub(ctx) }
    var cats by remember { mutableStateOf(emptyList<com.saddam.player.data.Category>()) }
    var chans by remember { mutableStateOf(emptyList<Channel>()) }
    var selCat by remember { mutableStateOf("all") }
    var q by remember { mutableStateOf("") }
    var sel by remember { mutableStateOf<Channel?>(null) }
    var epg by remember { mutableStateOf(emptyList<Xtream.EpgItem>()) }
    var tick by remember { mutableStateOf(0) }

    LaunchedEffect(sub) {
        if (sub != null) {
            cats = Store.categories(ctx, sub.id, "live")
            chans = Store.channels(ctx, sub.id, "live")
        }
    }
    LaunchedEffect(sel, sub) {
        val selNow = sel
        val subNow = sub
        epg = if (subNow != null && selNow != null && selNow.directUrl.isBlank()) Xtream.shortEpg(subNow, selNow.id) else emptyList()
    }
    if (sub == null) {
        Empty(stringResource(R.string.no_subs))
        return
    }

    val filtered = chans.filter { ch ->
        val catOk = when {
            selCat == "all" -> true
            selCat == "hist" -> Store.history(ctx).any { it.type == "channel" && it.id == ch.id }
            selCat.startsWith("fav:") -> Store.isFav(ctx, favKey(ch, selCat.removePrefix("fav:")))
            else -> ch.catId == selCat
        }
        catOk && ch.name.contains(q, true)
    }
    val nowSec = System.currentTimeMillis() / 1000
    val nowProg = epg.firstOrNull { it.start <= nowSec && it.end > nowSec }
    val nextProg = epg.firstOrNull { it.end > nowSec && it != nowProg }

    Row(Modifier.fillMaxSize()) {
        // ---- column 1: categories / lists ----
        LazyColumn(Modifier.width(220.dp).fillMaxHeight().background(Color(0xFF0C1524))) {
            item {
                Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(stringResource(R.string.categories), color = Gold, fontWeight = FontWeight.Black, fontSize = 13.sp)
                    Spacer(Modifier.weight(1f))
                    Text("${chans.size}", color = Color.White.copy(alpha = 0.5f), fontSize = 12.sp)
                }
            }
            item {
                ListItem(stringResource(R.string.all), selCat == "all") { selCat = "all" }
            }
            item { SectionLabel("♥ " + stringResource(R.string.favorites)) }
            item { ListItem(stringResource(R.string.favorites), selCat == "fav:main") { selCat = "fav:main" } }
            item { ListItem(stringResource(R.string.fav1), selCat == "fav:fav1") { selCat = "fav:fav1" } }
            item { ListItem(stringResource(R.string.fav2), selCat == "fav:fav2") { selCat = "fav:fav2" } }
            item { ListItem(stringResource(R.string.hist_channels), selCat == "hist") { selCat = "hist" } }
            item { SectionLabel(stringResource(R.string.categories)) }
            items(cats) { c -> ListItem(c.name, selCat == c.id) { selCat = c.id } }
        }
        VerticalDivider()
        // ---- column 2: channels ----
        Column(Modifier.weight(1f)) {
            Row(Modifier.padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(stringResource(R.string.nav_live), color = Gold, fontWeight = FontWeight.Black, fontSize = 14.sp)
                Spacer(Modifier.weight(1f))
                Text("${filtered.size}", color = Color.White.copy(alpha = 0.5f), fontSize = 12.sp)
            }
            OutlinedTextField(
                value = q, onValueChange = { q = it },
                placeholder = { Text(stringResource(R.string.search_hint)) },
                modifier = Modifier.fillMaxWidth().padding(horizontal = 10.dp),
                singleLine = true
            )
            LazyColumn(Modifier.weight(1f)) {
                items(filtered) { ch ->
                    val active = sel?.id == ch.id
                    Surface(
                        color = if (active) Color.White.copy(alpha = 0.12f) else Color.Transparent,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            Modifier.padding(horizontal = 10.dp, vertical = 8.dp).then(
                                if (active) Modifier.background(Color.Transparent) else Modifier
                            ),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                Modifier.size(40.dp).background(Color.White.copy(alpha = 0.07f), RoundedCornerShape(8.dp)),
                                contentAlignment = Alignment.Center
                            ) {
                                AsyncImage(model = ch.icon, contentDescription = null, modifier = Modifier.fillMaxSize().padding(4.dp))
                            }
                            Spacer(Modifier.width(10.dp))
                            Column(Modifier.weight(1f)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    QBadge(ch.quality)
                                    if (active) {
                                        Spacer(Modifier.width(6.dp))
                                        Box(Modifier.background(Color(0xFFE91E63), RoundedCornerShape(4.dp)).padding(horizontal = 5.dp, vertical = 1.dp)) {
                                            Text("EN COURS", color = Color.White, fontSize = 9.sp, fontWeight = FontWeight.Black)
                                        }
                                    }
                                }
                                Text(ch.name, maxLines = 1, fontSize = 13.sp, fontWeight = if (active) FontWeight.Black else FontWeight.SemiBold, color = if (active) Gold else Color.White)
                            }
                            TextButton(onClick = { sel = ch }) { Text("▶", color = Gold) }
                        }
                    }
                }
            }
        }
        VerticalDivider()
        // ---- column 3: preview + EPG ----
        Column(Modifier.weight(1.1f).fillMaxHeight().padding(10.dp)) {
            val s = sel
            if (s == null) {
                Box(Modifier.fillMaxWidth().weight(1f), contentAlignment = Alignment.Center) {
                    Text(stringResource(R.string.nav_live), color = Color.White.copy(alpha = 0.4f))
                }
            } else {
                PreviewPlayer(ctx, sub, s)
                Spacer(Modifier.height(8.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    val fav = isFavAny(ctx, s); tick.hashCode()
                    Button(onClick = {
                        Store.setFav(ctx, favKey(s, "main"), !fav)
                        tick++
                    }, colors = ButtonDefaults.buttonColors(containerColor = Color.White.copy(alpha = 0.08f), contentColor = Color.White)) {
                        Text(if (fav) "♥ " else "♡ ")
                        Text(s.name, maxLines = 1, fontSize = 12.sp)
                    }
                    Spacer(Modifier.width(6.dp))
                    listOf("fav1", "fav2").forEach { l ->
                        OutlinedButton(onClick = { Store.setFav(ctx, favKey(s, l), !Store.isFav(ctx, favKey(s, l))); tick++ }) {
                            Text(l, fontSize = 10.sp)
                        }
                        Spacer(Modifier.width(4.dp))
                    }
                    Spacer(Modifier.weight(1f))
                    Button(onClick = { playChannel(ctx, sub, s) }) { Text(stringResource(R.string.play)) }
                }
                Spacer(Modifier.height(10.dp))
                Surface(color = Color.White.copy(alpha = 0.05f), shape = RoundedCornerShape(12.dp), modifier = Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(12.dp)) {
                        if (nowProg != null) {
                            Text(stringResource(R.string.epg_now), color = Gold, fontSize = 11.sp, fontWeight = FontWeight.Black)
                            Text(nowProg.title, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                            Text("${fmtT(nowProg.start)} — ${fmtT(nowProg.end)}", color = Color.White.copy(alpha = 0.5f), fontSize = 11.sp)
                            Spacer(Modifier.height(6.dp))
                            LinearProgressIndicator(
                                progress = { ((nowSec - nowProg.start).toFloat() / (nowProg.end - nowProg.start).coerceAtLeast(1).toFloat()).coerceIn(0f, 1f) },
                                modifier = Modifier.fillMaxWidth().height(4.dp),
                                color = Gold
                            )
                        } else {
                            Text(stringResource(R.string.epg_now) + ": —", color = Color.White.copy(alpha = 0.5f), fontSize = 12.sp)
                        }
                    }
                }
                Spacer(Modifier.height(8.dp))
                if (nextProg != null) {
                    Surface(color = Color.White.copy(alpha = 0.05f), shape = RoundedCornerShape(12.dp), modifier = Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(12.dp)) {
                            Text(stringResource(R.string.epg_next), color = Cyan, fontSize = 11.sp, fontWeight = FontWeight.Black)
                            Text(nextProg.title, color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                            Text("${fmtT(nextProg.start)} — ${fmtT(nextProg.end)}", color = Color.White.copy(alpha = 0.5f), fontSize = 11.sp)
                        }
                    }
                }
                Spacer(Modifier.height(8.dp))
                LazyColumn(Modifier.weight(1f)) {
                    items(epg) { p ->
                        Surface(color = Color.White.copy(alpha = 0.04f), shape = RoundedCornerShape(10.dp), modifier = Modifier.fillMaxWidth().padding(vertical = 3.dp)) {
                            Row(Modifier.padding(10.dp)) {
                                Text(fmtT(p.start), color = Gold, fontSize = 11.sp, fontWeight = FontWeight.Black, modifier = Modifier.width(46.dp))
                                Text(p.title, color = Color.White.copy(alpha = 0.85f), fontSize = 12.sp, maxLines = 2, modifier = Modifier.weight(1f))
                            }
                        }
                    }
                }
            }
        }
    }
}

private fun fmtT(epoch: Long): String =
    SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date(epoch * 1000))

@Composable
private fun SectionLabel(t: String) {
    Text(t, color = Gold, fontSize = 11.sp, fontWeight = FontWeight.Black, modifier = Modifier.padding(start = 12.dp, top = 10.dp, bottom = 4.dp))
}

@Composable
private fun ListItem(label: String, selected: Boolean, onClick: () -> Unit) {
    Surface(color = if (selected) Gold.copy(alpha = 0.16f) else Color.Transparent, modifier = Modifier.fillMaxWidth()) {
        TextButton(onClick = onClick, modifier = Modifier.fillMaxWidth()) {
            Text(label, maxLines = 1, color = if (selected) Gold else Color.White.copy(alpha = 0.8f), fontSize = 13.sp, modifier = Modifier.fillMaxWidth())
        }
    }
}

@Composable
private fun PreviewPlayer(ctx: Context, sub: Sub, ch: Channel) {
    val url = ch.directUrl.ifBlank { Xtream.liveUrl(sub, ch.id) }
    val exo = remember { ExoPlayer.Builder(ctx).build() }
    DisposableEffect(exo) { onDispose { exo.release() } }
    LaunchedEffect(url) {
        exo.setMediaItem(MediaItem.fromUri(url))
        exo.playWhenReady = true
        exo.prepare()
    }
    AndroidView(
        factory = { c ->
            PlayerView(c).apply {
                useController = false
                player = exo
            }
        },
        modifier = Modifier.fillMaxWidth().height(240.dp).background(Color.Black, RoundedCornerShape(12.dp))
    )
}

fun playChannel(ctx: Context, sub: Sub, ch: Channel) {
    val url = ch.directUrl.ifBlank { Xtream.liveUrl(sub, ch.id) }
    ctx.startActivity(
        android.content.Intent(ctx, com.saddam.player.PlayerActivity::class.java)
            .putExtra("url", url).putExtra("title", ch.name)
            .putExtra("histType", "channel").putExtra("histId", ch.id)
    )
    Store.putHistory(ctx, com.saddam.player.data.HistEntry("channel", ch.id, ch.name, 0, 0, System.currentTimeMillis(), url))
}
