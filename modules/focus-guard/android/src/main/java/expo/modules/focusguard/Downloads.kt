package expo.modules.focusguard

import android.content.Context
import android.net.Uri
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/** Languages and sounds, saved in the app's private storage. A file is kept only if its SHA-256 matches the list. */
object Downloads {
    private const val MAX_BYTES = 5_000_000L
    private val NAMES = mapOf("languages" to Regex("[A-Za-z-]{2,8}\\.json"), "sounds" to Regex("[a-z]{2,12}\\.wav"))

    private fun dir(c: Context, kind: String) = File(c.filesDir, "packs/$kind")

    fun download(c: Context, json: String): String {
        val o = JSONObject(json)
        val kind = o.getString("kind")
        val name = o.getString("name")
        val url = URL(o.getString("url"))
        if (NAMES[kind]?.matches(name) != true) throw IOException("Unknown file.")
        if (url.protocol != "https") throw IOException("Downloads need https.")
        val folder = dir(c, kind).apply { mkdirs() }
        val part = File(folder, "$name.part")
        val digest = MessageDigest.getInstance("SHA-256")
        var curUrl = url
        var con: HttpURLConnection? = null
        try {
            var hops = 0
            while (true) {
                if (curUrl.protocol != "https") throw IOException("Downloads need https.")
                val c = curUrl.openConnection() as HttpURLConnection
                c.instanceFollowRedirects = false
                c.connectTimeout = 15000; c.readTimeout = 20000
                val code = c.responseCode
                if (code in 300..399) {
                    val loc = c.getHeaderField("Location") ?: run { c.disconnect(); throw IOException("Bad redirect.") }
                    c.disconnect()
                    curUrl = URL(curUrl, loc)
                    if (++hops > 6) throw IOException("Too many redirects.")
                    continue
                }
                con = c
                if (code != 200) throw IOException("The download server answered $code.")
                break
            }
            var total = 0L
            con!!.inputStream.use { input ->
                part.outputStream().use { out ->
                    val buf = ByteArray(1 shl 16)
                    while (true) {
                        val n = input.read(buf)
                        if (n < 0) break
                        total += n
                        if (total > MAX_BYTES) throw IOException("The file is too large.")
                        digest.update(buf, 0, n); out.write(buf, 0, n)
                    }
                }
            }
            val sha = digest.digest().joinToString("") { "%02x".format(it) }
            if (!sha.equals(o.getString("sha256"), ignoreCase = true)) throw IOException("The file did not match its checksum.")
            val target = File(folder, name)
            target.delete()
            if (!part.renameTo(target)) throw IOException("The file could not be saved.")
        } finally {
            part.delete()
            con?.disconnect()
        }
        return ""
    }

    fun language(c: Context, code: String): String {
        val f = File(dir(c, "languages"), "$code.json")
        return if (NAMES.getValue("languages").matches(f.name) && f.isFile) f.readText() else ""
    }

    fun sound(c: Context, name: String): String {
        val f = File(dir(c, "sounds"), "$name.wav")
        return if (NAMES.getValue("sounds").matches(f.name) && f.isFile) Uri.fromFile(f).toString() else ""
    }

    fun installed(c: Context): String {
        val o = JSONObject()
        for ((kind, rule) in NAMES) {
            val names = dir(c, kind).list()?.filter { rule.matches(it) }?.map { it.substringBeforeLast('.') }?.sorted() ?: emptyList()
            o.put(kind, JSONArray(names))
        }
        return o.toString()
    }

    fun remove(c: Context, kind: String) { if (kind in NAMES) dir(c, kind).deleteRecursively() }
}
