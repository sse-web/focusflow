package expo.modules.focusguard

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.net.ConnectivityManager
import android.os.Build
import org.apache.commons.compress.compressors.bzip2.BZip2CompressorInputStream
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.EOFException
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.IOException
import java.io.InputStream
import java.io.RandomAccessFile
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/**
 * In-app updates, without the Play Store.
 *
 * The app downloads either a small patch (made with bsdiff from the installed APK to the new one) or the full APK, checks the
 * SHA-256 of every file, rebuilds the new APK from the patch, and gives it to Android's package installer. The patch is applied to
 * the APK file the phone already has, so only the changed bytes are downloaded. Installing an APK with the same package name and
 * signing key keeps all of the app's data.
 */
object Updater {
    class Cancelled : IOException("Cancelled")

    @Volatile private var stage = "idle"
    @Volatile private var done = 0L
    @Volatile private var total = 0L
    @Volatile private var error: String? = null
    @Volatile private var cancelled = false
    @Volatile private var usedPatch = false
    @Volatile private var patchProblem: String? = null
    @Volatile private var downloaded = 0L

    fun progressJson(): String = JSONObject()
        .put("stage", stage).put("done", done).put("total", total).put("error", error ?: JSONObject.NULL)
        .put("usedPatch", usedPatch).put("patchProblem", patchProblem ?: JSONObject.NULL).put("downloaded", downloaded).toString()

    fun cancel() { cancelled = true }

    private fun dir(ctx: Context) = File(ctx.cacheDir, "update").apply { mkdirs() }
    fun readyFile(ctx: Context) = File(dir(ctx), "ready.apk")
    fun clearFiles(ctx: Context) { File(ctx.cacheDir, "update").deleteRecursively(); stage = "idle"; error = null; record(ctx, "", null) }

    // ---------- what is installed ----------
    fun installedInfo(ctx: Context): String {
        val pi = ctx.packageManager.getPackageInfo(ctx.packageName, 0)
        val code = if (Build.VERSION.SDK_INT >= 28) pi.longVersionCode else @Suppress("DEPRECATION") pi.versionCode.toLong()
        return JSONObject().put("versionCode", code).put("versionName", pi.versionName ?: "").put("size", File(ctx.applicationInfo.sourceDir).length()).toString()
    }

    fun installedSha(ctx: Context): String = sha256(File(ctx.applicationInfo.sourceDir))

    fun canInstall(ctx: Context): Boolean = if (Build.VERSION.SDK_INT >= 26) ctx.packageManager.canRequestPackageInstalls() else true

    fun isMetered(ctx: Context): Boolean = try { (ctx.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager).isActiveNetworkMetered } catch (_: Exception) { true }

    fun sha256(f: File): String {
        val md = MessageDigest.getInstance("SHA-256")
        FileInputStream(f).use { ins ->
            val buf = ByteArray(1 shl 16)
            while (true) { val n = ins.read(buf); if (n < 0) break; md.update(buf, 0, n) }
        }
        return md.digest().joinToString("") { "%02x".format(it) }
    }

