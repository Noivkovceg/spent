package com.anotherwhy.zero.updates

import android.content.Context
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import androidx.core.content.FileProvider
import com.anotherwhy.zero.BuildConfig
import com.anotherwhy.zero.R
import java.io.File
import java.security.MessageDigest

/** The downloaded versions, in the cache: whose they are, and the way to the phone's installer. */
class UpdateFiles : FileProvider(R.xml.update_paths) {
  internal companion object {
    /** The app on GitHub, and the key it is signed with; anyone can see both in the published file. */
    private const val PUBLISHED_ID = "io.github.noivkovceg.spent"
    private const val PUBLISHED_KEY = "bee728272d980c76b419437fec150d5bddb281524420ef1fe81db61ea46927c7"
    private const val APK = "application/vnd.android.package-archive"

    /** Whether this app is the one on GitHub, so that its next version can be installed over it. */
    fun isPublished(context: Context): Boolean =
        context.packageName == PUBLISHED_ID && signersOf(own(context)) == setOf(PUBLISHED_KEY)

    fun part(context: Context, version: String): File = File(folder(context), "Spent-$version.apk.part")

    fun whole(context: Context, version: String): File = File(folder(context), "Spent-$version.apk")

    /** Keeps only what belongs to [version]. */
    fun keepOnly(context: Context, version: String) {
      folder(context).listFiles()?.filterNot { it.name.startsWith("Spent-$version.apk") }?.forEach { it.delete() }
    }

    /** The file of the version that is running has done its work. */
    fun tidy(context: Context) {
      for (file in listOf(part(context, BuildConfig.VERSION_NAME), whole(context, BuildConfig.VERSION_NAME))) file.delete()
    }

    /** Whether [file] is a newer version of this very app, whole and signed with the same key. The installer checks it all again. */
    fun fits(context: Context, file: File): Boolean {
      val found = context.packageManager.getPackageArchiveInfo(file.path, FLAGS) ?: return false
      val own = own(context)
      val signers = signersOf(found)
      return found.packageName == own.packageName &&
          signers.isNotEmpty() &&
          signers == signersOf(own) &&
          codeOf(found) > codeOf(own)
    }

    /** Hands [file] to the phone's installer, which asks the user. */
    fun install(context: Context, file: File) {
      val uri: Uri = getUriForFile(context, "${context.packageName}.updates", file)
      context.startActivity(
          Intent(Intent.ACTION_VIEW)
              .setDataAndType(uri, APK)
              .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    private fun folder(context: Context): File = File(context.cacheDir, "updates").apply { mkdirs() }

    private fun own(context: Context): PackageInfo = context.packageManager.getPackageInfo(context.packageName, FLAGS)

    // Android 9 reads the signature of a file only when it is asked for the old way too.
    @Suppress("DEPRECATION")
    private val FLAGS =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
          PackageManager.GET_SIGNING_CERTIFICATES or PackageManager.GET_SIGNATURES
        } else {
          PackageManager.GET_SIGNATURES
        }

    @Suppress("DEPRECATION")
    private fun codeOf(info: PackageInfo): Long =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) info.longVersionCode else info.versionCode.toLong()

    /** The SHA-256 of every certificate it is signed with. */
    @Suppress("DEPRECATION")
    private fun signersOf(info: PackageInfo): Set<String> {
      val signing = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) info.signingInfo?.apkContentsSigners else null
      return (signing ?: info.signatures).orEmpty().mapTo(mutableSetOf()) { signature ->
        MessageDigest.getInstance("SHA-256").digest(signature.toByteArray()).joinToString("") { "%02x".format(it) }
      }
    }
  }
}
