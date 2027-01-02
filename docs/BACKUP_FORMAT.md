# The encrypted backup file (`.zbak`)

zero 3.0 (plan P10) writes its automatic backups in this format. Android
(`android/app/src/main/java/com/anotherwhy/zero/backup/BackupFormat.kt`) and iOS
(`ios/ZeroBackup/BackupFormat.swift`) both implement it. The test reference
(`__tests__/harness/backupFormatReference.ts`, Node's own crypto) writes the
shared vectors in `contracts/backup-format.json`, and both platforms are tested
against that same file. A file written on one phone opens on the other.

Inside the file is the ordinary backup: the same JSON envelope (`{key, version,
data}`) that Settings → Export writes and the importer reads. Encryption wraps
that JSON. It does not change the JSON. The restore path decrypts the file, then
treats the result exactly like a `.json` backup: validate, upgrade, import.

## Layout

All integers are big-endian.

| Offset | Size | Field                                                                      |
| -----: | ---: | -------------------------------------------------------------------------- |
|      0 |    7 | Magic: ASCII `ZEROBAK` (`5A 45 52 4F 42 41 4B`)                            |
|      7 |    1 | Format version: `1`                                                        |
|      8 |    1 | Key derivation: `1` = PBKDF2-HMAC-SHA256                                   |
|      9 |    4 | Iterations (u32). Writers use 600,000                                      |
|     13 |   16 | Salt                                                                       |
|     29 |    1 | Compression: `1` = raw DEFLATE (RFC 1951, no zlib or gzip header)          |
|     30 |    8 | Written at: milliseconds since 1970-01-01 UTC (u64)                        |
|     38 |   12 | Nonce                                                                      |
|     50 |    n | AES-256-GCM ciphertext of the compressed JSON, followed by its 16-byte tag |

The 50 header bytes are the GCM additional authenticated data. A header changed
by one bit fails the tag, like a changed ciphertext.

## Key

`key = PBKDF2-HMAC-SHA256(password = UTF-8(NFC(passphrase)), salt, iterations, 32 bytes)`

- The passphrase is normalised to Unicode NFC first. "é" typed as one character or as
  "e" plus an accent gives the same key on every keyboard and platform.
- The 600,000 iterations follow OWASP's current figure for PBKDF2-HMAC-SHA256.
  Argon2id would need a library on both platforms. PBKDF2 is built into both.
- The phone keeps the derived key, never the passphrase. On Android it is
  wrapped by an Android Keystore key; on iOS it is in the Keychain,
  `AfterFirstUnlockThisDeviceOnly`. It keeps the salt and the iteration count
  next to the key. Every file it writes carries them, so the passphrase alone
  opens any file on any phone. A changed passphrase gives a new salt and a new
  key. Files written before the change still need the old passphrase.
- Each file has a fresh random 96-bit nonce. A phone writes a few files a day
  under one key, which is far below the bound where random GCM nonces become a
  concern.

## Reading

A reader checks, in this order, and stops at the first failure:

1. At least 66 bytes (header and tag), and the magic: otherwise **not a backup**.
2. Version `1`, key derivation `1`, compression `1`: otherwise **made by a newer zero**.
3. Iterations between 1,000 and 10,000,000. Outside that range the file is **not a
   backup**. The upper bound stops a crafted file from occupying the phone for
   minutes.
4. Derive the key, then open with GCM and the header as additional data. A tag
   failure is **wrong passphrase**. The same failure covers a damaged file: GCM
   cannot tell the two apart, and the message says both.
5. Inflate, stopping at 256 MiB of output: otherwise **damaged**. A file that
   passed the tag was written by zero, so this guards against a zero bug, not
   an attacker.
6. The result is UTF-8 JSON, handed to the normal import (validator, upgrader,
   importer).

Only after step 4 does anything read the file's content. A wrong passphrase is
found before the JSON is parsed.

## Files in the folder

- A backup is named `spent-backup-YYYY-MM-DD-TAG.zbak`, after the phone's local
  day and this install's tag, e.g. `spent-backup-2026-12-08-a1b2.zbak`. The tag is
  four lowercase hex characters, made at random on the first backup and kept by
  the app (Android: its `zero_backup` preferences; iOS: a file in Application
  Support), also when the folder or the passphrase is forgotten. The tag never
  leaves the phone: Android keeps those preferences out of cloud backups and
  device transfers (`data_extraction_rules.xml`), and iOS marks the file
  excluded from iCloud and computer backups. So a new install, one whose data
  was cleared, and a phone restored or moved from another phone's backup each
  get a new tag. A tag that is stored but cannot be read, or a new one that
  cannot be stored, fails the backup with a reason the app logs; a stored tag is
  never replaced because it could not be read.
- A later backup on the same day replaces that day's file of the same tag. The
  folder keeps the newest N days of this install's files (7, 14 or 30, default
  14), and Spent deletes its older ones.
