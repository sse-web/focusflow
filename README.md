<div align="center">

<img src="assets/icon.png" alt="FocusFlow icon" width="112">

# FocusFlow

**Focus timer, app blocker and study tracker for Android**

[Download](https://github.com/sse-web/focusflow/releases/latest) · [Privacy](docs/PRIVACY.md) · [Plugins](#plugins) · [Report a bug](https://github.com/sse-web/focusflow/issues)

[![Build Core (Lite and Full)](https://github.com/sse-web/focusflow/actions/workflows/build-core.yml/badge.svg)](https://github.com/sse-web/focusflow/actions/workflows/build-core.yml)
[![Build Plugins](https://github.com/sse-web/focusflow/actions/workflows/build-plugins.yml/badge.svg)](https://github.com/sse-web/focusflow/actions/workflows/build-plugins.yml)
[![Update download list](https://github.com/sse-web/focusflow/actions/workflows/update-download-list.yml/badge.svg)](https://github.com/sse-web/focusflow/actions/workflows/update-download-list.yml)
[![Sync socket hub](https://github.com/sse-web/focusflow/actions/workflows/sync-socket-hub.yml/badge.svg)](https://github.com/sse-web/focusflow/actions/workflows/sync-socket-hub.yml)

[![Latest release](https://img.shields.io/github/v/release/sse-web/focusflow)](https://github.com/sse-web/focusflow/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/sse-web/focusflow/total)](https://github.com/sse-web/focusflow/releases)
[![Last commit](https://img.shields.io/github/last-commit/sse-web/focusflow)](https://github.com/sse-web/focusflow/commits)
[![Issues](https://img.shields.io/github/issues/sse-web/focusflow)](https://github.com/sse-web/focusflow/issues)
[![Stars](https://img.shields.io/github/stars/sse-web/focusflow?style=flat)](https://github.com/sse-web/focusflow/stargazers)

![Android](https://img.shields.io/badge/platform-Android-3DDC84?logo=android&logoColor=white)
![Expo](https://img.shields.io/badge/Expo-58-000020?logo=expo)
![React Native](https://img.shields.io/badge/React%20Native-0.86-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6?logo=typescript&logoColor=white)

</div>

## About

FocusFlow helps you study without distractions. Set a target, block distracting apps, earn XP and badges, and watch your focus time grow.

## Contents

- [Features](#features)
- [Plugins](#plugins)
- [Editions and install](#editions-and-install)
- [XP, levels and badges](#xp-levels-and-badges)
- [How blocking works](#how-blocking-works)
- [Languages and privacy](#languages-and-privacy)

## Features

- **Focus sessions:** set a target and keep going for up to 12 hours, with a daily limit of 14 hours.
- **Strict mode:** no early exit, and uninstall screens are blocked during a session. An emailed 6-digit code allows uninstalling.
- **Leaving challenge:** finishing or resetting early takes two sums or a memory grid.
- **App blocking:** schedules, bedtime mode and app timers that lock for 24 hours after a 5-minute edit window.
- **Progress:** weekly chart, streaks, levels and time badges.
- **Social:** friends, group focus rooms and a live leaderboard with everyone's combined time.
- **Widgets:** timer, today's progress and level on your home screen.

## Plugins

Turn on only what you need.

### Built in (Lite and Full)

| Plugin | What it does |
|---|---|
| App Time Lock | Daily time limits for apps. |
| Focus Modes | Lockdown, flip to focus, desk clock, no-skip and long cycles. |
| Study Room & Leaderboard | Friends, group focus and leaderboards. |
| Syllabus Tracker | Chapter checklist with revisions and weak topics. |
| Daily Routine | Tick off your routine and keep streaks. |
| Revision | Mistakes, formulas and cards that return after 1, 3, 7 and 21 days. |
| Parking Lot | Note a distraction and get back to work. |
| Phone Use | Pickups, busiest hour and top apps today. |
| Export | Study log as CSV or PDF, and a backup copy. |
| Exam Wallpaper | Your exam countdown as the phone's wallpaper. |
| Home Widget | Timer, today's minutes and streak on your home screen. |
| Themes | Other colour themes. |
| Grayscale Focus | Grey screen during sessions. Needs a one-time computer step. |

### Downloaded inside the app (Lite and Full)

| Plugin | What it does |
|---|---|
| Focus Sounds | Rain, white noise, waves and more while you focus. |
| Languages | More languages besides English and Hindi. |

### Companion apps (Full only)

| Plugin | What it does |
|---|---|
| Shield+ | Blocks websites and 18+ pages, covers floating videos and keeps study videos from using up app timers. |
| Reel Scroller | A daily limit for Shorts and Reels. |
| Quiet Inbox | Holds notifications until your session ends. Needs notification access. |

## Editions and install

| Edition | Best for |
|---|---|
| **Lite** | Focus and blocking without Accessibility plugins. |
| **Full** | Everything, including Shield+ and Reel Scroller. |

Download the APK from [Releases](https://github.com/sse-web/focusflow/releases/latest). Both editions use the same package, so one installs over the other. The app can also update itself.

On Android 13 or newer, the Accessibility switch may be greyed out. Open **App info → ⋮ → Allow restricted settings**, then turn the service on.

## XP, levels and badges

| Action | XP |
|---|---|
| Each minute, target reached | +2 |
| Each minute, ended early | +1 |
| Finished task | +5 |
| Achievement | +25 |
| Block screen during a session | −10 (at most one per focused minute) |

| Tier | Levels | XP needed |
|---|---|---|
| Spark | 1–5 | 0 |
| Ember | 6–12 | 500 |
| Drift | 13–20 | 1,600 |
| Flow | 21–30 | 3,200 |
| Surge | 31–42 | 5,500 |
| Vanguard | 43–55 | 9,000 |
| Luminary | 56–70 | 14,000 |
| Master | 71–85 | 21,000 |
| Grandmaster | 86–100 | 30,000 |

**Time badges** are earned by focusing 1, 2, 3, 5, 8 or 10+ hours in one session, and only you see them.

## How blocking works

- **Both editions:** during a session, schedule or bedtime, the Shield service checks the open app and covers blocked apps with a block screen.
- **Full edition:** the Accessibility service shows the block screen as soon as a window opens. In supported browsers it covers only the web page.

No app blocker is impossible to get around. Safe mode or a computer can bypass it.

## Languages and privacy

Choose a language in **Settings → Language**. Missing text falls back to English.

Read the [Privacy Policy](docs/PRIVACY.md).
