package com.saddam.player.ui

import android.content.Context
import android.content.Intent
import androidx.compose.foundation.aspectRatio
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.saddam.player.PlayerActivity
import com.saddam.player.R
import com.saddam.player.Screen
import com.saddam.player.data.Episode
import com.saddam.player.data.Store
import com.saddam.player.data.Sub
import com.saddam.player.data.Vod
import com.saddam.player.data.Xtream
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private fun playVod(ctx: Context, sub: Sub, v: Vod, url: String, histType: String, histId: String, title: String) {
    val resume = Store.resumeFor(ctx, histType, histId)
    ctx.startActivity(
        Intent(ctx, PlayerActivity::class.java)
            .putExtra("url", url).putExtra("title", title)
            .putExtra("histType", histType).putExtra("histId", histId)
            .putExtra("resume", resume)
    )
}

@Composable
fun HomeScreen(ctx: Context, nav: (Screen) -> Unit) {
    val sub = remember { Store.activeSub(ctx) }
    val hist = remember { Store.history(ctx) }
    Column(Modifier.fillMaxSize().padding(20.dp)) {
        Text("SADDAM PLAYER", color = Gold, fontSize = 30.sp, fontWeight = FontWeight.Black)
        Text(stringResource(R.string.legal), color = Color2(), fontSize = 12.sp)
        Spacer(Modifier.height(18.dp))
        if (sub == null) {
            Text(stringResource(R.string.no_subs), color = Color2())
            Spacer(Modifier.height(10.dp))
            Button(onClick = { nav(Screen.Subs) }) { Text(stringResource(R.string.add_sub)) }
        } else {
            Text("${sub.name} — ${Store.channels(ctx, sub.id, "live").size} live / ${Store.vods(ctx, sub.id, "movie").size} movies / ${Store.vods(ctx, sub.id, "series").size} series", color = Color2())
            Spacer(Modifier.height(14.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Button(onClick = { nav(Screen.Live) }) { Text(stringResource(R.string.nav_live)) }
                Button(onClick = { nav(Screen.Movies) }) { Text(stringResource(R.string.nav_movies)) }
                Button(onClick = { nav(Screen.Series) }) { Text(stringResource(R.string.nav_series)) }
            }
            Spacer(Modifier.height(20.dp))
            Text(stringResource(R.string.resume), color = Gold, fontWeight = FontWeight.Black)
            LazyColumn {
                items(hist.take(12)) { h ->
                    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp).clickable {
                        resumeEntry(ctx, sub, h.type, h.id, h.name, h.pos, h.url)
                    }) {
                        Text(h.name, modifier = Modifier.weight(1f), color = Color2())
                        if (h.pos > 0) Text("${h.pos / 1000}s", color = Gold, fontSize = 12.sp)
                    }
                }
            }
        }
    }
}

private fun resumeEntry(ctx: Context, sub: Sub, type: String, id: String, name: String, pos: Long, url: String) {
    when (type) {
        "channel" -> Store.channels(ctx, sub.id, "live").firstOrNull { it.id == id }?.let { playChannel(ctx, sub, it) }
        "movie" -> Store.vods(ctx, sub.id, "movie").firstOrNull { it.id == id }?.let {
            playVod(ctx, sub, it, it.directUrl.ifBlank { Xtream.movieUrl(sub, it.id, it.container) }, "movie", it.id, it.name)
        }
        "episode" -> if (url.isNotBlank()) {
            ctx.startActivity(
                Intent(ctx, PlayerActivity::class.java).putExtra("url", url)
                    .putExtra("title", name).putExtra("histType", "episode").putExtra("histId", id)
                    .putExtra("resume", pos)
            )
        }
    }
}

@androidx.compose.runtime.Composable
fun Color2() = androidx.compose.ui.graphics.Color.White.copy(alpha = 0.6f)

@Composable
fun MoviesScreen(ctx: Context) = VodGrid(ctx, "movie")

@Composable
fun SeriesScreen(ctx: Context) = VodGrid(ctx, "series")

