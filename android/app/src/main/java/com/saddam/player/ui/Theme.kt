package com.saddam.player.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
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
fun Starry(modifier: Modifier = Modifier, content: @Composable () -> Unit = {}) {
    Box(modifier.background(Color(0xFF0B1230))) {
        Canvas(Modifier.fillMaxSize()) {
            val rnd = java.util.Random(42)
            repeat(110) {
                val x = rnd.nextFloat() * size.width
                val y = rnd.nextFloat() * size.height
                val r = rnd.nextFloat() * 1.7f + 0.4f
                drawCircle(Color.White.copy(alpha = 0.2f + rnd.nextFloat() * 0.55f), r, Offset(x, y))
            }
        }
        content()
    }
}

data class RailItem(val id: String, val icon: ImageVector, val label: String)

@Composable
fun KdRail(items: List<RailItem>, current: String, onSelect: (String) -> Unit) {
    Column(
        Modifier
            .width(86.dp)
            .fillMaxHeight()
            .background(androidx.compose.ui.graphics.Brush.verticalGradient(listOf(Color(0xFF23304D), Color(0xFF0B1230))))
    ) {
        Box(Modifier.fillMaxWidth().height(4.dp).background(Gold))
        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(top = 10.dp)) {
            Box(Modifier.size(50.dp).background(Gold, CircleShape), contentAlignment = Alignment.Center) {
                Icon(Icons.Filled.PlayArrow, null, tint = Color.Black, modifier = Modifier.size(28.dp))
            }
            Spacer(Modifier.height(3.dp))
            Box(Modifier.clip(RoundedCornerShape(4.dp)).background(Gold).padding(horizontal = 6.dp, vertical = 1.dp)) {
                Text("SADDAM", color = Color.Black, fontSize = 7.sp, fontWeight = FontWeight.Black)
            }
        }
        Spacer(Modifier.height(10.dp))
        items.forEach { it ->
            val sel = it.id == current
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier
                    .padding(horizontal = 10.dp, vertical = 5.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(if (sel) Color(0xFFCBD3E1).copy(alpha = 0.9f) else Color.Transparent)
                    .then(if (sel) Modifier.border(1.5.dp, Gold, RoundedCornerShape(14.dp)) else Modifier)
                    .clickable { onSelect(it.id) }
                    .padding(vertical = 8.dp)
            ) {
                Icon(it.icon, it.label, tint = if (sel) Color.Black else Color.White, modifier = Modifier.size(24.dp))
                Spacer(Modifier.height(3.dp))
                Text(it.label, fontSize = 9.sp, maxLines = 1, color = if (sel) Color.Black else Color.White.copy(0.85f), fontWeight = if (sel) FontWeight.Black else FontWeight.Medium)
            }
        }
    }
}

@Composable
fun KeyPill(key: String, label: String) {
    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.background(Color.Black.copy(0.72f), RoundedCornerShape(8.dp)).padding(horizontal = 8.dp, vertical = 5.dp)) {
        Box(Modifier.background(Color(0xFF3A4356), RoundedCornerShape(5.dp)).padding(horizontal = 6.dp, vertical = 2.dp)) {
            Text(key, color = Color.White, fontSize = 9.sp, fontWeight = FontWeight.Bold)
        }
        Spacer(Modifier.width(5.dp))
        Text(label, color = Color.White.copy(0.85f), fontSize = 10.sp)
    }
}

@Composable
fun SearchPill(value: String, onChange: (String) -> Unit, hint: String, modifier: Modifier = Modifier) {
    OutlinedTextField(
        value = value,
        onValueChange = onChange,
        placeholder = { Text(hint, color = Color.White.copy(0.4f), fontSize = 13.sp) },
        leadingIcon = { Icon(Icons.Filled.Search, null, tint = Gold, modifier = Modifier.size(16.dp)) },
        singleLine = true,
        shape = RoundedCornerShape(50),
        colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = Gold,
            unfocusedBorderColor = Gold.copy(alpha = 0.55f),
            focusedContainerColor = Color.Black.copy(alpha = 0.4f),
            unfocusedContainerColor = Color.Black.copy(alpha = 0.4f),
            focusedTextColor = Color.White,
            unfocusedTextColor = Color.White,
            cursorColor = Gold
        ),
        modifier = modifier
    )
}

@Composable
fun MicGold(onClick: () -> Unit) {
    Box(
        Modifier
            .size(44.dp)
            .clip(CircleShape)
            .background(Color.Black.copy(0.45f))
            .border(1.5.dp, Gold, CircleShape)
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) { Icon(Icons.Filled.Mic, null, tint = Gold, modifier = Modifier.size(18.dp)) }
}

@Composable
fun CircleIconBadge(icon: ImageVector, label: String, selected: Boolean, onClick: () -> Unit) {
    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.clickable(onClick = onClick).padding(horizontal = 7.dp)) {
        Box(
            Modifier
                .size(58.dp)
                .clip(CircleShape)
                .background(Color(0xFF141C33))
                .border(width = 2.dp, color = if (selected) Gold else Gold.copy(alpha = 0.55f), shape = CircleShape),
            contentAlignment = Alignment.Center
        ) { Icon(icon, null, tint = Gold, modifier = Modifier.size(22.dp)) }
        Spacer(Modifier.height(4.dp))
        Text(label, fontSize = 9.sp, color = if (selected) Gold else Color.White.copy(0.8f), maxLines = 1, fontWeight = FontWeight.Bold)
    }
}

@Composable
fun PosterKd(url: String, title: String, rating: String, quality: String, onClick: () -> Unit, modifier: Modifier = Modifier) {
    Column(modifier.clickable(onClick = onClick).width(148.dp)) {
        Box(
            Modifier
                .fillMaxWidth()
                .aspectRatio(2f / 3f)
                .clip(RoundedCornerShape(12.dp))
                .background(SurfaceC)
                .border(1.dp, Color.White.copy(alpha = 0.4f), RoundedCornerShape(12.dp))
        ) {
            AsyncImage(model = url, contentDescription = title, modifier = Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
            if (rating.isNotBlank()) {
                Row(Modifier.align(Alignment.TopStart).padding(6.dp).background(Color.Black.copy(0.65f), RoundedCornerShape(5.dp)).padding(horizontal = 5.dp, vertical = 2.dp)) {
                    Text("★", color = Gold, fontSize = 10.sp)
                    Spacer(Modifier.width(3.dp))
                    Text(rating, color = Gold, fontSize = 10.sp, fontWeight = FontWeight.Black)
                }
            }
            if (quality.isNotBlank()) {
                Box(Modifier.align(Alignment.TopEnd).padding(6.dp).clip(RoundedCornerShape(5.dp)).background(if (quality == "4K") Gold else Cyan).padding(horizontal = 5.dp, vertical = 1.dp)) {
                    Text(quality, color = Color.Black, fontSize = 9.sp, fontWeight = FontWeight.Black)
                }
            }
        }
        Spacer(Modifier.height(5.dp))
        Text(title, color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold, maxLines = 1)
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
