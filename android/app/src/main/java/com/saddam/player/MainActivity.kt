package com.saddam.player

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.LiveTv
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Tv
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.saddam.player.ui.Gold
import com.saddam.player.ui.HomeScreen
import com.saddam.player.ui.LiveScreen
import com.saddam.player.ui.MoviesScreen
import com.saddam.player.ui.SaddamTheme
import com.saddam.player.ui.SeriesScreen
import com.saddam.player.ui.SubsScreen

enum class Screen { Home, Live, Movies, Series, Subs }

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            SaddamTheme {
                var screen by remember { mutableStateOf(Screen.Home) }
                Surface(modifier = Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
                    Row(Modifier.fillMaxSize()) {
                        NavigationRail(
                            containerColor = MaterialTheme.colorScheme.surface,
                            header = {
                                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                    Box(Modifier.size(52.dp).background(Gold, CircleShape), contentAlignment = Alignment.Center) {
                                        Icon(Icons.Filled.PlayArrow, null, tint = Color.Black, modifier = Modifier.size(30.dp))
                                    }
                                    Spacer(Modifier.height(4.dp))
                                    Text("SADDAM", color = Gold, fontSize = 8.sp, fontWeight = FontWeight.Black)
                                    Spacer(Modifier.height(10.dp))
                                }
                            }
                        ) {
                            railItem(screen, Screen.Home, Icons.Filled.Home, stringResource(R.string.nav_home)) { screen = it }
                            railItem(screen, Screen.Live, Icons.Filled.LiveTv, stringResource(R.string.nav_live)) { screen = it }
                            railItem(screen, Screen.Movies, Icons.Filled.Movie, stringResource(R.string.nav_movies)) { screen = it }
                            railItem(screen, Screen.Series, Icons.Filled.Tv, stringResource(R.string.nav_series)) { screen = it }
                            railItem(screen, Screen.Subs, Icons.Filled.Settings, stringResource(R.string.nav_subs)) { screen = it }
                        }
                        Box(Modifier.fillMaxSize()) {
                            when (screen) {
                                Screen.Home -> HomeScreen(this@MainActivity) { screen = it }
                                Screen.Live -> LiveScreen(this@MainActivity)
                                Screen.Movies -> MoviesScreen(this@MainActivity)
                                Screen.Series -> SeriesScreen(this@MainActivity)
                                Screen.Subs -> SubsScreen(this@MainActivity)
                            }
                        }
                    }
                }
            }
        }
    }

    @Composable
    private fun railItem(current: Screen, target: Screen, icon: ImageVector, label: String, set: (Screen) -> Unit) {
        NavigationRailItem(
            selected = current == target,
            onClick = { set(target) },
            icon = { Icon(icon, contentDescription = label) },
            label = { Text(label, style = MaterialTheme.typography.labelSmall, maxLines = 1) },
            alwaysShowLabel = true,
            colors = NavigationRailItemDefaults.colors(
                selectedIconColor = Color.Black,
                selectedTextColor = Color.Black,
                indicatorColor = Gold,
                unselectedIconColor = Color.White,
                unselectedTextColor = Color.White.copy(alpha = 0.72f)
            )
        )
    }
}
