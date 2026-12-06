package com.saddam.player.ui

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.speech.RecognizerIntent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Casino
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.Grid4x4
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.saddam.player.PlayerActivity
import com.saddam.player.R
import com.saddam.player.data.Channel
import com.saddam.player.data.Episode
import com.saddam.player.data.Store
import com.saddam.player.data.Sub
import com.saddam.player.data.Vod
import com.saddam.player.data.Xtream
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

fun playVod(ctx: Context, sub: Sub, v: Vod, url: String, histType: String, histId: String, title: String) {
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
fun voiceMic(ctx: Context, onText: (String) -> Unit) {
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        if (res.resultCode == Activity.RESULT_OK) {
            val list = res.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
            if (!list.isNullOrEmpty()) onText(list[0])
        }
    }
    MicGold {
        runCatching {
            launcher.launch(
                Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            )
        }
    }
}

// ================= HOME =================
@Composable
fun HomeScreen(ctx: Context, nav: (String) -> Unit) {
    val sub = remember { Store.activeSub(ctx) }
    val movies = remember(sub) { if (sub != null) Store.vods(ctx, sub.id, "movie") else emptyList() }
    val chans = remember(sub) { if (sub != null) Store.channels(ctx, sub.id, "live") else emptyList() }
    val hist = remember { Store.history(ctx) }
    var idx by remember { mutableStateOf(0) }
    LaunchedEffect(movies.size) {
        while (movies.size > 1) {
            delay(9000)
            idx++
        }
    }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        if (sub == null) {
            Text(stringResource(R.string.no_subs), color = Color2(), modifier = Modifier.padding(24.dp))
            Spacer(Modifier.height(10.dp))
            Row(Modifier.padding(start = 24.dp)) { GoldPill(stringResource(R.string.add_sub)) { nav("subs") } }
            Spacer(Modifier.height(60.dp))
        } else {
            val featList = movies.take(6)
            val feat = if (featList.isEmpty()) null else featList[idx % featList.size]
            Box(Modifier.fillMaxWidth().height(320.dp)) {
                AsyncImage(model = feat?.poster ?: "", contentDescription = null, modifier = Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
                Box(Modifier.fillMaxSize().background(androidx.compose.ui.graphics.Brush.verticalGradient(listOf(Color.Black.copy(0.45f), Color.Transparent, Color(0xFF0B1230)))))
                Row(Modifier.align(Alignment.TopStart).padding(16.dp)) {
                    val now = Date()
                    Text(SimpleDateFormat("HH:mm", Locale.US).format(now), color = Gold, fontSize = 24.sp, fontWeight = FontWeight.Black)
                    Spacer(Modifier.width(10.dp))
                    Text(SimpleDateFormat("EEE d MMM", Locale.US).format(now), color = Color.White.copy(0.8f), fontSize = 13.sp, modifier = Modifier.padding(top = 8.dp))
                }
                Row(Modifier.align(Alignment.TopEnd).padding(16.dp)) {
                    Text(sub.name, color = Gold, fontSize = 12.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 6.dp))
                }
                Column(Modifier.align(Alignment.BottomStart).padding(18.dp)) {
                    if (feat != null) {
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            PillTag("SADDAM", true)
                            PillTag(stringResource(R.string.nav_movies), false)
                            if (feat.rating.isNotBlank()) PillTag("★ ${feat.rating}", true)
                            if (feat.year.isNotBlank()) PillTag(feat.year, false)
                            if (feat.name.contains("4k", true) || feat.name.contains("uhd", true)) PillTag("4K", true)
                        }
                        Spacer(Modifier.height(8.dp))
                        Text(feat.name, color = Color.White, fontSize = 28.sp, fontWeight = FontWeight.Black, maxLines = 1)
                        if (feat.plot.isNotBlank()) Text(feat.plot, color = Color2(), fontSize = 12.sp, maxLines = 1)
                        Spacer(Modifier.height(12.dp))
                        Row {
                            GoldPill(stringResource(R.string.play)) {
                                playVod(ctx, sub, feat, feat.directUrl.ifBlank { Xtream.movieUrl(sub, feat.id, feat.container) }, "movie", feat.id, feat.name)
                            }
                            Spacer(Modifier.width(8.dp))
                            OutlinePill(stringResource(R.string.more_info)) { nav("movies") }
                        }
                        Spacer(Modifier.height(10.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                            featList.forEachIndexed { i, m ->
                                Box(
                                    Modifier
                                        .clip(RoundedCornerShape(50))
                                        .background(if (i == idx % featList.size) Gold else Color.White.copy(0.35f))
                                        .clickable { idx = i }
                                        .size(if (i == idx % featList.size) 22.dp else 8.dp, 8.dp)
                                )
                            }
                        }
                    }
                }
                if (feat != null) {
                    Box(Modifier.align(Alignment.CenterEnd).padding(16.dp).width(120.dp).height(170.dp).clip(RoundedCornerShape(10.dp)).border(1.dp, Color.White.copy(0.3f), RoundedCornerShape(10.dp))) {
                        AsyncImage(model = feat.poster, contentDescription = null, modifier = Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
                    }
                }
            }
            Column(Modifier.padding(horizontal = 16.dp)) {
                KdSection(stringResource(R.string.pop_channels))
                LazyRow {
                    items(chans.take(24)) { ch ->
                        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.width(92.dp).clickable { playChannel(ctx, sub, ch) }.padding(4.dp)) {
                            Box(Modifier.size(56.dp).clip(RoundedCornerShape(10.dp)).background(SurfaceC).border(1.dp, Color.White.copy(0.15f), RoundedCornerShape(10.dp))) {
                                AsyncImage(model = ch.icon, contentDescription = null, modifier = Modifier.fillMaxSize())
                            }
                            Spacer(Modifier.height(4.dp))
                            Text(ch.name, fontSize = 9.sp, color = Color.White.copy(0.85f), maxLines = 1, fontWeight = FontWeight.Bold)
                        }
                    }
                }
                KdSection(stringResource(R.string.pop_movies))
                LazyRow {
                    items(movies.take(24)) { m ->
                        PosterKd(m.poster, m.name, m.rating, if (m.name.contains("4k", true)) "4K" else "", {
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
                Spacer(Modifier.height(24.dp))
            }
        }
    }
}

// ================= MOVIES / SERIES =================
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
    var sort by remember { mutableStateOf("new") }
    var detail by remember { mutableStateOf<Vod?>(null) }
    var seasons by remember { mutableStateOf(mapOf<Int, List<Episode>>()) }
    var selSeason by remember { mutableStateOf(1) }
    val scope = rememberCoroutineScope()
    val gridState = rememberLazyGridState()

    LaunchedEffect(sub, kind) {
        if (sub != null) {
            cats = Store.categories(ctx, sub.id, kind)
            all = Store.vods(ctx, sub.id, kind)
        }
    }
    if (sub == null) {
        Text(stringResource(R.string.no_subs), color = Color2(), modifier = Modifier.padding(24.dp))
        return
    }
    val favKeys = Store.favs(ctx)
    val base: List<Vod> = when (listMode) {
        "cont" -> Store.history(ctx).filter { it.type == kind }.mapNotNull { h -> all.firstOrNull { it.id == h.id } }
        "fav" -> all.filter { favKeys.contains("$kind:${it.id}") }
        else -> all
    }
    val provCatIds = prov?.let { p -> cats.filter { it.name.contains(p, true) }.map { it.id } }
    var items = base.filter {
        (selCat == "all" || it.catId == selCat) &&
            it.name.contains(q, true) &&
            (prov == null || provCatIds?.contains(it.catId) == true || it.name.contains(prov!!, true))
    }
    items = when (sort) {
        "year" -> items.sortedByDescending { it.year }
        "rating" -> items.sortedByDescending { it.rating.toFloatOrNull() ?: 0f }
        "name" -> items.sortedBy { it.name }
        else -> items
    }
    val pages = maxOf(1, (items.size + 19) / 20)

    BoxWithConstraints {
        val wide = maxWidth >= 900.dp
        Row(Modifier.fillMaxSize()) {
            if (wide) {
                Column(Modifier.width(240.dp).fillMaxHeight().verticalScroll(rememberScrollState())) {
                    KdSection(stringResource(R.string.mes_lists))
                    // selected list = gold band like KDmax
                    listOf("all" to stringResource(R.string.all), "cont" to stringResource(R.string.resume), "fav" to stringResource(R.string.favorites)).forEach { (k, label) ->
                        if (listMode == k) {
                            Row(
                                Modifier.padding(horizontal = 10.dp, vertical = 4.dp).fillMaxWidth()
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(androidx.compose.ui.graphics.Brush.horizontalGradient(listOf(Gold, Gold.copy(0.8f))))
                                    .clickable { listMode = k }
                                    .padding(horizontal = 12.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(if (k == "all") Icons.Filled.Grid4x4 else if (k == "cont") Icons.Filled.PlayArrow else Icons.Filled.Favorite, null, tint = Color.White, modifier = Modifier.size(15.dp))
                                Spacer(Modifier.width(8.dp))
                                Text(label, color = Color.White, fontWeight = FontWeight.Black, fontSize = 13.sp)
                            }
                        } else {
                            Row(
                                Modifier.padding(horizontal = 10.dp, vertical = 4.dp).fillMaxWidth().clip(RoundedCornerShape(10.dp))
                                    .clickable { listMode = k }.padding(horizontal = 12.dp, vertical = 9.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(if (k == "all") Icons.Filled.Grid4x4 else if (k == "cont") Icons.Filled.PlayArrow else Icons.Filled.Favorite, null, tint = Color.White, modifier = Modifier.size(15.dp))
                                Spacer(Modifier.width(8.dp))
                                Text(label, color = Color.White.copy(0.85f), fontSize = 13.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                    KdSection(stringResource(R.string.categories))
                    cats.forEach { c ->
                        Row(
                            Modifier.padding(horizontal = 10.dp, vertical = 2.dp).fillMaxWidth().clip(RoundedCornerShape(8.dp))
                                .background(if (selCat == c.id) Gold.copy(0.18f) else Color.Transparent)
                                .clickable { selCat = c.id }.padding(horizontal = 12.dp, vertical = 7.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(Icons.Filled.Movie, null, tint = Color.White.copy(0.7f), modifier = Modifier.size(14.dp))
                            Spacer(Modifier.width(8.dp))
                            Text(c.name, color = if (selCat == c.id) Gold else Color.White.copy(0.8f), fontSize = 12.sp, maxLines = 1, modifier = Modifier.weight(1f))
                        }
                    }
                    Spacer(Modifier.height(20.dp))
                }
            }
            Column(Modifier.weight(1f)) {
                Row(Modifier.padding(horizontal = 14.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        (if (kind == "movie") stringResource(R.string.nav_movies) else stringResource(R.string.nav_series)) +
                            " (" + (if (selCat == "all") stringResource(R.string.all) else cats.firstOrNull { it.id == selCat }?.name ?: "") + ")",
                        color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Black
                    )
                    Text("  ${items.size}", color = Color2(), fontSize = 12.sp)
                    Spacer(Modifier.width(10.dp))
                    var sexp by remember { mutableStateOf(false) }
                    Box {
                        Row(Modifier.clickable { sexp = true }, verticalAlignment = Alignment.CenterVertically) {
                            Text(sortLabel(sort), color = Gold, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                            Icon(Icons.Filled.KeyboardArrowDown, null, tint = Gold, modifier = Modifier.size(14.dp))
                        }
                        DropdownMenu(sexp, onDismissRequest = { sexp = false }) {
                            listOf("new" to "Nouveautés", "year" to "Année", "rating" to "★ Note", "name" to "A-Z").forEach { (k, l) ->
                                DropdownMenuItem(text = { Text(l) }, onClick = { sort = k; sexp = false })
                            }
                        }
                    }
                    Spacer(Modifier.weight(1f))
                    SearchPill(q, { q = it }, stringResource(R.string.search_hint), Modifier.width(200.dp))
                    Spacer(Modifier.width(8.dp))
                    voiceMic(ctx) { q = it }
                }
                LazyRow(Modifier.padding(horizontal = 14.dp)) {
                    item { CircleBadge("Tous", prov == null) { prov = null } }
                    items(PROVIDERS) { p -> CircleBadge(p, prov == p) { prov = if (prov == p) null else p } }
                }
                Box(Modifier.weight(1f)) {
                    LazyVerticalGrid(
                        state = gridState,
                        columns = GridCells.Adaptive(150.dp),
                        contentPadding = PaddingValues(14.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalArrangement = Arrangement.spacedBy(14.dp)
                    ) {
                        if (kind == "movie" && listMode == "all" && selCat == "all") {
                            item {
                                Column(Modifier.width(148.dp).clickable { items.randomOrNull()?.let { r -> playVod(ctx, sub, r, r.directUrl.ifBlank { Xtream.movieUrl(sub, r.id, r.container) }, "movie", r.id, r.name) } }) {
                                    Box(
                                        Modifier.fillMaxWidth().aspectRatio(2f / 3f).clip(RoundedCornerShape(12.dp))
                                            .background(SurfaceC).border(1.dp, Gold.copy(0.7f), RoundedCornerShape(12.dp)),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                            Icon(Icons.Filled.Casino, null, tint = Color.White, modifier = Modifier.size(40.dp))
                                            Spacer(Modifier.height(8.dp))
                                            Box(Modifier.clip(RoundedCornerShape(6.dp)).background(Gold).padding(horizontal = 8.dp, vertical = 3.dp)) {
                                                Text(stringResource(R.string.surprise), color = Color.Black, fontSize = 10.sp, fontWeight = FontWeight.Black)
                                            }
                                        }
                                    }
                                    Spacer(Modifier.height(5.dp))
                                    Text(stringResource(R.string.surprise), color = Gold, fontSize = 11.sp, fontWeight = FontWeight.Black)
                                }
                            }
                        }
                        items(items) { v ->
                            PosterKd(v.poster, v.name, v.rating, if (v.name.contains("4k", true) || v.name.contains("uhd", true)) "4K" else "", {
                                detail = v
                                seasons = emptyMap()
                                if (kind == "series") scope.launchIo(sub, v) { seasons = it }
                            })
                        }
                    }
                    // right edge scroll circles + page counter (KDmax)
                    Column(Modifier.align(Alignment.CenterEnd).padding(end = 6.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        Box(Modifier.size(36.dp).clip(CircleShape).background(Color.Black.copy(0.55f)).border(1.dp, Color.White.copy(0.25f), CircleShape).clickable { scope.launch { gridState.animateScrollToItem(0) } }, contentAlignment = Alignment.Center) {
                            Icon(Icons.Filled.KeyboardArrowUp, null, tint = Color.White, modifier = Modifier.size(16.dp))
                        }
                        Spacer(Modifier.height(6.dp))
                        Box(Modifier.clip(RoundedCornerShape(6.dp)).background(Color.Black.copy(0.6f)).padding(horizontal = 6.dp, vertical = 2.dp)) {
                            Text("${(gridState.firstVisibleItemIndex / 20) + 1}/$pages", color = Color.White, fontSize = 9.sp)
                        }
                        Spacer(Modifier.height(6.dp))
                        Box(Modifier.size(36.dp).clip(CircleShape).background(Color.Black.copy(0.55f)).border(1.dp, Color.White.copy(0.25f), CircleShape).clickable { scope.launch { gridState.scrollToItem(items.size) } }, contentAlignment = Alignment.Center) {
                            Icon(Icons.Filled.KeyboardArrowDown, null, tint = Color.White, modifier = Modifier.size(16.dp))
                        }
                    }
                }
                if (wide) {
                    Row(Modifier.fillMaxWidth().background(Color.Black.copy(0.72f)).padding(horizontal = 10.dp, vertical = 6.dp), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                        KeyPill("←", stringResource(R.string.key_cats))
                        KeyPill("→", stringResource(R.string.key_items))
                        KeyPill("OK", stringResource(R.string.key_open))
                        KeyPill("Retour", stringResource(R.string.key_back))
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

private fun sortLabel(s: String) = when (s) {
    "year" -> "Année"
    "rating" -> "★ Note"
    "name" -> "A-Z"
    else -> "Nouveautés"
}

// ================= SEARCH / RADIO / DOWNLOADS =================
@Composable
fun SearchScreen(ctx: Context) {
    val sub = remember { Store.activeSub(ctx) }
    var q by remember { mutableStateOf("") }
    Column(Modifier.fillMaxSize().padding(16.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            SearchPill(q, { q = it }, stringResource(R.string.search_hint), Modifier.weight(1f))
            Spacer(Modifier.width(8.dp))
            voiceMic(ctx) { q = it }
        }
        Spacer(Modifier.height(12.dp))
        if (sub == null || q.length < 2) {
            Text(stringResource(R.string.search_hint), color = Color2())
        } else {
            val chs = Store.channels(ctx, sub.id, "live").filter { it.name.contains(q, true) }.take(15)
            val mvs = Store.vods(ctx, sub.id, "movie").filter { it.name.contains(q, true) }.take(15)
            val srs = Store.vods(ctx, sub.id, "series").filter { it.name.contains(q, true) }.take(15)
            Column(Modifier.verticalScroll(rememberScrollState())) {
                KdSection(stringResource(R.string.nav_live))
                chs.forEach { ch ->
                    Row(Modifier.fillMaxWidth().clickable { playChannel(ctx, sub, ch) }.padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text(ch.name, color = Color.White, fontSize = 13.sp, modifier = Modifier.weight(1f), maxLines = 1)
                        QBadge(ch.quality)
                        Spacer(Modifier.width(6.dp))
                        Icon(Icons.Filled.PlayArrow, null, tint = Gold, modifier = Modifier.size(16.dp))
                    }
                }
                KdSection(stringResource(R.string.nav_movies))
                LazyRow { items(mvs) { m -> PosterKd(m.poster, m.name, m.rating, "", { playVod(ctx, sub, m, m.directUrl.ifBlank { Xtream.movieUrl(sub, m.id, m.container) }, "movie", m.id, m.name) }); Spacer(Modifier.width(10.dp)) } }
                KdSection(stringResource(R.string.nav_series))
                LazyRow { items(srs) { m -> PosterKd(m.poster, m.name, m.rating, "", { }) ; Spacer(Modifier.width(10.dp)) } }
                Spacer(Modifier.height(20.dp))
            }
        }
    }
}

@Composable
fun RadioScreen(ctx: Context) {
    val sub = remember { Store.activeSub(ctx) }
    val radios = remember(sub) { if (sub != null) Store.channels(ctx, sub.id, "radio") else emptyList<Channel>() }
    if (sub == null) {
        Text(stringResource(R.string.no_subs), color = Color2(), modifier = Modifier.padding(24.dp))
        return
    }
    LazyColumn(Modifier.padding(14.dp)) {
        item { KdSection(stringResource(R.string.nav_radio)) }
        items(radios) { r ->
            Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).background(SurfaceC).clickable { playChannel(ctx, sub, r) }.padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(40.dp).clip(RoundedCornerShape(8.dp)).background(Color.Black.copy(0.4f))) { AsyncImage(model = r.icon, contentDescription = null, modifier = Modifier.fillMaxSize()) }
                Spacer(Modifier.width(10.dp))
                Text(r.name, color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f), maxLines = 1)
                Icon(Icons.Filled.PlayArrow, null, tint = Gold, modifier = Modifier.size(18.dp))
            }
            Spacer(Modifier.height(6.dp))
        }
    }
}

@Composable
fun DownloadsScreen(ctx: Context) {
    val sub = remember { Store.activeSub(ctx) }
    val hist = remember { Store.history(ctx) }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        KdSection(stringResource(R.string.nav_dl))
        Text(stringResource(R.string.legal), color = Color2(), fontSize = 11.sp)
        Spacer(Modifier.height(12.dp))
        KdSection(stringResource(R.string.resume))
        if (sub == null) {
            Text(stringResource(R.string.no_subs), color = Color2())
        } else {
            hist.take(20).forEach { h ->
                Row(Modifier.fillMaxWidth().clickable { resumeEntry(ctx, sub, h.type, h.id, h.name, h.pos, h.url) }.padding(vertical = 6.dp)) {
                    Text(h.name, color = Color.White.copy(0.85f), fontSize = 13.sp, modifier = Modifier.weight(1f), maxLines = 1)
                    if (h.pos > 0) Text("${h.pos / 1000}s", color = Gold, fontSize = 11.sp)
                }
            }
        }
        Spacer(Modifier.height(20.dp))
    }
}

private fun CoroutineScope.launchIo(sub: Sub, v: Vod, done: (Map<Int, List<Episode>>) -> Unit) {
    launch(Dispatchers.IO) {
        val eps = Xtream.seriesEpisodes(sub, v.id)
        withContext(Dispatchers.Main) { done(eps) }
    }
}