    // ---------- get the update ready ----------
    /**
     * plan = {"apk": {url,size,sha256}, "patch": {url,size,sha256} or absent, "fromSha256": "..."}
     * Tries the patch first. If anything about it fails, downloads the full APK instead. Returns the path of the ready APK.
     */
    fun prepare(ctx: Context, planJson: String): String {
        cancelled = false; error = null; usedPatch = false; patchProblem = null; downloaded = 0
        try {
            val plan = JSONObject(planJson)
            val apk = plan.getJSONObject("apk")
            val apkSize = apk.getLong("size")
            val wantSha = apk.getString("sha256").lowercase()
            val folder = dir(ctx)
            if (folder.usableSpace < apkSize * 2 + 16L * 1024 * 1024) throw IOException("Not enough free space for the update (about ${(apkSize * 2) / 1048576 + 16} MB needed).")

            val ready = readyFile(ctx)
            if (ready.exists() && ready.length() == apkSize && sha256(ready) == wantSha) { stage = "ready"; return ready.path } // prepared earlier
            ready.delete()

            val patch = plan.optJSONObject("patch")
            var ok = false
            if (patch != null) {
                try {
                    stage = "check"
                    val base = File(ctx.applicationInfo.sourceDir)
                    if (sha256(base) != plan.getString("fromSha256").lowercase()) throw IOException("The installed app is not the version this patch was made for.")
                    val patchFile = File(folder, "update.patch")
                    download(patch.getString("url"), patchFile, patch.getLong("size"), patch.getString("sha256").lowercase(), "download-patch")
                    stage = "patch"; done = 0; total = apkSize
                    val out = File(folder, "patched.apk")
                    bspatch(base, patchFile, out, apkSize)
                    if (sha256(out) != wantSha) { out.delete(); throw IOException("The rebuilt app did not match its checksum.") }
                    ready.delete()
                    if (!out.renameTo(ready)) throw IOException("Could not save the update.")
                    patchFile.delete()
                    usedPatch = true; ok = true
                } catch (e: Cancelled) { throw e }
                catch (e: Exception) { patchProblem = e.message ?: "The patch could not be used." } // fall back to the full download
            }
            if (!ok) download(apk.getString("url"), ready, apkSize, wantSha, "download-full")
            stage = "ready"
            return ready.path
        } catch (e: Cancelled) {
            stage = "idle"; throw e
        } catch (e: Throwable) {
            stage = "error"; error = e.message ?: "The update failed."; throw e
        }
    }

    private fun download(urlStr: String, dest: File, size: Long, sha: String, label: String) {
        stage = label; done = 0; total = size
        if (dest.exists() && dest.length() == size && sha256(dest) == sha) { done = size; return }
        val part = File(dest.path + ".part")
        var have = if (part.exists()) part.length() else 0L
        if (have > size) { part.delete(); have = 0L }
        if (have < size) {
            var attempt = 0
            while (true) {
                try { fetch(urlStr, part, have); break }
                catch (e: Cancelled) { throw e }
                catch (e: IOException) {
                    if (++attempt >= 3) throw e
                    have = if (part.exists()) part.length() else 0L
                    Thread.sleep(1500L * attempt)
                }
            }
        }
        if (part.length() != size) { part.delete(); throw IOException("The downloaded file has the wrong size.") }
        if (sha256(part) != sha) { part.delete(); throw IOException("The downloaded file did not match its checksum.") }
        dest.delete()
        if (!part.renameTo(dest)) throw IOException("Could not save the download.")
    }

    /** Downloads from byte `from`, following redirects by hand so the Range header is kept at every step. */
    private fun fetch(urlStr: String, part: File, from: Long) {
        var url = URL(urlStr)
        var hops = 0
        while (true) {
            val c = url.openConnection() as HttpURLConnection
            try {
                c.instanceFollowRedirects = false
                c.connectTimeout = 15_000; c.readTimeout = 30_000
                c.setRequestProperty("User-Agent", "FocusFlow-Updater/1")
                c.setRequestProperty("Accept-Encoding", "identity")
                if (from > 0) c.setRequestProperty("Range", "bytes=$from-")
                val code = c.responseCode
                if (code in 300..399) {
                    val loc = c.getHeaderField("Location") ?: throw IOException("The server sent a bad redirect.")
                    url = URL(url, loc)
                    if (++hops > 6) throw IOException("Too many redirects.")
                    continue
                }
                if (code == 416) return // nothing left to fetch
                if (code != 200 && code != 206) throw IOException("The server answered HTTP $code.")
                val resume = code == 206 && from > 0
                done = if (resume) from else 0L
                FileOutputStream(part, resume).use { out ->
                    c.inputStream.use { ins ->
                        val buf = ByteArray(1 shl 16)
                        while (true) {
                            if (cancelled) throw Cancelled()
                            val n = ins.read(buf)
                            if (n < 0) break
                            out.write(buf, 0, n); done += n; downloaded += n
                        }
                    }
                }
                return
            } finally { c.disconnect() }
        }
    }

