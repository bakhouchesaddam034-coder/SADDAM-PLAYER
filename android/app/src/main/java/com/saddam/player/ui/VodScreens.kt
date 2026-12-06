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
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextAlign
import coil.compose.AsyncImage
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
    var now by remember { mutableStateOf(System.currentTimeMillis()) }
    LaunchedEffect(Unit) {
        while (true) {
            kotlinx.coroutines.delay(30_000)
            now = System.currentTimeMillis()
        }
    }
    if (sub == null) {
        Column(Modifier.fillMaxSize().padding(20.dp)) {
            Text(stringResource(R.string.no_subs), color = Color2())
            Spacer(Modifier.height(10.dp))
            Button(onClick = { nav(Screen.Subs) }) { Text(stringResource(R.string.add_sub)) }
        }
        return
    }
    val movies = remember(sub) { Store.vods(ctx, sub.id, "movie") }
    val channels = remember(sub) { Store.channels(ctx, sub.id, "live") }
    val featured = movies.firstOrNull { it.poster.isNotBlank() } ?: movies.firstOrNull()
    val clock = remember(now) { java.text.SimpleDateFormat("HH:mm", java.util.Locale.getDefault()).format(java.util.Date(now)) }
    val dateS = remember(now) { java.text.SimpleDateFormat("EEE d MMM", java.util.Locale.getDefault()).format(java.util.Date(now)) }

    LazyColumn(Modifier.fillMaxSize()) {
        item {
            // ---- hero ----
            Box(Modifier.fillMaxWidth().height(330.dp)) {
                AsyncImage(
                    model = featured?.poster.orEmpty(),
                    contentDescription = null,
                    modifier = Modifier.fillMaxSize(),
                    contentScale = androidx.compose.ui.layout.ContentScale.Crop
                )
                Box(Modifier.fillMaxSize().background(androidx.compose.ui.graphics.Brush.verticalGradient(listOf(androidx.compose.ui.graphics.Color.Black.copy(alpha = 0.55f), androidx.compose.ui.graphics.Color.Transparent, Bg))))
                Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(clock, color = Gold, fontSize = 26.sp, fontWeight = FontWeight.Black)
                    Spacer(Modifier.width(10.dp))
                    Text(dateS, color = Color2(), fontSize = 12.sp)
                }
                if (featured != null) {
                    Column(Modifier.align(Alignment.BottomStart).padding(16.dp).fillMaxWidth(0.72f)) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            HeroBadge(stringResource(R.string.featured), Gold)
                            HeroBadge("FILM", Color2())
                            if (featured.rating.isNotBlank()) HeroBadge("★ ${featured.rating}", Gold)
                            if (featured.year.isNotBlank()) HeroBadge(featured.year, Color2())
                            if (featured.name.contains("4K", true)) HeroBadge("4K", Gold)
                        }
                        Spacer(Modifier.height(8.dp))
                        Text(featured.name, color = androidx.compose.ui.graphics.Color.White, fontSize = 30.sp, fontWeight = FontWeight.Black, maxLines = 2)
                        if (featured.plot.isNotBlank()) Text(featured.plot, color = Color2(), fontSize = 12.sp, maxLines = 2)
                        Spacer(Modifier.height(12.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Button(
                                onClick = { playVod(ctx, sub, featured, featured.directUrl.ifBlank { Xtream.movieUrl(sub, featured.id, featured.container) }, "movie", featured.id, featured.name) },
                                colors = ButtonDefaults.buttonColors(containerColor = Gold, contentColor = androidx.compose.ui.graphics.Color.Black),
                                shape = androidx.compose.foundation.shape.RoundedCornerShape(50.dp)
                            ) {
                                Text("▶ " + stringResource(R.string.play), fontWeight = FontWeight.Black)
                            }
                            OutlinedButton(onClick = { nav(Screen.Movies) }, shape = androidx.compose.foundation.shape.RoundedCornerShape(50.dp)) {
                                Text(stringResource(R.string.more_info))
                            }
                        }
                    }
                    AsyncImage(
                        model = featured.poster,
                        contentDescription = null,
                        modifier = Modifier.align(Alignment.BottomEnd).padding(16.dp).width(120.dp).height(170.dp).background(androidx.compose.ui.graphics.Color.White.copy(alpha = 0.1f), androidx.compose.foundation.shape.RoundedCornerShape(10.dp))
                    )
                }
            }
        }
        item { SectionHead(stringResource(R.string.pop_channels)) }
        item {
            LazyRow(contentPadding = PaddingValues(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                items(channels.take(14)) { ch ->
                    Column(
                        Modifier.width(96.dp).clickable { playChannel(ctx, sub, ch) },
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Box(
                            Modifier.size(64.dp).background(androidx.compose.ui.graphics.Color.White.copy(alpha = 0.08f), androidx.compose.foundation.shape.RoundedCornerShape(12.dp)),
                            contentAlignment = Alignment.Center
                        ) {
                            AsyncImage(model = ch.icon, contentDescription = null, modifier = Modifier.fillMaxSize().padding(8.dp))
                        }
                        Spacer(Modifier.height(6.dp))
                        Text(ch.name, fontSize = 10.sp, maxLines = 1, color = Color2(), textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
                    }
                }
            }
        }
        item { SectionHead(stringResource(R.string.pop_movies)) }
        item {
            LazyRow(contentPadding = PaddingValues(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                items(movies.take(14)) { m ->
                    Poster(
                        m.poster, m.name,
                        Modifier.width(110.dp).height(165.dp).clickable {
                            playVod(ctx, sub, m, m.directUrl.ifBlank { Xtream.movieUrl(sub, m.id, m.container) }, "movie", m.id, m.name)
                        }
                    )
                }
            }
        }
        item { Spacer(Modifier.height(24.dp)) }
    }
}

@Composable
private fun HeroBadge(text: String, color: androidx.compose.ui.graphics.Color) {
    Box(
        Modifier.background(color.copy(alpha = 0.16f), androidx.compose.foundation.shape.RoundedCornerShape(6.dp))
            .border(1.dp, color.copy(alpha = 0.6f), androidx.compose.foundation.shape.RoundedCornerShape(6.dp))
            .padding(horizontal = 7.dp, vertical = 2.dp)
    ) { Text(text, color = color, fontSize = 10.sp, fontWeight = FontWeight.Black) }
}

@Composable
private fun SectionHead(text: String) {
    Row(Modifier.padding(start = 16.dp, top = 18.dp, bottom = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.width(4.dp).height(16.dp).background(Gold, androidx.compose.foundation.shape.RoundedCornerShape(2.dp)))
        Spacer(Modifier.width(8.dp))
        Text(text, color = androidx.compose.ui.graphics.Color.White, fontWeight = FontWeight.Black, fontSize = 14.sp)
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
