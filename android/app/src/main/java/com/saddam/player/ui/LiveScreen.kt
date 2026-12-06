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

fun playChannel(ctx: Context, sub: Sub, ch: Channel) {
    val url = ch.directUrl.ifBlank { Xtream.liveUrl(sub, ch.id) }
    ctx.startActivity(
        Intent(ctx, PlayerActivity::class.java)
            .putExtra("url", url).putExtra("title", ch.name)
            .putExtra("histType", "channel").putExtra("histId", ch.id)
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
        Empty(stringResource(R.string.no_subs))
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

    BoxWithConstraints {
        val wide = maxWidth >= 900.dp
        Row(Modifier.fillMaxSize()) {
            if (wide) {
                // ---- categories column (KDmax style) ----
                Column(Modifier.width(235.dp).fillMaxHeight()) {
                    OutlinedTextField(
                        value = q, onValueChange = { q = it },
                        placeholder = { Text(stringResource(R.string.search_hint), fontSize = 12.sp) },
                        singleLine = true,
                        shape = RoundedCornerShape(50),
                        modifier = Modifier.fillMaxWidth().padding(10.dp)
                    )
                    Row(Modifier.padding(horizontal = 14.dp)) {
                        Text("TOUTES", color = Gold, fontWeight = FontWeight.Black, fontSize = 12.sp)
                        Spacer(Modifier.weight(1f))
                        Text("${chans.size}", color = Color2(), fontSize = 12.sp)
                    }
                    KdSection(stringResource(R.string.favorites))
                    Row(Modifier.padding(horizontal = 14.dp)) {
                        Icon(Icons.Filled.Favorite, null, tint = Gold, modifier = Modifier.size(14.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("${Store.favs(ctx).count { it.startsWith("channel:") }}", color = Color2(), fontSize = 12.sp)
                    }
                    KdSection(stringResource(R.string.categories))
                    LazyColumn {
                        item {
                            TextButton(onClick = { selCat = "all" }, modifier = Modifier.fillMaxWidth()) {
                                Text(stringResource(R.string.all), color = if (selCat == "all") Gold else Color.White.copy(0.8f), modifier = Modifier.fillMaxWidth())
                            }
                        }
                        items(cats) { c ->
                            TextButton(onClick = { selCat = c.id }, modifier = Modifier.fillMaxWidth()) {
                                Text(c.name, maxLines = 1, color = if (selCat == c.id) Gold else Color.White.copy(0.75f), modifier = Modifier.fillMaxWidth())
                            }
                        }
                    }
                }
                VerticalDivider()
            }
            // ---- channels column ----
            Column(Modifier.weight(1f)) {
                Row(Modifier.padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.width(4.dp).height(16.dp).clip(RoundedCornerShape(2.dp)).background(Gold))
                    Spacer(Modifier.width(8.dp))
                    Text(cats.firstOrNull { it.id == selCat }?.name ?: stringResource(R.string.all), color = Color.White, fontWeight = FontWeight.Black, fontSize = 14.sp, maxLines = 1, modifier = Modifier.weight(1f))
                    Text("${filtered.size}", color = Color2(), fontSize = 12.sp)
                }
                if (!wide) {
                    Row(Modifier.padding(horizontal = 10.dp)) {
                        OutlinedTextField(q, { q = it }, placeholder = { Text(stringResource(R.string.search_hint)) }, singleLine = true, shape = RoundedCornerShape(50), modifier = Modifier.weight(1f))
                        Spacer(Modifier.width(6.dp))
                        var exp by remember { mutableStateOf(false) }
                        Box {
                            TextButton(onClick = { exp = true }) { Text(cats.firstOrNull { it.id == selCat }?.name ?: stringResource(R.string.all), maxLines = 1) }
                            DropdownMenu(exp, onDismissRequest = { exp = false }) {
                                DropdownMenuItem(text = { Text(stringResource(R.string.all)) }, onClick = { selCat = "all"; exp = false })
                                cats.forEach { c -> DropdownMenuItem(text = { Text(c.name, maxLines = 1) }, onClick = { selCat = c.id; exp = false }) }
                            }
                        }
                    }
                }
                LazyColumn {
                    items(filtered) { ch ->
                        ChanRow(ctx, sub, ch, sel?.id == ch.id, wide) { sel = it }
                    }
                }
            }
            if (wide) {
                VerticalDivider()
                // ---- preview + EPG column ----
                Column(Modifier.weight(1.15f).fillMaxHeight().padding(10.dp)) {
                    Box(Modifier.weight(1f).fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Color.Black).border(1.dp, Color.White.copy(0.12f), RoundedCornerShape(14.dp))) {
                        AndroidView(factory = { PlayerView(it).apply { player = previewPlayer; useController = false } }, modifier = Modifier.fillMaxSize())
                        if (sel == null) Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { Text(stringResource(R.string.nav_live), color = Color2()) }
                    }
                    Spacer(Modifier.height(8.dp))
                    Row {
                        GoldPill(stringResource(R.string.play)) { sel?.let { playChannel(ctx, sub, it) } }
                        Spacer(Modifier.width(8.dp))
                        val s = sel
                        if (s != null) {
                            val fav = Store.isFav(ctx, "channel:${s.id}"); favTick.hashCode()
                            OutlinePill(stringResource(R.string.favorites)) { Store.setFav(ctx, "channel:${s.id}", !fav); favTick++ }
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    val now = epg.firstOrNull()
                    if (now != null) {
                        Card(colors = CardDefaults.cardColors(containerColor = SurfaceC), modifier = Modifier.fillMaxWidth()) {
                            Column(Modifier.padding(10.dp)) {
                                Text(stringResource(R.string.epg_now), color = Gold, fontSize = 10.sp, fontWeight = FontWeight.Black)
                                Text(now.title, color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Bold, maxLines = 2)
                                Text("${tf.format(Date(now.start * 1000))} — ${tf.format(Date(now.end * 1000))}", color = Color2(), fontSize = 11.sp)
                            }
                        }
                        Spacer(Modifier.height(6.dp))
                    }
                    val next = epg.getOrNull(1)
                    if (next != null) {
                        Card(colors = CardDefaults.cardColors(containerColor = SurfaceC), modifier = Modifier.fillMaxWidth()) {
                            Column(Modifier.padding(10.dp)) {
                                Text(stringResource(R.string.epg_next), color = Cyan, fontSize = 10.sp, fontWeight = FontWeight.Black)
                                Text(next.title, color = Color.White, fontSize = 12.sp, maxLines = 1)
                                Text(tf.format(Date(next.start * 1000)), color = Color2(), fontSize = 11.sp)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ChanRow(ctx: Context, sub: Sub, ch: Channel, active: Boolean, wide: Boolean, onSelect: (Channel) -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .background(if (active) Color.White.copy(alpha = 0.22f) else Color.Transparent)
            .clickable { if (wide) onSelect(ch) else playChannel(ctx, sub, ch) }
            .padding(horizontal = 10.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(Modifier.size(36.dp).clip(RoundedCornerShape(8.dp)).background(SurfaceC).border(1.dp, Color.White.copy(0.12f), RoundedCornerShape(8.dp))) {
            AsyncImage(model = ch.icon, contentDescription = null, modifier = Modifier.fillMaxSize())
        }
        Spacer(Modifier.width(8.dp))
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                QBadge(ch.quality)
                if (active) {
                    Spacer(Modifier.width(6.dp))
                    PillTag("EN COURS", false)
                }
            }
            Text(ch.name, maxLines = 1, fontSize = 13.sp, fontWeight = if (active) FontWeight.Black else FontWeight.SemiBold, color = Color.White)
        }
        if (active) {
            Box(Modifier.size(30.dp).clip(CircleShape).background(Gold), contentAlignment = Alignment.Center) {
                Icon(Icons.Filled.PlayArrow, null, tint = Color.Black, modifier = Modifier.size(18.dp))
            }
        }
    }
}
