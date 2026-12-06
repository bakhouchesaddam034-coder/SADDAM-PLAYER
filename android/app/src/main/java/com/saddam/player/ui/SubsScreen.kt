package com.saddam.player.ui

import android.content.Context
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.saddam.player.R
import com.saddam.player.data.Store
import com.saddam.player.data.Sub
import com.saddam.player.data.Xtream
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
fun SubsScreen(ctx: Context) {
    var subs by remember { mutableStateOf<List<Sub>>(Store.subs(ctx)) }
    var showAdd by remember { mutableStateOf(false) }
    var editing by remember { mutableStateOf<Sub?>(null) }
    var busy by remember { mutableStateOf("") }
    var msg by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()

    Column(Modifier.fillMaxSize().padding(16.dp)) {
        Row(verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
            Text(stringResource(R.string.nav_subs), color = Gold, fontSize = 22.sp, fontWeight = FontWeight.Black)
            Spacer(Modifier.weight(1f))
            Button(onClick = { editing = null; showAdd = true }, shape = androidx.compose.foundation.shape.RoundedCornerShape(10.dp), modifier = Modifier.height(42.dp)) {
                Text(stringResource(R.string.add_sub), maxLines = 1, fontSize = 13.sp)
            }
        }
        Text(stringResource(R.string.legal), fontSize = 11.sp, color = Color2())
        if (msg.isNotBlank()) Text(msg, color = Gold, fontSize = 12.sp, modifier = Modifier.padding(top = 6.dp))
        Spacer(Modifier.height(10.dp))
        if (subs.isEmpty()) Empty(stringResource(R.string.no_subs))
        LazyColumn {
            items(subs) { s ->
                Card(Modifier.fillMaxWidth().padding(vertical = 6.dp), colors = CardDefaults.cardColors(containerColor = SurfaceC)) {
                    Column(Modifier.padding(14.dp)) {
                        Row(verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
                            Text(s.name, fontWeight = FontWeight.Black, modifier = Modifier.weight(1f))
                            if (s.active) Text("●", color = Gold)
                        }
                        Text("${s.type} — ${s.baseUrl.ifBlank { s.playlistUrl }}", fontSize = 11.sp, color = Color2())
                        Spacer(Modifier.height(8.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            if (!s.active) OutlinedButton(onClick = {
                                subs = Store.subs(ctx).onEach { it.active = it.id == s.id }.also { Store.saveSubs(ctx, it) }
                                subs = Store.subs(ctx)
                            }) { Text("✓") }
                            Button(onClick = {
                                busy = "test${s.id}"
                                scope.launch {
                                    val ok = Xtream.test(s)
                                    msg = ctx.getString(if (ok) R.string.ok_net else R.string.error_net)
                                    busy = ""
                                }
                            }, enabled = busy.isEmpty()) { Text(stringResource(R.string.test)) }
                            Button(onClick = {
                                busy = "sync${s.id}"
                                scope.launch {
                                    val r = withContext(Dispatchers.IO) { runCatching { Xtream.sync(ctx, s) } }
                                    msg = r.getOrNull()?.let { "${it.first} ch / ${it.second} vod" } ?: ctx.getString(R.string.error_net)
                                    busy = ""
                                }
                            }, enabled = busy.isEmpty()) { Text(stringResource(R.string.sync)) }
                            OutlinedButton(onClick = { editing = s; showAdd = true }) { Text("✎") }
                            OutlinedButton(onClick = {
                                subs = Store.subs(ctx).filterNot { it.id == s.id }.also { Store.saveSubs(ctx, it) }
                            }) { Text(stringResource(R.string.delete)) }
                        }
                        if (busy == "test${s.id}" || busy == "sync${s.id}") LinearProgressIndicator(Modifier.fillMaxWidth().padding(top = 8.dp))
                    }
                }
            }
        }
    }

    if (showAdd) {
        val e = editing
        var name by remember(e) { mutableStateOf(e?.name ?: "") }
        var type by remember(e) { mutableStateOf(e?.type ?: "xtream") }
        var baseUrl by remember(e) { mutableStateOf(e?.baseUrl ?: "") }
        var user by remember(e) { mutableStateOf(e?.user ?: "") }
        var pass by remember(e) { mutableStateOf(e?.pass ?: "") }
        var playlist by remember(e) { mutableStateOf(e?.playlistUrl ?: "") }
        AlertDialog(
            onDismissRequest = { showAdd = false },
            title = { Text(stringResource(R.string.add_sub)) },
            text = {
                Column {
                    OutlinedTextField(name, { name = it }, label = { Text(stringResource(R.string.sub_name)) }, singleLine = true)
                    Row {
                        FilterChip(type == "xtream", { type = "xtream" }, { Text("Xtream") })
                        Spacer(Modifier.width(6.dp))
                        FilterChip(type == "m3u", { type = "m3u" }, { Text("M3U") })
                    }
                    if (type == "xtream") {
                        OutlinedTextField(baseUrl, { baseUrl = it }, label = { Text(stringResource(R.string.server)) }, singleLine = true)
                        OutlinedTextField(user, { user = it }, label = { Text(stringResource(R.string.user)) }, singleLine = true)
                        OutlinedTextField(pass, { pass = it }, label = { Text(stringResource(R.string.pass)) }, singleLine = true)
                    } else {
                        OutlinedTextField(playlist, { playlist = it }, label = { Text(stringResource(R.string.playlist)) }, singleLine = true)
                    }
                }
            },
            confirmButton = {
                Button(onClick = {
                    val list = Store.subs(ctx).toMutableList()
                    if (e != null) {
                        val t = list.first { it.id == e.id }
                        t.name = name; t.type = type; t.baseUrl = baseUrl; t.user = user; t.pass = pass; t.playlistUrl = playlist
                    } else {
                        list += Sub(System.currentTimeMillis() % 100000, name.ifBlank { type }, type, baseUrl, user, pass, playlist, list.none { it.active })
                    }
                    Store.saveSubs(ctx, list)
                    subs = Store.subs(ctx)
                    showAdd = false
                }) { Text(stringResource(R.string.save)) }
            },
            dismissButton = { TextButton(onClick = { showAdd = false }) { Text(stringResource(R.string.cancel)) } }
        )
    }
}
