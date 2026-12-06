package com.saddam.player.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

object Xtream {
    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(60, TimeUnit.SECONDS)
        .followRedirects(true)
        .build()

    private fun base(sub: Sub) = sub.baseUrl.trim().removeSuffix("/")

    suspend fun api(sub: Sub, action: String, vararg extra: Pair<String, String>): String =
        withContext(Dispatchers.IO) {
            val url = base(sub).toHttpUrlOrNull() ?: return@withContext ""
            val b = url.newBuilder()
                .addPathSegment("player_api.php")
                .addQueryParameter("username", sub.user)
                .addQueryParameter("password", sub.pass)
            if (action.isNotEmpty()) b.addQueryParameter("action", action)
            extra.forEach { b.addQueryParameter(it.first, it.second) }
            val req = Request.Builder().url(b.build()).header("User-Agent", "SaddamPlayerAndroid/1.0").build()
            client.newCall(req).execute().use { it.body?.string() ?: "" }
        }

    suspend fun raw(url: String): String = withContext(Dispatchers.IO) {
        val req = Request.Builder().url(url).header("User-Agent", "SaddamPlayerAndroid/1.0").build()
        client.newCall(req).execute().use { it.body?.string() ?: "" }
    }

    suspend fun test(sub: Sub): Boolean = try {
        if (sub.type == "m3u") {
            val t = raw(sub.playlistUrl.ifBlank { sub.baseUrl })
            t.startsWith("#EXTM3U")
        } else {
            val t = api(sub, "")
            val o = JSONObject(t)
            o.optJSONObject("user_info") != null
        }
    } catch (_: Exception) {
        false
    }

    fun liveUrl(sub: Sub, streamId: String, ext: String = "m3u8") =
        "${base(sub)}/live/${enc(sub.user)}/${enc(sub.pass)}/$streamId.$ext"

    fun movieUrl(sub: Sub, id: String, container: String) =
        "${base(sub)}/movie/${enc(sub.user)}/${enc(sub.pass)}/$id.${container.ifBlank { "mp4" }}"

    fun seriesUrl(sub: Sub, id: String, container: String) =
        "${base(sub)}/series/${enc(sub.user)}/${enc(sub.pass)}/$id.${container.ifBlank { "mp4" }}"

    private fun enc(s: String) = java.net.URLEncoder.encode(s, "UTF-8")

    fun qualityOf(name: String): String {
        val n = name.uppercase()
        return when {
            n.contains("4K") || n.contains("UHD") -> "4K"
            n.contains("FHD") || n.contains("1080") -> "FHD"
            n.contains("HD") || n.contains("720") -> "HD"
            else -> ""
        }
    }

    // ---- M3U parsing ----
    data class M3uEntry(val name: String, val icon: String, val group: String, val url: String)

    fun parseM3U(text: String): List<M3uEntry> {
        val out = mutableListOf<M3uEntry>()
        var name = ""; var icon = ""; var group = ""
        for (rawLine in text.lineSequence()) {
            val line = rawLine.trim()
            if (line.startsWith("#EXTINF")) {
                val logo = Regex("tvg-logo=\"([^\"]*)\"").find(line)?.groupValues?.get(1) ?: ""
                val grp = Regex("group-title=\"([^\"]*)\"").find(line)?.groupValues?.get(1) ?: ""
                name = line.substringAfterLast(',', line).trim()
                icon = logo; group = grp
            } else if (line.isNotEmpty() && !line.startsWith("#")) {
                out += M3uEntry(name.ifBlank { line.take(60) }, icon, group.ifBlank { "—" }, line)
                name = ""; icon = ""; group = ""
            }
        }
        return out
    }

