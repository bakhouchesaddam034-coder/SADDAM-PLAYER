package com.saddam.player

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.LiveTv
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.filled.Radio
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Tv
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import com.saddam.player.ui.DownloadsScreen
import com.saddam.player.ui.HomeScreen
import com.saddam.player.ui.KdRail
import com.saddam.player.ui.LiveScreen
import com.saddam.player.ui.MoviesScreen
import com.saddam.player.ui.RadioScreen
import com.saddam.player.ui.RailItem
import com.saddam.player.ui.SaddamTheme
import com.saddam.player.ui.SearchScreen
import com.saddam.player.ui.SeriesScreen
import com.saddam.player.ui.Starry
import com.saddam.player.ui.SubsScreen

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            SaddamTheme {
                var screen by remember { mutableStateOf("home") }
                val items = listOf(
                    RailItem("search", Icons.Filled.Search, stringResource(R.string.nav_search)),
                    RailItem("home", Icons.Filled.Home, stringResource(R.string.nav_home)),
                    RailItem("live", Icons.Filled.LiveTv, stringResource(R.string.nav_live)),
                    RailItem("movies", Icons.Filled.Movie, stringResource(R.string.nav_movies)),
                    RailItem("series", Icons.Filled.Tv, stringResource(R.string.nav_series)),
                    RailItem("radio", Icons.Filled.Radio, stringResource(R.string.nav_radio)),
                    RailItem("subs", Icons.Filled.Settings, stringResource(R.string.nav_subs)),
                    RailItem("dl", Icons.Filled.Download, stringResource(R.string.nav_dl))
                )
                Starry(Modifier.fillMaxSize()) {
                    Row(Modifier.fillMaxSize()) {
                        KdRail(items, screen) { screen = it }
                        Box(Modifier.fillMaxSize()) {
                            when (screen) {
                                "search" -> SearchScreen(this@MainActivity)
                                "home" -> HomeScreen(this@MainActivity) { s -> screen = s }
                                "live" -> LiveScreen(this@MainActivity)
                                "movies" -> MoviesScreen(this@MainActivity)
                                "series" -> SeriesScreen(this@MainActivity)
                                "radio" -> RadioScreen(this@MainActivity)
                                "subs" -> SubsScreen(this@MainActivity)
                                "dl" -> DownloadsScreen(this@MainActivity)
                            }
                        }
                    }
                }
            }
        }
    }
}
