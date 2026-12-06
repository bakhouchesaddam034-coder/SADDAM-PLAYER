package com.saddam.player.ui

import android.content.Context
import android.content.Intent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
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
import com.saddam.player.PlayerActivity
import com.saddam.player.R
import com.saddam.player.data.Channel
import com.saddam.player.data.Store
import com.saddam.player.data.Sub
import com.saddam.player.data.Xtream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

fun playChannel(ctx: Context, sub: Sub, ch: Channel) = playChannelList(ctx, sub, listOf(ch), 0)

fun playChannelList(ctx: Context, sub: Sub, list: List<Channel>, idx: Int) {
    val ch = list.getOrNull(idx) ?: return
    val url = ch.directUrl.ifBlank { Xtream.liveUrl(sub, ch.id) }
    ctx.startActivity(
        Intent(ctx, PlayerActivity::class.java)
            .putExtra("url", url).putExtra("title", ch.name)
            .putExtra("histType", "channel").putExtra("histId", ch.id)
            .putStringArrayListExtra("names", ArrayList(list.map { it.name }))
            .putStringArrayListExtra("urls", ArrayList(list.map { c -> c.directUrl.ifBlank { Xtream.liveUrl(sub, c.id) } }))
            .putStringArrayListExtra("ids", ArrayList(list.map { it.id }))
            .putExtra("idx", idx)
    )
    Store.putHistory(ctx, com.saddam.player.data.HistEntry("channel", ch.id, ch.name, 0, 0, System.currentTimeMillis(), url))
}

private val tf = SimpleDateFormat("HH:mm", Locale.US)

