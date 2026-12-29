package com.anotherwhy.zero.photos

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import android.os.Build
import androidx.annotation.RequiresApi
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import org.json.JSONObject

/** A picture as an entry names it. */
class Photo(val name: String, val width: Int, val height: Int) {
  fun toJson(): JSONObject = JSONObject().put("name", name).put("width", width).put("height", height)
}

/**
 * Makes a picture the user picked or took into one of the diary's own (Spent): upright, no larger than a
 * phone shows, as a JPEG with nothing in it but the picture. Where and when it was taken stays behind.
 */
class PhotoIntake(private val context: Context) {
  companion object {
    /** The longer side, in pixels: sharp on a phone held sideways, a few hundred kilobytes. */
    const val MAX_SIDE = 1600
    private const val QUALITY = 82

    /** A size with the same shape and neither side over `max`; one that fits already is left as it is. */
    fun fitted(width: Int, height: Int, max: Int = MAX_SIDE): Pair<Int, Int> {
      val longer = maxOf(width, height)
      if (longer <= max) {
        return width to height
      }
      val scale = max.toDouble() / longer
      return maxOf(1, Math.round(width * scale).toInt()) to maxOf(1, Math.round(height * scale).toInt())
    }
  }

  fun add(source: Uri): Photo {
    val bitmap = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) decode(source) else decodeOld(source)
    val solid = onWhite(bitmap)
    val name = PhotoFiles.newName()
    val file = PhotoFiles.file(context, name)
    val partial = File(file.parentFile, "$name.part")
    try {
      FileOutputStream(partial).use {
        if (!solid.compress(Bitmap.CompressFormat.JPEG, QUALITY, it)) {
          throw IOException("the picture could not be written")
        }
        it.fd.sync()
      }
      if (!partial.renameTo(file)) {
        throw IOException("the picture could not take its name")
      }
      return Photo(name, solid.width, solid.height)
    } finally {
      partial.delete()
      solid.recycle()
    }
  }

  /** The system's decoder turns it upright by itself, whatever kind of file it is. */
  @RequiresApi(Build.VERSION_CODES.P)
  private fun decode(source: Uri): Bitmap =
      ImageDecoder.decodeBitmap(ImageDecoder.createSource(context.contentResolver, source)) { decoder, info, _ ->
        val (width, height) = fitted(info.size.width, info.size.height)
        decoder.setTargetSize(width, height)
        // Its pixels are read below, which one on the graphics chip does not allow.
        decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
      }

  private fun <T> read(source: Uri, use: (java.io.InputStream) -> T): T =
      (context.contentResolver.openInputStream(source) ?: throw IOException("the picture could not be opened")).use(use)

  /** Android 7 to 8.1: read small, then turned as the camera noted. */
  private fun decodeOld(source: Uri): Bitmap {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    read(source) { BitmapFactory.decodeStream(it, null, bounds) }
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) {
      throw IOException("not a picture")
    }
    val options = BitmapFactory.Options().apply { inSampleSize = 1 }
    while (maxOf(bounds.outWidth, bounds.outHeight) / (options.inSampleSize * 2) >= MAX_SIDE) {
      options.inSampleSize *= 2
    }
    val raw = read(source) { BitmapFactory.decodeStream(it, null, options) } ?: throw IOException("not a picture")
    val turn = Matrix()
    val (width, height) = fitted(raw.width, raw.height)
    turn.postScale(width.toFloat() / raw.width, height.toFloat() / raw.height)
    val noted =
        read(source) {
          ExifInterface(it).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
        }
    when (noted) {
      ExifInterface.ORIENTATION_ROTATE_90 -> turn.postRotate(90f)
      ExifInterface.ORIENTATION_ROTATE_180 -> turn.postRotate(180f)
      ExifInterface.ORIENTATION_ROTATE_270 -> turn.postRotate(270f)
    }
    return Bitmap.createBitmap(raw, 0, 0, raw.width, raw.height, turn, true)
  }

  /** A JPEG has no see-through parts: they would come out black. */
  private fun onWhite(bitmap: Bitmap): Bitmap {
    if (!bitmap.hasAlpha()) {
      return bitmap
    }
    val solid = Bitmap.createBitmap(bitmap.width, bitmap.height, Bitmap.Config.ARGB_8888)
    Canvas(solid).apply {
      drawColor(Color.WHITE)
      drawBitmap(bitmap, 0f, 0f, null)
    }
    bitmap.recycle()
    return solid
  }
}
