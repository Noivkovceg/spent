# Spent

An offline Android app that shows where your money and your time went, and helps you choose what to change next month.

**Status: early work in progress.** Everything below is built and used on a phone; expect rough edges.

## What it does

- **Today:** start and stop a timer, name it when you finish, correct its times later, tick off tasks and habits, and see where the day's time and money went
- **Calendar:** wide time blocks (work, sleep, the way there), with tasks, timed activities and expenses inside them. The time of a block is never added to the time of what you did in it
- **Money:** expenses, income, debts, budgets, accounts and recurring payments. What you pay for often is one tap. A payment in another currency is counted in your own at the rate you give. The budget says so when the month is on its way past it
- **Habits:** daily, weekly or by a number, with a strength score, reminders, and Loop Habit Tracker import. A timer can tick one off
- **Together:** an expense paid while a timer runs belongs to that timer, and money and time share one list of categories
- **Stats:** money, time, screen time and trends, by week and month
- **Monthly review:** what changed since the month before and what it had to do with, one or two goals for the next, and a "what if": the bus instead of the taxi, in money and in time
- **Yours:** no account and no internet permission. Export and import everything, including a backup made by zero 3.0.0. If you like, Spent opens only with your phone's own lock
- Light and dark, with eight accent colours. The app's icon on the home screen takes the colour too (Android 8 and later)

Screen time comes from Android's own record of which app was open, and only once you allow it on the phone's "Usage access" page. It says which app and for how long, never what you did in it, and it stays on the phone.

## Download

The newest Spent is on the [Releases](https://github.com/Noivkovceg/spent/releases) page: download the APK and open it on the phone (Android 7 or later, 64-bit). It has three home-screen widgets: this month's money, the timer and today's habits.

Every push also builds one: open the **Actions** tab, choose the latest **Build** run, and download `spent-apk`. They are signed with Android's public debug key, so take Spent only from this page, and export your data now and then.

## Credits and licence

Spent is a modified version of [zero](https://github.com/lossless-protocols-org/zero) 3.0.0 by Lossless Protocols, changed from 28 December 2026. It is not made or endorsed by Lossless Protocols.

Licensed under the [GNU General Public License, version 3 or later](LICENSE). See [NOTICE](NOTICE) for the original copyright and naming terms.
