package com.saddam.player.ui

import android.content.Context
import android.content.Intent
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.FavoriteBorder
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.saddam.player.PlayerActivity
import com.saddam.player.R
import com.saddam.player.data.Channel
import com.saddam.player.data.Store
import com.saddam.player.data.Sub
import com.saddam.player.data.Xtream

fun playChannel(ctx: Context, sub: Sub, ch: Channel) {
    val url = ch.directUrl.ifBlank { Xtream.liveUrl(sub, ch.id) }
    ctx.startActivity(
        Intent(ctx, PlayerActivity::class.java)
            .putExtra("url", url).putExtra("title", ch.name)
            .putExtra("histType", "channel").putExtra("histId", ch.id)
    )
    Store.putHistory(ctx, com.saddam.player.data.HistEntry("channel", ch.id, ch.name, 0, 0, System.currentTimeMillis()))
}

@Composable
fun LiveScreen(ctx: Context) {
    val sub = remember { Store.activeSub(ctx) }
    var cats by remember { mutableStateOf(emptyList<com.saddam.player.data.Category>()) }
    var chans by remember { mutableStateOf(emptyList<Channel>()) }
    var selCat by remember { mutableStateOf("all") }
    var q by remember { mutableStateOf("") }
    var sel by remember { mutableStateOf<Channel?>(null) }
    var favTick by remember { mutableStateOf(0) }

    LaunchedEffect(sub) {
        if (sub != null) {
            cats = Store.categories(ctx, sub.id, "live")
            chans = Store.channels(ctx, sub.id, "live")
        }
    }
    if (sub == null) {
        Empty(stringResource(R.string.no_subs))
        return
    }
    val filtered = chans.filter { (selCat == "all" || it.catId == selCat) && it.name.contains(q, true) }

    Row(Modifier.fillMaxSize()) {
        // categories column
        LazyColumn(Modifier.width(210.dp).fillMaxHeight()) {
            item {
                Text(stringResource(R.string.categories), color = Gold, fontSize = 12.sp, fontWeight = FontWeight.Black, modifier = Modifier.padding(12.dp))
            }
            item {
                TextButton(onClick = { selCat = "all" }, modifier = Modifier.fillMaxWidth()) {
                    Text(stringResource(R.string.all) + " (${chans.size})", color = if (selCat == "all") Gold else Color.White)
                }
            }
            items(cats) { c ->
                TextButton(onClick = { selCat = c.id }, modifier = Modifier.fillMaxWidth()) {
                    Text(c.name, maxLines = 1, color = if (selCat == c.id) Gold else Color.White.copy(alpha = 0.8f), modifier = Modifier.fillMaxWidth())
                }
            }
        }
        VerticalDivider()
        // channels column
        Column(Modifier.weight(1f)) {
            OutlinedTextField(
                value = q, onValueChange = { q = it },
                placeholder = { Text(stringResource(R.string.search_hint)) },
                modifier = Modifier.fillMaxWidth().padding(10.dp),
                singleLine = true
            )
            LazyColumn(Modifier.weight(1f)) {
                items(filtered) { ch ->
                    val active = sel?.id == ch.id
                    Surface(
                        color = if (active) Gold.copy(alpha = 0.15f) else Color.Transparent,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(Modifier.padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    QBadge(ch.quality)
                                    Spacer(Modifier.width(6.dp))
                                    Text(ch.name, maxLines = 1, fontSize = 14.sp, fontWeight = if (active) FontWeight.Black else FontWeight.SemiBold, color = if (active) Gold else Color.White)
                                }
                            }
                            Button(onClick = { sel = ch }) { Text(if (active) "●" else "▶") }
                        }
                    }
                }
            }
        }
        VerticalDivider()
        // info / preview column
        Column(Modifier.width(280.dp).fillMaxHeight().padding(14.dp)) {
            val s = sel
            if (s == null) {
                Empty(stringResource(R.string.nav_live))
            } else {
                Text(s.name, fontSize = 18.sp, fontWeight = FontWeight.Black, color = Gold)
                Spacer(Modifier.height(6.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    QBadge(s.quality)
                    Spacer(Modifier.width(8.dp))
                    Text(stringResource(R.string.nav_live), color = Color.White.copy(alpha = 0.6f), fontSize = 12.sp)
                }
                Spacer(Modifier.height(16.dp))
                Button(onClick = { playChannel(ctx, sub, s) }, modifier = Modifier.fillMaxWidth().height(52.dp)) {
                    Icon(Icons.Filled.PlayArrow, null)
                    Spacer(Modifier.width(8.dp))
                    Text(stringResource(R.string.play))
                }
                Spacer(Modifier.height(8.dp))
                val fav = Store.isFav(ctx, "channel:${s.id}"); favTick.hashCode()
                OutlinedButton(onClick = { Store.setFav(ctx, "channel:${s.id}", !fav); favTick++ }, modifier = Modifier.fillMaxWidth()) {
                    Icon(if (fav) Icons.Filled.Favorite else Icons.Filled.FavoriteBorder, null)
                    Spacer(Modifier.width(8.dp))
                    Text(stringResource(R.string.favorites))
                }
                Spacer(Modifier.height(12.dp))
                Text(stringResource(R.string.legal), fontSize = 11.sp, color = Color.White.copy(alpha = 0.45f))
            }
        }
    }
}
