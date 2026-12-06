package com.saddam.player.data

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

data class Sub(
    val id: Long,
    var name: String,
    var type: String, // xtream | m3u
    var baseUrl: String,
    var user: String,
    var pass: String,
    var playlistUrl: String,
    var active: Boolean
)

data class Category(val id: String, val name: String, val kind: String)

data class Channel(
    val id: String,
    val name: String,
    val icon: String,
    val catId: String,
    val quality: String,
    val epgId: String,
    val archive: Boolean,
    val kind: String, // live | radio
    val directUrl: String = ""
)

data class Vod(
    val id: String,
    val name: String,
    val poster: String,
    val rating: String,
    val year: String,
    val catId: String,
    val kind: String, // movie | series
    val container: String,
    val plot: String,
    val directUrl: String = ""
)

data class Episode(val id: String, val num: Int, val title: String, val url: String, val plot: String)

data class HistEntry(val type: String, val id: String, val name: String, val pos: Long, val dur: Long, val at: Long, val url: String = "")

object Store {
    private const val PREF = "saddam_player"

    private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE)

    // ---- subscriptions ----
    fun subs(ctx: Context): MutableList<Sub> {
        val out = mutableListOf<Sub>()
        val arr = JSONArray(prefs(ctx).getString("subs", "[]") ?: "[]")
        for (i in 0 until arr.length()) {
            val o = arr.getJSONObject(i)
            out += Sub(
                o.optLong("id"), o.optString("name"), o.optString("type", "xtream"),
                o.optString("baseUrl"), o.optString("user"), o.optString("pass"),
                o.optString("playlistUrl"), o.optBoolean("active")
            )
        }
        return out
    }

    fun saveSubs(ctx: Context, list: List<Sub>) {
        val arr = JSONArray()
        list.forEach {
            arr.put(
                JSONObject().put("id", it.id).put("name", it.name).put("type", it.type)
                    .put("baseUrl", it.baseUrl).put("user", it.user).put("pass", it.pass)
                    .put("playlistUrl", it.playlistUrl).put("active", it.active)
            )
        }
        prefs(ctx).edit().putString("subs", arr.toString()).apply()
    }

    fun activeSub(ctx: Context): Sub? = subs(ctx).firstOrNull { it.active } ?: subs(ctx).firstOrNull()

    // ---- json cache files (synced content) ----
    fun saveJson(ctx: Context, key: String, json: String) {
        File(ctx.filesDir, "cache_$key.json").writeText(json)
    }

    fun loadJson(ctx: Context, key: String): String? =
        try {
            File(ctx.filesDir, "cache_$key.json").readText()
        } catch (_: Exception) {
            null
        }

    fun categories(ctx: Context, subId: Long, kind: String): List<Category> {
        val json = loadJson(ctx, "${subId}_cats") ?: return emptyList()
        val arr = JSONArray(json)
        val out = mutableListOf<Category>()
        for (i in 0 until arr.length()) {
            val o = arr.getJSONObject(i)
            if (o.optString("kind") == kind) out += Category(o.optString("id"), o.optString("name"), kind)
        }
        return out
    }

    fun channels(ctx: Context, subId: Long, kind: String = "live"): List<Channel> {
        val json = loadJson(ctx, "${subId}_channels") ?: return emptyList()
        val arr = JSONArray(json)
        val out = mutableListOf<Channel>()
        for (i in 0 until arr.length()) {
            val o = arr.getJSONObject(i)
            if (o.optString("kind", "live") == kind)
                out += Channel(
                    o.optString("id"), o.optString("name"), o.optString("icon"), o.optString("catId"),
                    o.optString("quality"), o.optString("epgId"), o.optBoolean("archive"), kind,
                    o.optString("directUrl")
                )
        }
        return out
    }

    fun vods(ctx: Context, subId: Long, kind: String): List<Vod> {
        val json = loadJson(ctx, "${subId}_vods") ?: return emptyList()
        val arr = JSONArray(json)
        val out = mutableListOf<Vod>()
        for (i in 0 until arr.length()) {
            val o = arr.getJSONObject(i)
            if (o.optString("kind") == kind)
                out += Vod(
                    o.optString("id"), o.optString("name"), o.optString("poster"), o.optString("rating"),
                    o.optString("year"), o.optString("catId"), kind, o.optString("container"), o.optString("plot"),
                    o.optString("directUrl")
                )
        }
        return out
    }

    // ---- favorites ----
    fun favs(ctx: Context): MutableSet<String> =
        prefs(ctx).getStringSet("favs", emptySet())!!.toMutableSet()

    fun setFav(ctx: Context, key: String, on: Boolean) {
        val s = favs(ctx)
        if (on) s.add(key) else s.remove(key)
        prefs(ctx).edit().putStringSet("favs", s).apply()
    }

    fun isFav(ctx: Context, key: String) = favs(ctx).contains(key)

    // ---- history / resume ----
    fun putHistory(ctx: Context, e: HistEntry) {
        val all = history(ctx).filterNot { it.type == e.type && it.id == e.id }.toMutableList()
        all.add(0, e)
        val arr = JSONArray()
        all.take(100).forEach {
            arr.put(
                JSONObject().put("type", it.type).put("id", it.id).put("name", it.name)
                    .put("pos", it.pos).put("dur", it.dur).put("at", it.at).put("url", it.url)
            )
        }
        prefs(ctx).edit().putString("hist", arr.toString()).apply()
    }

    fun history(ctx: Context): List<HistEntry> {
        val arr = JSONArray(prefs(ctx).getString("hist", "[]") ?: "[]")
        val out = mutableListOf<HistEntry>()
        for (i in 0 until arr.length()) {
            val o = arr.getJSONObject(i)
            out += HistEntry(o.optString("type"), o.optString("id"), o.optString("name"), o.optLong("pos"), o.optLong("dur"), o.optLong("at"), o.optString("url"))
        }
        return out
    }

    fun resumeFor(ctx: Context, type: String, id: String): Long =
        history(ctx).firstOrNull { it.type == type && it.id == id }?.pos ?: 0L

    // ---- player settings ----
    fun maxHeight(ctx: Context): Int = prefs(ctx).getInt("maxHeight", 0) // 0 = auto
    fun setMaxHeight(ctx: Context, h: Int) = prefs(ctx).edit().putInt("maxHeight", h).apply()
    fun autoRetry(ctx: Context): Boolean = prefs(ctx).getBoolean("autoRetry", true)
}