    // ---------- bspatch (BSDIFF40) ----------
    private fun offtin(b: ByteArray, o: Int): Long {
        var y = (b[o + 7].toLong() and 0x7F)
        for (i in 6 downTo 0) y = y * 256 + (b[o + i].toLong() and 0xFF)
        return if ((b[o + 7].toInt() and 0x80) != 0) -y else y
    }

    private fun readFully(ins: InputStream, buf: ByteArray, n: Int = buf.size) {
        var r = 0
        while (r < n) { val k = ins.read(buf, r, n - r); if (k < 0) throw EOFException("The patch ended early."); r += k }
    }

    private class Limited(private val inner: InputStream, private var left: Long) : InputStream() {
        override fun read(): Int { if (left <= 0) return -1; val b = inner.read(); if (b >= 0) left--; return b }
        override fun read(b: ByteArray, off: Int, len: Int): Int {
            if (left <= 0) return -1
            val n = inner.read(b, off, minOf(len.toLong(), left).toInt())
            if (n > 0) left -= n
            return n
        }
        override fun close() = inner.close()
    }

    private fun section(patch: File, offset: Long, length: Long): InputStream {
        val fis = FileInputStream(patch)
        fis.channel.position(offset)
        return BZip2CompressorInputStream(BufferedInputStream(Limited(fis, length), 1 shl 16))
    }

    /** Rebuilds the new file from the old one and a bsdiff patch. The old file is read in place, so memory use stays small. */
    private fun bspatch(old: File, patch: File, out: File, expectedSize: Long) {
        val header = ByteArray(32)
        FileInputStream(patch).use { readFully(it, header) }
        if (String(header, 0, 8, Charsets.US_ASCII) != "BSDIFF40") throw IOException("This is not a valid patch file.")
        val ctrlLen = offtin(header, 8); val diffLen = offtin(header, 16); val newSize = offtin(header, 24)
        if (ctrlLen < 0 || diffLen < 0 || newSize != expectedSize || 32 + ctrlLen + diffLen > patch.length()) throw IOException("The patch does not fit this update.")

        val ctrl = section(patch, 32, ctrlLen)
        val diff = section(patch, 32 + ctrlLen, diffLen)
        val extra = section(patch, 32 + ctrlLen + diffLen, patch.length() - 32 - ctrlLen - diffLen)
        try {
        RandomAccessFile(old, "r").use { raf ->
            val oldSize = raf.length()
            BufferedOutputStream(FileOutputStream(out), 1 shl 16).use { dst ->
                val c = ByteArray(24)
                val chunk = 1 shl 16
                val a = ByteArray(chunk); val b = ByteArray(chunk)
                var oldPos = 0L; var newPos = 0L
                while (newPos < newSize) {
                    readFully(ctrl, c)
                    val x = offtin(c, 0); val y = offtin(c, 8); val z = offtin(c, 16)
                    if (x < 0 || y < 0 || newPos + x + y > newSize) throw IOException("The patch file is damaged.")
                    var left = x
                    while (left > 0) {                       // bytes that are the old bytes plus a correction
                        if (cancelled) throw Cancelled()
                        val n = minOf(left, chunk.toLong()).toInt()
                        readFully(diff, a, n)
                        java.util.Arrays.fill(b, 0, n, 0)
                        val from = maxOf(oldPos, 0L); val to = minOf(oldPos + n, oldSize)
                        if (from < to) { raf.seek(from); raf.readFully(b, (from - oldPos).toInt(), (to - from).toInt()) }
                        for (i in 0 until n) a[i] = (a[i] + b[i]).toByte()
                        dst.write(a, 0, n)
                        left -= n; oldPos += n; newPos += n; done = newPos
                    }
                    var more = y
                    while (more > 0) {                       // bytes that are new
                        val n = minOf(more, chunk.toLong()).toInt()
                        readFully(extra, a, n)
                        dst.write(a, 0, n)
                        more -= n; newPos += n; done = newPos
                    }
                    oldPos += z
                }
            }
        }
        } finally { ctrl.close(); diff.close(); extra.close() } // close the three patch streams even when the patch turns out to be damaged
    }