    // ---- sync into local cache ----
    suspend fun sync(ctx: android.content.Context, sub: Sub): Pair<Int, Int> {
        val cats = JSONArray()
        val channels = JSONArray()
        val vods = JSONArray()
        if (sub.type == "xtream") {
            val liveC = JSONArray(api(sub, "get_live_categories").ifBlank { "[]" })
            val vodC = JSONArray(api(sub, "get_vod_categories").ifBlank { "[]" })
            val serC = JSONArray(api(sub, "get_series_categories").ifBlank { "[]" })
            for (i in 0 until liveC.length()) cats.put(JSONObject().put("id", liveC.getJSONObject(i).optString("category_id")).put("name", liveC.getJSONObject(i).optString("category_name")).put("kind", "live"))
            for (i in 0 until vodC.length()) cats.put(JSONObject().put("id", vodC.getJSONObject(i).optString("category_id")).put("name", vodC.getJSONObject(i).optString("category_name")).put("kind", "movie"))
            for (i in 0 until serC.length()) cats.put(JSONObject().put("id", serC.getJSONObject(i).optString("category_id")).put("name", serC.getJSONObject(i).optString("category_name")).put("kind", "series"))

            val live = JSONArray(api(sub, "get_live_streams").ifBlank { "[]" })
            for (i in 0 until live.length()) {
                val o = live.getJSONObject(i)
                val name = o.optString("name")
                val kind = if (name.contains("radio", true)) "radio" else "live"
                channels.put(
                    JSONObject().put("id", o.optString("stream_id")).put("name", name)
                        .put("icon", o.optString("stream_icon")).put("catId", o.optString("category_id"))
                        .put("quality", qualityOf(name)).put("epgId", o.optString("epg_channel_id"))
                        .put("archive", o.optInt("tv_archive", 0) == 1).put("kind", kind)
                )
            }
            val vod = JSONArray(api(sub, "get_vod_streams").ifBlank { "[]" })
            for (i in 0 until vod.length()) {
                val o = vod.getJSONObject(i)
                vods.put(
                    JSONObject().put("id", o.optString("stream_id")).put("name", o.optString("name"))
                        .put("poster", o.optString("stream_icon")).put("rating", o.optString("rating_5based"))
                        .put("year", o.optString("year")).put("catId", o.optString("category_id"))
                        .put("kind", "movie").put("container", o.optString("container_extension", "mp4"))
                        .put("plot", o.optString("plot"))
                )
            }
            val ser = JSONArray(api(sub, "get_series").ifBlank { "[]" })
            for (i in 0 until ser.length()) {
                val o = ser.getJSONObject(i)
                vods.put(
                    JSONObject().put("id", o.optString("series_id")).put("name", o.optString("name"))
                        .put("poster", o.optString("cover")).put("rating", o.optString("rating"))
                        .put("year", o.optString("year")).put("catId", o.optString("category_id"))
                        .put("kind", "series").put("container", "").put("plot", o.optString("plot"))
                )
            }
        } else {
            val entries = parseM3U(raw(sub.playlistUrl.ifBlank { sub.baseUrl }))
            val groups = entries.map { it.group }.distinct()
            groups.forEachIndexed { idx, g ->
                cats.put(JSONObject().put("id", "m$idx").put("name", g).put("kind", "live"))
            }
            entries.forEachIndexed { idx, e ->
                val gid = "m" + groups.indexOf(e.group)
                if (e.url.endsWith(".mp4", true) || e.url.endsWith(".mkv", true))
                    vods.put(JSONObject().put("id", "v$idx").put("name", e.name).put("poster", e.icon).put("rating", "").put("year", "").put("catId", gid).put("kind", "movie").put("container", "").put("plot", "").put("directUrl", e.url))
                else
                    channels.put(JSONObject().put("id", "c$idx").put("name", e.name).put("icon", e.icon).put("catId", gid).put("quality", qualityOf(e.name)).put("epgId", "").put("archive", false).put("kind", "live").put("directUrl", e.url))
            }
        }
        Store.saveJson(ctx, "${sub.id}_cats", cats.toString())
        Store.saveJson(ctx, "${sub.id}_channels", channels.toString())
        Store.saveJson(ctx, "${sub.id}_vods", vods.toString())
        return channels.length() to vods.length()
    }

    data class EpgItem(val title: String, val start: Long, val end: Long)

    suspend fun shortEpg(sub: Sub, streamId: String): List<EpgItem> {
        val out = mutableListOf<EpgItem>()
        if (sub.type != "xtream") return out
        val json = api(sub, "get_short_epg", "stream_id" to streamId, "limit" to "6")
        if (json.isBlank()) return out
        val arr = JSONObject(json).optJSONArray("epg_listings") ?: return out
        for (i in 0 until arr.length()) {
            val o = arr.getJSONObject(i)
            out += EpgItem(
                o.optString("title"),
                o.optLong("start_timestamp"),
                o.optLong("stop_timestamp")
            )
        }
        return out.sortedBy { it.start }
    }

    suspend fun seriesEpisodes(sub: Sub, seriesId: String): Map<Int, List<Episode>> {
        val out = linkedMapOf<Int, List<Episode>>()
        val json = api(sub, "get_series_info", "series_id" to seriesId)
        if (json.isBlank()) return out
        val o = JSONObject(json)
        val eps = o.optJSONObject("episodes") ?: return out
        for (key in eps.keys()) {
            val arr = eps.optJSONArray(key) ?: continue
            val list = mutableListOf<Episode>()
            for (i in 0 until arr.length()) {
                val e = arr.getJSONObject(i)
                list += Episode(
                    e.optString("id"), e.optInt("episode_num", 0), e.optString("title"),
                    seriesUrl(sub, e.optString("id"), e.optString("container_extension", "mp4")),
                    e.optJSONObject("info")?.optString("plot") ?: ""
                )
            }
            out[key.toIntOrNull() ?: 1] = list.sortedBy { it.num }
        }
        return out.toSortedMap()
    }
}