- Spent never deletes or overwrites a file without its own name and tag: another
  install's backups in the same folder, untagged files (owner ruling A5,
  2026-12-08), and anything whose name does not match the pattern. Those do not
  count against the N days.
- That includes every `zero-backup-…` file, whatever its tag: Spent is built from
  the zero app, whose backups have that name and may be in the same folder. Only
  zero may delete them.
- These names are Android's, the only platform Spent is made for. The iOS code in this
  repository (`ios/ZeroBackup`) is still zero's and writes `zero-backup-…`.
- Restore opens every `.zbak` file, tagged or not, whoever wrote it, zero's
  included: a file is recognised by its first bytes, not its name. The folder's
  backup count on the Automatic backup screen counts both names,
  `spent-backup-…` and `zero-backup-…`.
- The replacement never leaves a half-written file under the final name.
  - Android writes and syncs `spent-backup-YYYY-MM-DD-TAG.partial`, renames the day's
    old file to `….replaced`, renames the partial to the final name, and only
    then deletes the old file. If the swap fails, the old file gets its name
    back. A write that finds a `.replaced` with no day file renames it back first.
    So the day's old file is never deleted before the new one has its name.
  - iOS writes through `NSFileCoordinator` with an atomic write.
- Pruning runs only after a successful write, and removes anything an interrupted
  write of this install left (`.partial`, `.replaced` with its tag, and their
  " (1)" copies).

## The pictures of the diary and of receipts

The diary's pictures, and those of a payment's receipt (format 13), are files, not rows: JPEGs named `<uuid>.jpg` in the app's own `files/diary`
folder. The backup's JSON has only their names and sizes (`diaryEntries[].photos`, `expenses[].receipts`). The files travel
beside it, in one of two ways.

- **In the automatic backup's folder**, each picture is a file of its own:
  `spent-photo-TAG-<uuid>.zbak`, sealed in the layout above with the same key; what is inside is the
  JPEG itself. A picture never changes, so each is written once and the backup of a day writes only
  the new ones. A run that cannot write one has failed, and the next one tries again. One that is no
  longer in the app stays for 30 days, or for as long as the day's backups are kept if that is
  longer, because an older backup may still name it. Only files with this install's tag are deleted.
- **In an exported file**, the backup is an ordinary ZIP, `spent_vN_<time>.zip`: `spent.json`, the
  same envelope as a `.json` export, and the pictures under `photos/`. It is not encrypted, as the
  `.json` export is not. A record without pictures is still exported as `.json`.

Reading them back:

- A ZIP is recognised by its first bytes. Only `spent.json` and names of the form
  `photos/<uuid>.jpg` are read; anything else in it is passed over, so no name can lead out of the
  folder. The pictures wait in `files/diary-in` until the user has agreed to the restore.
- After an automatic backup is restored, the app says how many pictures lie beside it and asks for
  the folder. It opens those the restored data names, with the passphrase just typed, whatever
  tag they have. One sealed with an older passphrase is passed over.
- An entry whose picture has no file shows a plain sign in its place. Nothing else depends on it.
