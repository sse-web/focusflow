package sse.focusflow.app.ui

import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.unit.dp
import org.json.JSONArray
import org.json.JSONObject

/** Subject tags. A snapshot list, so any screen that reads it updates when a tag is added. */
object TagStore {
    val list = mutableStateListOf(
        "General" to Color(0xFF6B7280), "Math" to Color(0xFF4F46E5),
        "Physics" to Color(0xFF0891B2), "Coding" to Color(0xFF059669)
    )
    private var prefs: android.content.SharedPreferences? = null

    fun init(c: Context) {
        prefs = c.getSharedPreferences("tags", Context.MODE_PRIVATE)
        runCatching {
            val a = JSONArray(prefs!!.getString("list", null))
            val loaded = (0 until a.length()).map { a.getJSONObject(it).let { o -> o.getString("n") to Color(o.getInt("c")) } }
            if (loaded.isNotEmpty()) { list.clear(); list.addAll(loaded) }
        }
    }

    fun add(name: String, color: Color) {
        val n = name.trim().take(20)
        if (n.isEmpty() || list.any { it.first.equals(n, true) }) return
        list.add(n to color)
        prefs?.edit()?.putString("list", JSONArray().also { a -> list.forEach { a.put(JSONObject().put("n", it.first).put("c", it.second.toArgb())) } }.toString())?.apply()
    }
}

private val PALETTE = listOf(0xFFE11D48, 0xFFF59E0B, 0xFF84CC16, 0xFF14B8A6, 0xFF3B82F6, 0xFF8B5CF6, 0xFFEC4899, 0xFF78716C).map { Color(it) }

@Composable
fun NewTagDialog(onDismiss: () -> Unit, onCreate: (String) -> Unit) {
    var name by remember { mutableStateOf("") }
    var color by remember { mutableStateOf(PALETTE[0]) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("New subject") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                OutlinedTextField(name, { name = it }, label = { Text("Name") }, singleLine = true)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    PALETTE.forEach { c ->
                        Box(Modifier.size(if (c == color) 34.dp else 28.dp).background(c, CircleShape).clickable { color = c })
                    }
                }
            }
        },
        confirmButton = { TextButton({ TagStore.add(name, color); onCreate(name.trim().take(20)) }, enabled = name.isNotBlank()) { Text("Add") } },
        dismissButton = { TextButton(onDismiss) { Text("Cancel") } }
    )
}
