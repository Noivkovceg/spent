# Spent

An offline Android app that shows where your money and your time went, and helps you choose what to change next month.

**Status: early work in progress.** Everything below is built and used on a phone; expect rough edges.

## What it does

- **Today:** start and stop a timer, name it when you finish, correct its times later, tick off tasks and habits, and see where the day's time and money went
- **Calendar:** wide time blocks (work, sleep, the way there), with tasks, timed activities and expenses inside them. The time of a block is never added to the time of what you did in it
- **Money:** expenses, income, debts, budgets, accounts and recurring payments. What you pay for often is one tap. A payment in another currency is counted in your own at the rate you give. The budget says so when the month is on its way past it
- **Habits:** daily, weekly or by a number, with a strength score, reminders, and Loop Habit Tracker import. A timer can tick one off
- **Diary:** notes and lists with a day, a colour, labels and photos; pin them, put them away, or make one something to do. Each shows on its day in the calendar
- **Search:** one box finds past spending, time, tasks, events, habits and diary entries
- **Together:** an expense paid while a timer runs belongs to that timer, and money and time share one list of categories
- **Stats:** money, time, screen time and trends, by week and month
- **Monthly review:** what changed since the month before and what it had to do with, one or two goals for the next, and a "what if": the bus instead of the taxi, in money and in time
- **Yours:** no account and no internet permission. Export and import everything, including a backup made by zero 3.0.0. If you like, Spent opens only with your phone's own lock
- Light and dark, with eight accent colours. The app's icon on the home screen takes the colour too (Android 8 and later)
- Small animations, which stop when the phone's own are turned off

Screen time comes from Android's own record of which app was open, and only once you allow it on the phone's "Usage access" page. It says which app and for how long, never what you did in it, and it stays on the phone.

## Download

The newest Spent is on the [Releases](https://github.com/Noivkovceg/spent/releases) page: download the APK and open it on the phone (Android 7 or later, 64-bit). It has eight home-screen widgets: this month's money, the timer, today's habits, and all three on one card; and the week's stats for money, for time, for habits, and all three together.

Releases are signed with Spent's own key. Its SHA-256 fingerprint, for checking a download with `apksigner verify --print-certs`:

```
BE:E7:28:27:2D:98:0C:76:B4:19:43:7F:EC:15:0D:5B:DD:B2:81:52:44:20:EF:1F:E8:1D:B6:1E:A4:69:27:C7
```

Your records are only on your phone, so export them now and then. A diary with photos is exported as one `.zip`, with the photos in it.

Every push also builds an APK for trying things: open the **Actions** tab, choose the latest **Build** run, and download `spent-apk`. It is signed with Android's public debug key and installs beside the released one, with records of its own.

## Credits and licence

Spent is a modified version of [zero](https://github.com/lossless-protocols-org/zero) 3.0.0 by Lossless Protocols, changed from 28 December 2026. It is not made or endorsed by Lossless Protocols.

Licensed under the [GNU General Public License, version 3 or later](LICENSE). See [NOTICE](NOTICE) for the original copyright and naming terms.