@Composable
fun LiveScreen(ctx: Context) {
    val sub = remember { Store.activeSub(ctx) }
    var cats by remember { mutableStateOf(emptyList<com.saddam.player.data.Category>()) }
    var chans by remember { mutableStateOf(emptyList<Channel>()) }
    var selCat by remember { mutableStateOf("all") }
    var q by remember { mutableStateOf("") }
    var sel by remember { mutableStateOf<Channel?>(null) }
    var epg by remember { mutableStateOf(emptyList<Xtream.EpgItem>()) }
    var favTick by remember { mutableStateOf(0) }

    LaunchedEffect(sub) {
        if (sub != null) {
            cats = Store.categories(ctx, sub.id, "live")
            chans = Store.channels(ctx, sub.id, "live")
        }
    }
    LaunchedEffect(sel, sub) {
        val s = sel
        val sb = sub
        epg = if (sb != null && s != null && s.directUrl.isBlank() && sb.type == "xtream") Xtream.shortEpg(sb, s.id) else emptyList()
    }
    if (sub == null) {
        Text(stringResource(R.string.no_subs), color = Color2(), modifier = Modifier.padding(24.dp))
        return
    }
    val filtered = chans.filter { (selCat == "all" || it.catId == selCat) && it.name.contains(q, true) }
    val previewPlayer = remember { ExoPlayer.Builder(ctx).build() }
    DisposableEffect(previewPlayer) { onDispose { previewPlayer.release() } }
    LaunchedEffect(sel, sub) {
        val s = sel
        if (s != null) {
            previewPlayer.setMediaItem(MediaItem.fromUri(s.directUrl.ifBlank { Xtream.liveUrl(sub, s.id) }))
            previewPlayer.playWhenReady = true
            previewPlayer.prepare()
        } else previewPlayer.stop()
    }
    val favCount = Store.favs(ctx).count { it.startsWith("channel:") }
    val histCount = Store.history(ctx).count { it.type == "channel" }

    BoxWithConstraints {
        val wide = maxWidth >= 900.dp
        Row(Modifier.fillMaxSize()) {
            if (wide) {
                // ---- column 1 : search + lists + categories ----
                Column(Modifier.width(250.dp).fillMaxHeight()) {
                    Row(Modifier.padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
                        SearchPill(q, { q = it }, stringResource(R.string.search_hint), Modifier.weight(1f))
                        Spacer(Modifier.width(8.dp))
                        voiceMic(ctx) { q = it }
                    }
                    Row(Modifier.padding(horizontal = 14.dp, vertical = 4.dp)) {
                        Text("TOUTES", color = Color.White, fontWeight = FontWeight.Black, fontSize = 13.sp)
                        Spacer(Modifier.weight(1f))
                        Text("${chans.size}", color = Color.White.copy(0.8f), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    }
                    Row(Modifier.padding(horizontal = 14.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Favorite, null, tint = Gold, modifier = Modifier.size(14.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(stringResource(R.string.favorites).uppercase(), color = Gold, fontSize = 11.sp, fontWeight = FontWeight.Black)
                    }
                    Row(Modifier.padding(horizontal = 18.dp, vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Favorite, null, tint = Color.White, modifier = Modifier.size(13.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(stringResource(R.string.fav1), color = Color.White.copy(0.85f), fontSize = 12.sp, modifier = Modifier.weight(1f))
                        Text("$favCount", color = Color.White.copy(0.7f), fontSize = 11.sp)
                    }
                    Row(Modifier.padding(horizontal = 18.dp, vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.History, null, tint = Color.White, modifier = Modifier.size(13.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(stringResource(R.string.hist_channels), color = Color.White.copy(0.85f), fontSize = 12.sp, modifier = Modifier.weight(1f))
                        Text("$histCount", color = Color.White.copy(0.7f), fontSize = 11.sp)
                    }
                    Row(Modifier.padding(horizontal = 14.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text(stringResource(R.string.categories).uppercase(), color = Gold, fontSize = 11.sp, fontWeight = FontWeight.Black)
                    }
                    LazyColumn {
                        item {
                            Row(Modifier.padding(horizontal = 16.dp, vertical = 4.dp).fillMaxWidth().clip(RoundedCornerShape(8.dp)).background(if (selCat == "all") Gold.copy(0.18f) else Color.Transparent).clickable { selCat = "all" }.padding(horizontal = 8.dp, vertical = 6.dp)) {
                                Text(stringResource(R.string.all), color = if (selCat == "all") Gold else Color.White.copy(0.8f), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                        items(cats) { c ->
                            Row(Modifier.padding(horizontal = 16.dp, vertical = 2.dp).fillMaxWidth().clip(RoundedCornerShape(8.dp)).background(if (selCat == c.id) Gold.copy(0.18f) else Color.Transparent).clickable { selCat = c.id }.padding(horizontal = 8.dp, vertical = 6.dp)) {
                                Text(c.name, color = if (selCat == c.id) Gold else Color.White.copy(0.8f), fontSize = 12.sp, maxLines = 1, modifier = Modifier.weight(1f))
                            }
                        }
                    }
                }
            }
            // ---- column 2 : channels ----
            Column(Modifier.weight(1f)) {
                Row(Modifier.padding(horizontal = 12.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.width(4.dp).height(18.dp).clip(RoundedCornerShape(2.dp)).background(Gold))
                    Spacer(Modifier.width(8.dp))
                    Text(cats.firstOrNull { it.id == selCat }?.name ?: stringResource(R.string.all), color = Color.White, fontWeight = FontWeight.Black, fontSize = 15.sp, maxLines = 1, modifier = Modifier.weight(1f))
                    if (!wide) {
                        var exp by remember { mutableStateOf(false) }
                        Box {
                            TextButton(onClick = { exp = true }) { Text(stringResource(R.string.categories), maxLines = 1, fontSize = 11.sp) }
                            DropdownMenu(exp, onDismissRequest = { exp = false }) {
                                DropdownMenuItem(text = { Text(stringResource(R.string.all)) }, onClick = { selCat = "all"; exp = false })
                                cats.forEach { c -> DropdownMenuItem(text = { Text(c.name, maxLines = 1) }, onClick = { selCat = c.id; exp = false }) }
                            }
                        }
                    }
                }
                LazyColumn(Modifier.padding(horizontal = 8.dp)) {
                    items(filtered) { ch ->
                        val active = sel?.id == ch.id
                        Row(
                            Modifier
                                .fillMaxWidth()
                                .padding(vertical = 3.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(if (active) Color(0xFFC9CFDA).copy(alpha = 0.92f) else Color.Transparent)
                                .then(if (active) Modifier.border(1.5.dp, Color.White, RoundedCornerShape(10.dp)) else Modifier)
                                .clickable { if (wide) sel = ch else playChannelList(ctx, sub, filtered, filtered.indexOf(ch)) }
                                .padding(horizontal = 10.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(Modifier.size(34.dp).clip(RoundedCornerShape(8.dp)).background(SurfaceC).border(1.dp, Color.White.copy(0.15f), RoundedCornerShape(8.dp))) {
                                AsyncImage(model = ch.icon, contentDescription = null, modifier = Modifier.fillMaxSize())
                            }
                            Spacer(Modifier.width(9.dp))
                            Column(Modifier.weight(1f)) {
                                QBadge(ch.quality)
                                Spacer(Modifier.height(2.dp))
                                Text(ch.name, maxLines = 1, fontSize = 13.sp, fontWeight = FontWeight.Black, color = if (active) Color.Black else Color.White)
                            }
                            if (active) {
                                Box(Modifier.size(30.dp).clip(CircleShape).background(Color.White), contentAlignment = Alignment.Center) {
                                    Icon(Icons.Filled.PlayArrow, null, tint = Color.Black, modifier = Modifier.size(18.dp))
                                }
                            }
                        }
                    }
                }
            }
            if (wide) {
                // ---- column 3 : preview + fav + EPG ----
                Column(Modifier.weight(1.1f).fillMaxHeight().padding(10.dp)) {
                    Box(Modifier.weight(1f).fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Color.Black).border(1.dp, Color.White.copy(0.15f), RoundedCornerShape(14.dp))) {
                        AndroidView(factory = { PlayerView(it).apply { player = previewPlayer; useController = false } }, modifier = Modifier.fillMaxSize())
                        if (sel == null) Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { Text(stringResource(R.string.nav_live), color = Color2()) }
                    }
                    Spacer(Modifier.height(8.dp))
                    val s = sel
                    Row(
                        Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(Color.White.copy(0.12f))
                            .clickable { if (s != null) { val on = Store.isFav(ctx, "channel:${s.id}"); Store.setFav(ctx, "channel:${s.id}", !on); favTick++ } }
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Filled.Favorite, null, tint = if (s != null && Store.isFav(ctx, "channel:${s.id}")) Gold else Color.White, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(8.dp))
                        Text("${stringResource(R.string.favorites)} : ${s?.name ?: "—"}", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold, maxLines = 1)
                        favTick.hashCode()
                    }
                    Spacer(Modifier.height(8.dp))
                    Card(colors = CardDefaults.cardColors(containerColor = Color.White.copy(alpha = 0.08f)), modifier = Modifier.fillMaxWidth().height(110.dp)) {
                        Box(Modifier.fillMaxSize().padding(12.dp)) {
                            val now = epg.firstOrNull()
                            if (now != null) {
                                Column {
                                    Text(now.title, color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Bold, maxLines = 2)
                                    Text("${tf.format(Date(now.start * 1000))} — ${tf.format(Date(now.end * 1000))}", color = Color2(), fontSize = 11.sp)
                                }
                            } else {
                                Text(stringResource(R.string.no_epg), color = Color2(), fontSize = 12.sp)
                            }
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.PlayArrow, null, tint = Gold, modifier = Modifier.size(12.dp))
                        Spacer(Modifier.width(5.dp))
                        Text((cats.firstOrNull { it.id == selCat }?.name ?: "EPG").uppercase(), color = Gold, fontSize = 11.sp, fontWeight = FontWeight.Black)
                    }
                    Row(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        epg.take(2).forEach { p ->
                            Card(colors = CardDefaults.cardColors(containerColor = Color.White.copy(alpha = 0.08f)), modifier = Modifier.weight(1f).height(96.dp)) {
                                Column(Modifier.padding(10.dp)) {
                                    Text(tf.format(Date(p.start * 1000)), color = Gold, fontSize = 11.sp, fontWeight = FontWeight.Black)
                                    Spacer(Modifier.height(3.dp))
                                    Text(p.title, color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold, maxLines = 2)
                                }
                            }
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    GoldPill(stringResource(R.string.play)) { sel?.let { playChannelList(ctx, sub, filtered, filtered.indexOf(it)) } }
                }
            }
        }
    }
}
