package com.saddam.player.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage

val Gold = Color(0xFFF7C81E)
val Bg = Color(0xFF0A1120)
val SurfaceC = Color(0xFF101C30)
val Cyan = Color(0xFF38BDF8)

@Composable
fun SaddamTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = Gold,
            onPrimary = Color.Black,
            secondary = Cyan,
            background = Bg,
            surface = SurfaceC,
            onSurface = Color.White,
            onBackground = Color.White
        ),
        content = content
    )
}

@Composable
fun QBadge(q: String) {
    if (q.isBlank()) return
    Box(
        Modifier
            .clip(RoundedCornerShape(6.dp))
            .background(if (q == "4K") Gold.copy(alpha = 0.2f) else Cyan.copy(alpha = 0.15f))
            .padding(horizontal = 6.dp, vertical = 2.dp)
    ) {
        Text(q, color = if (q == "4K") Gold else Cyan, fontSize = 10.sp)
    }
}

@Composable
fun Poster(url: String, name: String, modifier: Modifier = Modifier) {
    Box(modifier.clip(RoundedCornerShape(10.dp)).background(SurfaceC), contentAlignment = Alignment.Center) {
        AsyncImage(
            model = url,
            contentDescription = name,
            modifier = Modifier.fillMaxSize(),
            contentScale = ContentScale.Crop
        )
        Text(
            name,
            color = Color.White.copy(alpha = 0.85f),
            fontSize = 11.sp,
            maxLines = 2,
            modifier = Modifier.align(Alignment.BottomStart).padding(6.dp).fillMaxWidth()
                .background(Color.Black.copy(alpha = 0.55f), RoundedCornerShape(6.dp)).padding(4.dp)
        )
    }
}

@Composable
fun Empty(text: String) {
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Text(text, color = Color.White.copy(alpha = 0.55f))
    }
}

@Composable
fun KdSection(title: String) {
    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(vertical = 6.dp)) {
        Box(Modifier.width(4.dp).height(16.dp).clip(RoundedCornerShape(2.dp)).background(Gold))
        Spacer(Modifier.width(8.dp))
        Text(title, color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Black)
    }
}

@Composable
fun GoldPill(text: String, onClick: () -> Unit) {
    Button(
        onClick = onClick,
        shape = RoundedCornerShape(50),
        colors = ButtonDefaults.buttonColors(containerColor = Gold, contentColor = Color.Black)
    ) { Text(text, fontWeight = FontWeight.Black, maxLines = 1) }
}

@Composable
fun OutlinePill(text: String, onClick: () -> Unit) {
    OutlinedButton(
        onClick = onClick,
        shape = RoundedCornerShape(50),
        colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White)
    ) { Text(text, fontWeight = FontWeight.Bold, maxLines = 1) }
}

@Composable
fun PillTag(text: String, gold: Boolean) {
    Box(
        Modifier
            .clip(RoundedCornerShape(6.dp))
            .background(if (gold) Gold else Color.White.copy(alpha = 0.12f))
            .padding(horizontal = 8.dp, vertical = 3.dp)
    ) {
        Text(text, color = if (gold) Color.Black else Color.White, fontSize = 10.sp, fontWeight = FontWeight.Black)
    }
}

@Composable
fun CircleBadge(label: String, selected: Boolean, onClick: () -> Unit) {
    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.clickable(onClick = onClick).padding(horizontal = 6.dp)) {
        Box(
            Modifier
                .size(58.dp)
                .clip(CircleShape)
                .background(if (selected) Gold.copy(alpha = 0.25f) else Color.White)
                .border(width = 2.dp, color = if (selected) Gold else Color.Transparent, shape = CircleShape),
            contentAlignment = Alignment.Center
        ) {
            Text(label.take(7), color = if (selected) Gold else Color(0xFF111111), fontSize = 9.sp, fontWeight = FontWeight.Black)
        }
        Spacer(Modifier.height(4.dp))
        Text(label, fontSize = 9.sp, color = Color.White.copy(alpha = 0.75f), maxLines = 1)
    }
}
