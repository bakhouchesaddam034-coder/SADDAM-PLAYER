package com.saddam.player.ui

import android.content.Context
import android.content.Intent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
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

@Composable
fun Color2() = Color.White.copy(alpha = 0.6f)

@Composable
fun HomeScreen(ctx: Context, nav: (Screen) -> Unit) {
    val sub = remember { Store.activeSub(ctx) }
    val movies = remember(sub) { if (sub != null) Store.vods(ctx, sub.id, "movie") else emptyList() }
    val chans = remember(sub) { if (sub != null) Store.channels(ctx, sub.id, "live") else emptyList() }
    val hist = remember { Store.history(ctx) }
    Column(Modifier.fillMaxSize().verticalScroll(androidx.compose.foundation.rememberScrollState())) {
        if (sub == null) {
            Text(stringResource(R.string.no_subs), color = Color2(), modifier = Modifier.padding(24.dp))
            Spacer(Modifier.height(10.dp))
            Row(Modifier.padding(start = 24.dp)) { GoldPill(stringResource(R.string.add_sub)) { nav(Screen.Subs) } }
            Spacer(Modifier.height(40.dp))
        } else {
            val feat = movies.firstOrNull()
            Box(Modifier.fillMaxWidth().height(300.dp)) {
                AsyncImage(model = feat?.poster ?: "", contentDescription = null, modifier = Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
                Box(Modifier.fillMaxSize().background(androidx.compose.ui.graphics.Brush.verticalGradient(listOf(Color.Black.copy(0.25f), Color.Transparent, com.saddam.player.ui.Bg))))
                Column(Modifier.align(Alignment.BottomStart).padding(18.dp)) {
                    if (feat != null) {
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            PillTag("SADDAM", true)
                            if (feat.year.isNotBlank()) PillTag(feat.year, false)
                            if (feat.rating.isNotBlank()) PillTag("★ ${feat.rating}", true)
                        }
                        Spacer(Modifier.height(8.dp))
                        Text(feat.name, color = Color.White, fontSize = 26.sp, fontWeight = FontWeight.Black, maxLines = 1)
                        if (feat.plot.isNotBlank()) Text(feat.plot, color = Color2(), fontSize = 12.sp, maxLines = 2)
                        Spacer(Modifier.height(10.dp))
                        Row {
                            GoldPill(stringResource(R.string.play)) {
                                playVod(ctx, sub, feat, feat.directUrl.ifBlank { Xtream.movieUrl(sub, feat.id, feat.container) }, "movie", feat.id, feat.name)
                            }
                            Spacer(Modifier.width(8.dp))
                            OutlinePill(stringResource(R.string.nav_movies)) { nav(Screen.Movies) }
                        }
                    } else {
                        Text(stringResource(R.string.no_subs), color = Color2())
                    }
                }
            }
            Spacer(Modifier.height(6.dp))
            Column(Modifier.padding(horizontal = 14.dp)) {
                KdSection(stringResource(R.string.nav_live))
                LazyRow {
                    items(chans.take(20)) { ch ->
                        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.width(84.dp).clickable { playChannel(ctx, sub, ch) }.padding(4.dp)) {
                            Box(Modifier.size(54.dp).clip(RoundedCornerShape(10.dp)).background(SurfaceC).border(1.dp, Color.White.copy(0.12f), RoundedCornerShape(10.dp))) {
                                AsyncImage(model = ch.icon, contentDescription = null, modifier = Modifier.fillMaxSize())
                            }
                            Spacer(Modifier.height(4.dp))
                            Text(ch.name, fontSize = 9.sp, color = Color2(), maxLines = 1)
                        }
                    }
                }
                KdSection(stringResource(R.string.nav_movies))
                LazyRow {
                    items(movies.take(20)) { m ->
                        Poster(m.poster, m.name, Modifier.width(110.dp).aspectRatio(2f / 3f).clickable {
                            playVod(ctx, sub, m, m.directUrl.ifBlank { Xtream.movieUrl(sub, m.id, m.container) }, "movie", m.id, m.name)
                        })
                        Spacer(Modifier.width(10.dp))
                    }
                }
                KdSection(stringResource(R.string.resume))
                hist.take(8).forEach { h ->
                    Row(Modifier.fillMaxWidth().clickable { resumeEntry(ctx, sub, h.type, h.id, h.name, h.pos, h.url) }.padding(vertical = 6.dp)) {
                        Text(h.name, color = Color2(), fontSize = 13.sp, modifier = Modifier.weight(1f), maxLines = 1)
                        if (h.pos > 0) Text("${h.pos / 1000}s", color = Gold, fontSize = 11.sp)
                    }
                }
                Spacer(Modifier.height(20.dp))
            }
        }
    }
}

private val PROVIDERS = listOf("Netflix", "Amazon", "Disney", "Apple", "HBO")

@Composable
fun MoviesScreen(ctx: Context) = VodGrid(ctx, "movie")

@Composable
fun SeriesScreen(ctx: Context) = VodGrid(ctx, "series")