@Composable
private fun VodGrid(ctx: Context, kind: String) {
    val sub = remember { Store.activeSub(ctx) }
    var items by remember { mutableStateOf(emptyList<Vod>()) }
    var cats by remember { mutableStateOf(emptyList<com.saddam.player.data.Category>()) }
    var selCat by remember { mutableStateOf("all") }
    var q by remember { mutableStateOf("") }
    var detail by remember { mutableStateOf<Vod?>(null) }
    var seasons by remember { mutableStateOf(mapOf<Int, List<Episode>>()) }
    var selSeason by remember { mutableStateOf(1) }
    val scope = rememberCoroutineScope()

    LaunchedEffect(sub, selCat, q, kind) {
        if (sub != null) {
            cats = Store.categories(ctx, sub.id, kind)
            items = Store.vods(ctx, sub.id, kind)
                .filter { (selCat == "all" || it.catId == selCat) && it.name.contains(q, true) }
        }
    }
    if (sub == null) {
        Empty(stringResource(R.string.no_subs))
        return
    }
    Column(Modifier.fillMaxSize()) {
        Row(Modifier.padding(10.dp), verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
            OutlinedTextField(q, { q = it }, placeholder = { Text(stringResource(R.string.search_hint)) }, singleLine = true, modifier = Modifier.weight(1f))
            Spacer(Modifier.width(8.dp))
            var expanded by remember { mutableStateOf(false) }
            Box {
                TextButton(onClick = { expanded = true }) {
                    Text(cats.firstOrNull { it.id == selCat }?.name ?: stringResource(R.string.all))
                }
                DropdownMenu(expanded, onDismissRequest = { expanded = false }) {
                    DropdownMenuItem(text = { Text(stringResource(R.string.all)) }, onClick = { selCat = "all"; expanded = false })
                    cats.forEach { c ->
                        DropdownMenuItem(text = { Text(c.name, maxLines = 1) }, onClick = { selCat = c.id; expanded = false })
                    }
                }
            }
            Text("${items.size}", color = Color2())
        }
        LazyVerticalGrid(columns = GridCells.Adaptive(130.dp), contentPadding = PaddingValues(10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            items(items) { v ->
                Column {
                    Poster(v.poster, v.name, Modifier.fillMaxWidth().aspectRatio(2f / 3f).clickable {
                        detail = v
                        seasons = emptyMap()
                        if (kind == "series") {
                            scope.launchIo(sub, v) { seasons = it }
                        }
                    })
                    Row {
                        if (v.rating.isNotBlank()) Text("★ ${v.rating}", color = Gold, fontSize = 10.sp)
                        Spacer(Modifier.width(6.dp))
                        if (v.year.isNotBlank()) Text(v.year, color = Color2(), fontSize = 10.sp)
                    }
                }
            }
        }
    }

    val d = detail
    if (d != null) {
        AlertDialog(
            onDismissRequest = { detail = null },
            title = { Text(d.name) },
            text = {
                Column(Modifier.fillMaxWidth()) {
                    if (d.plot.isNotBlank()) Text(d.plot, fontSize = 12.sp, color = Color2())
                    if (kind == "series") {
                        Spacer(Modifier.height(8.dp))
                        if (seasons.isEmpty()) Text(stringResource(R.string.loading))
                        else {
                            var exp by remember { mutableStateOf(false) }
                            Box {
                                TextButton(onClick = { exp = true }) { Text("${stringResource(R.string.seasons)} $selSeason") }
                                DropdownMenu(exp, onDismissRequest = { exp = false }) {
                                    seasons.keys.forEach { s ->
                                        DropdownMenuItem(text = { Text("$s") }, onClick = { selSeason = s; exp = false })
                                    }
                                }
                            }
                            LazyColumn(Modifier.heightIn(max = 260.dp)) {
                                items(seasons[selSeason] ?: emptyList()) { ep ->
                                    Row(Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
                                        Text("${ep.num}. ${ep.title}", modifier = Modifier.weight(1f), fontSize = 13.sp)
                                        Button(onClick = {
                                            playVod(ctx, sub, d, ep.url, "episode", ep.id, "${d.name} S${selSeason}E${ep.num}")
                                            detail = null
                                        }) { Text(stringResource(R.string.play)) }
                                    }
                                }
                            }
                        }
                    }
                }
            },
            confirmButton = {
                Button(onClick = {
                    if (kind == "movie") playVod(ctx, sub, d, d.directUrl.ifBlank { Xtream.movieUrl(sub, d.id, d.container) }, "movie", d.id, d.name)
                    detail = null
                }) { Text(stringResource(R.string.play)) }
            },
            dismissButton = {
                val fav = Store.isFav(ctx, "$kind:${d.id}")
                OutlinedButton(onClick = { Store.setFav(ctx, "$kind:${d.id}", !fav); detail = null }) {
                    Text(stringResource(R.string.favorites))
                }
            }
        )
    }
}

private fun CoroutineScope.launchIo(sub: Sub, v: Vod, done: (Map<Int, List<Episode>>) -> Unit) {
    launch(Dispatchers.IO) {
        val eps = Xtream.seriesEpisodes(sub, v.id)
        withContext(Dispatchers.Main) { done(eps) }
    }
}
