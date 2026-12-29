package com.anotherwhy.zero.bridge

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.ext.SdkExtensions
import android.provider.MediaStore
import androidx.core.content.FileProvider
import com.anotherwhy.zero.backup.BackupFolder
import com.anotherwhy.zero.backup.BackupFormat
import com.anotherwhy.zero.backup.BackupFormatException
import com.anotherwhy.zero.backup.BackupKey
import com.anotherwhy.zero.backup.FolderLostException
import com.anotherwhy.zero.photos.PhotoFiles
import com.anotherwhy.zero.photos.PhotoIntake
import com.anotherwhy.zero.photos.PhotoPack
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableArray
import java.io.File
import java.util.concurrent.Executors
import org.json.JSONArray
import org.json.JSONObject

/**
 * NativePhotos (Spent): the diary's pictures for JS (src/data/photos.ts). They are picked on the phone's
 * own page and taken in its own camera, so the app needs no permission and sees no other picture. File
 * work runs on one background thread, one call after another.
 */
class PhotosModule(context: ReactApplicationContext) : NativePhotosSpec(context), ActivityEventListener {
  private companion object {
    const val PICK = 0x7a71
    const val TAKE = 0x7a72
    const val FOLDER = 0x7a73
  }

  /** What an open page was asked for, until it answers. */
  private class Asked(val promise: Promise, val answer: (Intent?) -> Unit)

  private val worker = Executors.newSingleThreadExecutor()
  private var asked: Asked? = null

  init {
    context.addActivityEventListener(this)
  }

  override fun invalidate() {
    reactApplicationContext.removeActivityEventListener(this)
    worker.shutdown()
    super.invalidate()
  }

  private val app
    get() = reactApplicationContext.applicationContext

  private fun work(promise: Promise, block: () -> Unit) {
    worker.execute {
      try {
        block()
      } catch (e: FolderLostException) {
        promise.reject("folderLost", "photos: ${e.message}", e)
      } catch (e: BackupFormatException) {
        promise.reject(e.code, "photos: ${e.message}", e)
      } catch (e: Exception) {
        // The class and message name the failure; never what is in a picture.
        promise.reject("failed", "photos: ${e.javaClass.simpleName}: ${e.message}", e)
      } catch (e: OutOfMemoryError) {
        promise.reject("failed", "photos: out of memory", e)
      }
    }
  }

  private fun names(array: ReadableArray): List<String> =
      (0 until array.size()).mapNotNull(array::getString).filter(PhotoFiles::isName)

  /** Opens another app's page; `answer` runs with what it gave, null when it was left. */
  private fun ask(promise: Promise, code: Int, intents: List<Intent>, answer: (Intent?) -> Unit) {
    val activity = reactApplicationContext.currentActivity
    if (activity == null || asked != null) {
      promise.reject("failed", "photos: no screen to show the page on")
      return
    }
    asked = Asked(promise, answer)
    for (intent in intents) {
      try {
        activity.startActivityForResult(intent, code)
        return
      } catch (e: ActivityNotFoundException) {
        // The next one is for a phone without this page.
      } catch (e: Exception) {
        asked = null
        promise.reject("failed", "photos: the page did not open: ${e.javaClass.simpleName}", e)
        return
      }
    }
    asked = null
    promise.reject(if (code == TAKE) "noCamera" else "failed", "photos: no app has this page")
  }