@Composable
private fun VodGrid(ctx: Context, kind: String) {
    val sub = remember { Store.activeSub(ctx) }
    var all by remember { mutableStateOf(emptyList<Vod>()) }
    var cats by remember { mutableStateOf(emptyList<com.saddam.player.data.Category>()) }
    var selCat by remember { mutableStateOf("all") }
    var listMode by remember { mutableStateOf("all") }
    var prov by remember { mutableStateOf<String?>(null) }
    var q by remember { mutableStateOf("") }
    var detail by remember { mutableStateOf<Vod?>(null) }
    var seasons by remember { mutableStateOf(mapOf<Int, List<Episode>>()) }
    var selSeason by remember { mutableStateOf(1) }
    val scope = rememberCoroutineScope()

    LaunchedEffect(sub, kind) {
        if (sub != null) {
            cats = Store.categories(ctx, sub.id, kind)
            all = Store.vods(ctx, sub.id, kind)
        }
    }
    if (sub == null) {
        Empty(stringResource(R.string.no_subs))
        return
    }
    val favKeys = Store.favs(ctx)
    val base: List<Vod> = when (listMode) {
        "cont" -> Store.history(ctx).filter { it.type == kind }.mapNotNull { h -> all.firstOrNull { it.id == h.id } }
        "fav" -> all.filter { favKeys.contains("$kind:${it.id}") }
        else -> all
    }
    val provCatIds = prov?.let { p -> cats.filter { it.name.contains(p, true) }.map { it.id } }
    val items = base.filter {
        (selCat == "all" || it.catId == selCat) &&
            it.name.contains(q, true) &&
            (prov == null || (provCatIds?.contains(it.catId) == true) || it.name.contains(prov!!, true) || it.plot.contains(prov!!, true))
    }

    BoxWithConstraints {
        val wide = maxWidth >= 900.dp
        Row(Modifier.fillMaxSize()) {
            if (wide) {
                Column(Modifier.width(220.dp).fillMaxHeight()) {
                    KdSection("MES LISTES")
                    listOf("all" to stringResource(R.string.all), "cont" to stringResource(R.string.resume), "fav" to stringResource(R.string.favorites)).forEach { (k, label) ->
                        TextButton(onClick = { listMode = k }, modifier = Modifier.fillMaxWidth()) {
                            Text(label, color = if (listMode == k) Gold else Color.White.copy(0.8f), modifier = Modifier.fillMaxWidth(), maxLines = 1)
                        }
                    }
                    KdSection(stringResource(R.string.categories))
                    LazyColumn {
                        item {
                            TextButton(onClick = { selCat = "all" }, modifier = Modifier.fillMaxWidth()) {
                                Text(stringResource(R.string.all), color = if (selCat == "all") Gold else Color.White.copy(0.75f), modifier = Modifier.fillMaxWidth())
                            }
                        }
                        items(cats) { c ->
                            TextButton(onClick = { selCat = c.id }, modifier = Modifier.fillMaxWidth()) {
                                Text(c.name, maxLines = 1, color = if (selCat == c.id) Gold else Color.White.copy(0.7f), modifier = Modifier.fillMaxWidth())
                            }
                        }
                    }
                }
                VerticalDivider()
            }
            Column(Modifier.weight(1f)) {
                Row(Modifier.padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(if (kind == "movie") stringResource(R.string.nav_movies) else stringResource(R.string.nav_series), color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Black)
                    Text(" (${items.size})", color = Color2(), fontSize = 12.sp)
                    Spacer(Modifier.weight(1f))
                    OutlinedTextField(q, { q = it }, placeholder = { Text(stringResource(R.string.search_hint), fontSize = 12.sp) }, singleLine = true, shape = RoundedCornerShape(50), modifier = Modifier.width(180.dp))
                    if (!wide) {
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
                LazyRow(Modifier.padding(horizontal = 12.dp)) {
                    item { CircleBadge("Tous", prov == null) { prov = null } }
                    items(PROVIDERS) { p -> CircleBadge(p, prov == p) { prov = if (prov == p) null else p } }
                }
                LazyVerticalGrid(columns = GridCells.Adaptive(120.dp), contentPadding = PaddingValues(12.dp), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    items(items) { v ->
                        Box {
                            Poster(v.poster, v.name, Modifier.fillMaxWidth().aspectRatio(2f / 3f).clickable {
                                detail = v
                                seasons = emptyMap()
                                if (kind == "series") scope.launchIo(sub, v) { seasons = it }
                            })
                            if (v.rating.isNotBlank()) {
                                Text("★ ${v.rating}", color = Gold, fontSize = 10.sp, fontWeight = FontWeight.Black, modifier = Modifier.align(Alignment.TopStart).padding(6.dp).background(Color.Black.copy(0.6f), RoundedCornerShape(4.dp)).padding(horizontal = 4.dp))
                            }
                        }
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
                                    seasons.keys.forEach { s -> DropdownMenuItem(text = { Text("$s") }, onClick = { selSeason = s; exp = false }) }
                                }
                            }
                            LazyColumn(Modifier.heightIn(max = 260.dp)) {
                                items(seasons[selSeason] ?: emptyList()) { ep ->
                                    Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                                        Text("${ep.num}. ${ep.title}", modifier = Modifier.weight(1f), fontSize = 13.sp, maxLines = 1)
                                        GoldPill(stringResource(R.string.play)) {
                                            playVod(ctx, sub, d, ep.url, "episode", ep.id, "${d.name} S${selSeason}E${ep.num}")
                                            detail = null
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            },
            confirmButton = {
                if (kind == "movie") GoldPill(stringResource(R.string.play)) {
                    playVod(ctx, sub, d, d.directUrl.ifBlank { Xtream.movieUrl(sub, d.id, d.container) }, "movie", d.id, d.name)
                    detail = null
                } else TextButton(onClick = { detail = null }) { Text(stringResource(R.string.cancel)) }
            },
            dismissButton = {
                val fav = Store.isFav(ctx, "$kind:${d.id}")
                OutlinePill(stringResource(R.string.favorites)) { Store.setFav(ctx, "$kind:${d.id}", !fav); detail = null }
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
