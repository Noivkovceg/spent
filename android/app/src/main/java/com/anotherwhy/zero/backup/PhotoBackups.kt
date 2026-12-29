package com.anotherwhy.zero.backup

/**
 * The diary's pictures in the backup folder (Spent; docs/BACKUP_FORMAT.md, "The diary's pictures"): each
 * once, in a file of its own, sealed as the backup is. A picture never changes, so the backup of a day
 * writes only the new ones. Pure rules on names, as BackupFiles.
 */
object PhotoBackups {
  private const val ID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}"
  private val FILE = Regex("""^spent-photo-([0-9a-f]{4})-($ID)\.zbak$""")
  private const val DAY_MS = 86_400_000L
  /** A picture taken out of the diary is kept this long at least: a backup of a day before still names it. */
  private const val LEAST_DAYS = 30

  fun fileName(photo: String, tag: String): String = "spent-photo-$tag-${photo.removeSuffix(".jpg")}.zbak"

  /** The picture a file holds, whichever install wrote it; null for any other file. */
  fun photoIn(fileName: String): String? = FILE.matchEntire(fileName)?.let { "${it.groupValues[2]}.jpg" }

  /** This install's files in the folder, by picture. */
  fun own(names: Collection<String>, tag: String): Map<String, String> =
      names.mapNotNull { name -> photoIn(name)?.takeIf { fileName(it, tag) == name }?.let { it to name } }.toMap()

  /**
   * Since when each picture in the folder has been out of the diary, and which have been for long enough.
   * One that came back is forgotten here.
   */
  fun gone(
      kept: Set<String>,
      inFolder: Set<String>,
      since: Map<String, Long>,
      now: Long,
      keepDays: Int,
  ): Pair<Map<String, Long>, Set<String>> {
    val out = (inFolder - kept).associateWith { minOf(since[it] ?: now, now) }
    val past = out.filterValues { now - it >= maxOf(keepDays, LEAST_DAYS) * DAY_MS }.keys
    return (out - past) to past
  }
}
