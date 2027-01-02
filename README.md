# Spent

An offline Android app that shows where your money and your time went, and helps you choose what to change next month.

Everything below is built and in use on a phone. Spent is young, so export your records now and then.

## What it does

- **Today:** start one timer or several at once, each with its own clock and its own Stop. Go on with one you stopped by mistake, name it when you finish and correct its times later. Tick off tasks and habits, and see where the day's time and money went
- **Calendar:** wide time blocks (work, sleep, the way there), with tasks, timed activities and expenses inside them. The time of a block is never added to the time of what you did in it. Pinch to see an hour in quarters, and see which apps you used beside what you did, or hide them with one tap
- **Money:** expenses, income, debts, budgets, accounts and recurring payments. What you pay for often is one tap. A payment in another currency is counted in your own at the rate you give. The budget says so when the month is on its way past it
- **Habits:** daily, weekly or by a number, with a strength score, reminders, and Loop Habit Tracker import. A timer can tick one off
- **Diary:** notes and lists with a day, a colour, labels and photos; pin them, put them away, or make one something to do. Each shows on its day in the calendar
- **Search:** one box finds past spending, time, tasks, events, habits and diary entries
- **Together:** an expense paid while a timer runs belongs to that timer, and money and time share one list of categories
- **Stats:** money, time, screen time and trends, by week and month: what grew and what shrank, when in the day and the week, a page for every thing, category, activity and app, which days go together, the same day of last year, whole years beside each other, and a year in review
- **Monthly review:** what changed since the month before and what it had to do with, one or two goals for the next, and a "what if": the bus instead of the taxi, in money and in time
- **Getting around:** on every tab a swipe sideways goes to the day, week or month before or after, and one button brings you back to now. Hold a row to see all you can do with it. What you delete there can be undone
- **Yours:** no account, no servers, nothing about you leaves the phone. The one thing Spent uses the internet for is a newer version of itself, and only when you ask (see [Updates](#updates)). Export and import everything, including a backup made by zero 3.0.0. If you like, Spent opens only with your phone's own lock
- Light and dark, in any colours you pick from a palette (accent, big card, background, cards, buttons, words), or one of eight ready accents. The app's icon on the home screen takes the nearest of the eight (Android 8 and later)
- Small animations, which stop when the phone's own are turned off

Screen time comes from Android's own record of which app was open, and only once you allow it on the phone's "Usage access" page. It says which app and for how long, never what you did in it, and it stays on the phone.

## Download

The newest Spent is on the [Releases](https://github.com/Noivkovceg/spent/releases) page: download the APK and open it on the phone (Android 7 or later, 64-bit).

It has 17 home-screen widgets, and each can be made larger or smaller:

- **Plans:** the task list, which you can tick off; the schedule of the next two weeks; and the month
- **Money:** this month's money, and what is left to spend
- **Time:** the timer, and today's screen time
- **Habits:** today's habits, the week of all of them, and one habit on its own
- **Diary:** on which days you wrote. It never shows what
- **Week in numbers:** money, time, habits, and all three together
- **Quick buttons** for an expense, the timer, a task, the diary and money in, and **all in one** on one card

Releases are signed with Spent's own key. Its SHA-256 fingerprint, for checking a download with `apksigner verify --print-certs`:

```
BE:E7:28:27:2D:98:0C:76:B4:19:43:7F:EC:15:0D:5B:DD:B2:81:52:44:20:EF:1F:E8:1D:B6:1E:A4:69:27:C7
```

### Updates

Settings → Updates asks GitHub whether there is a newer Spent, downloads it, and hands it to your phone, which asks you before it installs. Your records stay. It can also look by itself once a day; that is off until you turn it on.

Spent tells GitHub nothing about you or your records. GitHub does see your internet address, as every website does. One small class does all of this ([GitHub.kt](android/app/src/foss/java/com/anotherwhy/zero/updates/GitHub.kt)), and a test keeps the rest of the app off the network.

### Your records

Your records are only on your phone. Photos in the diary and of receipts are exported with the rest as one `.zip`.

Every push also builds an APK for trying things: open the **Actions** tab, choose the latest **Build** run, and download `spent-apk`. It is signed with Android's public debug key and installs beside the released one, with records of its own.

## Credits and licence

Spent is a modified version of [zero](https://github.com/lossless-protocols-org/zero) 3.0.0 by Lossless Protocols, changed from 28 December 2026. It is not made or endorsed by Lossless Protocols.

Licensed under the [GNU General Public License, version 3 or later](LICENSE). See [NOTICE](NOTICE) for the original copyright and naming terms.