    // ---------- companion plugins ----------
    @Suppress("DEPRECATION")
    private fun signersOf(info: android.content.pm.PackageInfo?): Array<android.content.pm.Signature>? {
        if (info == null) return null
        return if (Build.VERSION.SDK_INT >= 28) info.signingInfo?.apkContentsSigners else info.signatures
    }

    /** Downloads a plugin APK, checks its SHA-256, package name and signing key, and gives it to Android's installer. */
    @Suppress("DEPRECATION")
    fun installPlugin(ctx: Context, json: String): String {
        val o = JSONObject(json)
        val pkg = o.getString("packageName")
        if (pkg !in Bridge.allowed(ctx.packageName)) throw IOException("This plugin is not available in this edition.")
        cancelled = false; error = null
        val file = File(dir(ctx), "$pkg.apk")
        download(o.getString("url"), file, o.getLong("size"), o.getString("sha256").lowercase(), "download-full")
        val pm = ctx.packageManager
        val flag = if (Build.VERSION.SDK_INT >= 28) android.content.pm.PackageManager.GET_SIGNING_CERTIFICATES else android.content.pm.PackageManager.GET_SIGNATURES
        val apk = pm.getPackageArchiveInfo(file.path, flag)
        val apkSigs = signersOf(apk)
        val mine = signersOf(pm.getPackageInfo(ctx.packageName, flag))
        if (apk?.packageName != pkg || apkSigs.isNullOrEmpty() || mine.isNullOrEmpty() || !apkSigs.contentEquals(mine)) {
            file.delete(); throw IOException("This file is not an official FocusFlow plugin.")
        }
        commit(ctx, file, pkg, true)
        stage = "idle"
        return ""
    }

    // ---------- hand over to Android ----------
    fun install(ctx: Context) {
        val apk = readyFile(ctx)
        if (!apk.exists()) throw IOException("The update is not ready.")
        record(ctx, "installing", null)
        commit(ctx, apk, ctx.packageName, false)
    }

    private fun commit(ctx: Context, apk: File, pkg: String, plugin: Boolean) {
        val installer = ctx.packageManager.packageInstaller
        val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply {
            setAppPackageName(pkg)
            setSize(apk.length())
            if (Build.VERSION.SDK_INT >= 31 && !plugin) setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED)
        }
        val id = installer.createSession(params)
        installer.openSession(id).use { session ->
            FileInputStream(apk).use { ins ->
                session.openWrite("focusflow.apk", 0, apk.length()).use { out ->
                    ins.copyTo(out, 1 shl 16)
                    session.fsync(out)
                }
            }
            val intent = Intent(ctx, UpdateReceiver::class.java).setAction(UpdateReceiver.ACTION).putExtra("plugin", plugin)
            val flags = PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)
            session.commit(PendingIntent.getBroadcast(ctx, id, intent, flags).intentSender)
        }
    }

    // What Android reported about the last install attempt, so the app can show it after a restart.
    fun record(ctx: Context, state: String, message: String?, completedAt: Long = 0L) {
        val ed = ctx.getSharedPreferences("focusflow_update", Context.MODE_PRIVATE).edit()
            .putString("state", state).putString("message", message)
        if (completedAt > 0L) ed.putLong("completedAt", completedAt)
        else if (state.isEmpty() || state == "installing") ed.putLong("completedAt", 0L)
        ed.apply()
    }
    fun onPackageReplaced(ctx: Context) {
        val p = ctx.getSharedPreferences("focusflow_update", Context.MODE_PRIVATE)
        val now = System.currentTimeMillis()
        if (p.getString("state", "") == "installing") {
            File(ctx.cacheDir, "update").deleteRecursively()
            stage = "idle"; error = null
        }
        record(ctx, "success", null, now)
    }
    fun resultJson(ctx: Context): String {
        val p = ctx.getSharedPreferences("focusflow_update", Context.MODE_PRIVATE)
        return JSONObject()
            .put("state", p.getString("state", "") ?: "")
            .put("message", p.getString("message", null) ?: JSONObject.NULL)
            .put("completedAt", p.getLong("completedAt", 0L))
            .toString()
    }
}