  override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
    if (requestCode != PICK && requestCode != TAKE && requestCode != FOLDER) {
      return
    }
    val open = asked ?: return
    asked = null
    open.answer(if (resultCode == Activity.RESULT_OK) data ?: Intent() else null)
  }

  override fun onNewIntent(intent: Intent) = Unit

  /** Takes each in; one that is no picture is counted, and the others are kept. */
  private fun takeIn(sources: List<Uri>): String {
    val intake = PhotoIntake(app)
    val photos = JSONArray()
    var failed = 0
    for (source in sources) {
      try {
        photos.put(intake.add(source).toJson())
      } catch (e: Exception) {
        failed++
      }
    }
    return JSONObject().put("photos", photos).put("failed", failed).toString()
  }

  override fun pick(max: Double, promise: Promise) {
    val most = max.toInt().coerceAtLeast(1)
    val documents =
        Intent(Intent.ACTION_OPEN_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("image/*")
            .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, most > 1)
    val any = Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*")
    // The phone's page of pictures: Android 13, and 11 and 12 with its updates.
    val hasPicker =
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU ||
            (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R &&
                SdkExtensions.getExtensionVersion(Build.VERSION_CODES.R) >= 2)
    val pictures =
        if (hasPicker) {
          val intent = Intent(MediaStore.ACTION_PICK_IMAGES).setType("image/*")
          val limit = minOf(most, MediaStore.getPickImagesMaxLimit())
          // It takes no "up to one".
          listOf(if (limit > 1) intent.putExtra(MediaStore.EXTRA_PICK_IMAGES_MAX, limit) else intent)
        } else {
          emptyList()
        }
    ask(promise, PICK, pictures + documents + any) { data ->
      val clip = data?.clipData
      val sources =
          if (clip != null) (0 until clip.itemCount).mapNotNull { clip.getItemAt(it).uri } else listOfNotNull(data?.data)
      work(promise) { promise.resolve(takeIn(sources.take(most))) }
    }
  }

  override fun take(promise: Promise) {
    val folder = File(app.cacheDir, "camera").apply { mkdirs() }
    // One at a time: what an earlier one left was taken in, or given up.
    folder.listFiles()?.forEach { it.delete() }
    val file = File(folder, PhotoFiles.newName())
    val uri = FileProvider.getUriForFile(app, "${app.packageName}.reports", file)
    val camera =
        Intent(MediaStore.ACTION_IMAGE_CAPTURE)
            .putExtra(MediaStore.EXTRA_OUTPUT, uri)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
    camera.clipData = ClipData.newRawUri("", uri)
    ask(promise, TAKE, listOf(camera)) { data ->
      work(promise) {
        promise.resolve(takeIn(if (data != null && file.length() > 0) listOf(Uri.fromFile(file)) else emptyList()))
        file.delete()
      }
    }
  }

  override fun share(names: ReadableArray, text: String, title: String, promise: Promise) {
    val files = names(names).map { PhotoFiles.file(app, it) }.filter(File::isFile)
    work(promise) {
      val uris = ArrayList(files.map { FileProvider.getUriForFile(app, "${app.packageName}.reports", it) })
      val send =
          when (uris.size) {
            // Their files are gone: the words are still there to give.
            0 -> Intent(Intent.ACTION_SEND)
            1 -> Intent(Intent.ACTION_SEND).putExtra(Intent.EXTRA_STREAM, uris[0])
            else -> Intent(Intent.ACTION_SEND_MULTIPLE).putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris)
          }
      send.setType(if (uris.isEmpty()) "text/plain" else "image/jpeg").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      if (text.isNotEmpty()) {
        send.putExtra(Intent.EXTRA_TEXT, text)
      }
      if (uris.isNotEmpty()) {
        send.clipData = ClipData.newRawUri(title, uris[0]).apply { uris.drop(1).forEach { addItem(ClipData.Item(it)) } }
      }
      val chooser = Intent.createChooser(send, title).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      val activity = reactApplicationContext.currentActivity
      if (activity != null) {
        activity.startActivity(chooser)
      } else {
        app.startActivity(chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }
      promise.resolve(null)
    }
  }

  override fun sweep(names: ReadableArray, ageMs: Double, promise: Promise) {
    val kept = names(names).toSet()
    work(promise) {
      val folder = PhotoFiles.folder(app)
      val files = folder.listFiles().orEmpty().map { it.name to it.lastModified() }
      val old = PhotoFiles.toSweep(files, kept, System.currentTimeMillis(), ageMs.toLong())
      promise.resolve(old.count { File(folder, it).delete() }.toDouble())
      // A restore the user said no to.
      val waiting = PhotoFiles.waiting(app)
      if (System.currentTimeMillis() - waiting.lastModified() >= ageMs.toLong()) {
        waiting.deleteRecursively()
      }
    }
  }

  override fun missing(names: ReadableArray, promise: Promise) {
    val wanted = names(names)
    work(promise) {
      promise.resolve(JSONArray(wanted.filterNot { PhotoFiles.file(app, it).isFile }).toString())
    }
  }

  override fun pack(json: String, names: ReadableArray, path: String, promise: Promise) {
    val files = names(names).map { PhotoFiles.file(app, it) }
    work(promise) {
      val file = File(path)
      try {
        file.outputStream().use { PhotoPack.write(it, json, files) }
      } catch (e: Exception) {
        // Half a backup must not pass for one.
        file.delete()
        throw e
      }
      promise.resolve(null)
    }
  }

  override fun unpack(uri: String, promise: Promise) =
      work(promise) {
        val waiting = PhotoFiles.waiting(app)
        waiting.deleteRecursively()
        val input = app.contentResolver.openInputStream(Uri.parse(uri)) ?: throw java.io.IOException("no such file")
        try {
          promise.resolve(input.use { PhotoPack.read(it, waiting) })
        } catch (e: Exception) {
          waiting.deleteRecursively()
          throw e
        }
      }

  override fun adopt(promise: Promise) =
      work(promise) {
        val waiting = PhotoFiles.waiting(app)
        val folder = PhotoFiles.folder(app)
        val moved = waiting.listFiles().orEmpty().count { it.renameTo(File(folder, it.name)) }
        waiting.deleteRecursively()
        promise.resolve(moved.toDouble())
      }

  override fun backUp(names: ReadableArray, keep: Double, promise: Promise) {
    val photos = names(names).toSet()
    work(promise) {
      val stored = BackupKey.load(app)
      if (stored == null) {
        promise.reject("noKey", "photos: no key is kept")
        return@work
      }
      val now = System.currentTimeMillis()
      val written =
          BackupFolder(app).writePhotos(photos, keep.toInt(), now) { name ->
            PhotoFiles.file(app, name)
                .takeIf(File::isFile)
                ?.let { BackupFormat.seal(it.readBytes(), stored.key, stored.salt, stored.iterations, now) }
          }
      promise.resolve(written.toDouble())
    }
  }

  override fun restore(names: ReadableArray, passphrase: String, promise: Promise) {
    val wanted = names(names)
    val folder = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      folder.putExtra(android.provider.DocumentsContract.EXTRA_INITIAL_URI, BackupFolder.INITIAL)
    }
    ask(promise, FOLDER, listOf(folder)) { data ->
      val tree = data?.data
      if (tree == null) {
        promise.resolve(JSONObject().put("outcome", "cancelled").put("restored", 0).toString())
        return@ask
      }
      work(promise) {
        val there = BackupFolder(app).photosIn(tree)
        // Files of one passphrase share a salt, and a key takes about a second to make.
        val keys = HashMap<String, ByteArray>()
        var restored = 0
        for (name in wanted) {
          val source = there[name] ?: continue
          val sealed = app.contentResolver.openInputStream(source)?.use { it.readBytes() } ?: continue
          val bytes =
              try {
                BackupFormat.open(sealed) { salt, iterations ->
                  keys.getOrPut("${salt.joinToString()} $iterations") {
                    BackupFormat.deriveKey(passphrase, salt, iterations)
                  }
                }
              } catch (e: BackupFormatException) {
                // From before the passphrase was changed, or damaged: the others are still worth having.
                continue
              }
          PhotoFiles.file(app, name).writeBytes(bytes)
          restored++
        }
        promise.resolve(JSONObject().put("outcome", "done").put("restored", restored).toString())
      }
    }
  }
}
