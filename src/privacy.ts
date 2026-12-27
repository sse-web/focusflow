export const POLICY_SECTIONS: { h: string; p: string }[] = [
  {
    "h": "What FocusFlow stores",
    "p": "Your tasks, notes, flashcards, exams, subjects, focus sessions, goals, Shield rules and settings are stored on your phone. Shield also keeps a short log of which apps it blocked and when (the last 600 events) so it can show you usage insights. This log stays on your phone. FocusFlow does not upload any of this unless you sign in, which turns on Cloud sync, or join Friends (see below)."
  },
  {
    "h": "Signing in (optional)",
    "p": "You can sign in with your SSE Account. Sign-in opens in your browser. FocusFlow keeps the sign-in tokens in your phone's secure storage and shows your name and email. A small service run by the developer completes the sign-in by exchanging the sign-in code for tokens. Signing in also turns on Cloud sync (see below), which you can switch off in Settings. You can sign out at any time, which removes the tokens from your phone."
  },
  {
    "h": "Cloud sync (starts when you sign in)",
    "p": "When you sign in, FocusFlow turns on Cloud sync and keeps a copy of your tasks, notes, flashcards, focus sessions, subjects, exams, weekly goals and preferences on a server run by the developer, so you can restore them on a new phone and keep two phones in step. Data is sent over HTTPS. It is stored under an identifier made from your SSE Account, and the developer's service checks your sign-in token with SSE before reading or writing it. Shield rules, the list of apps you block and the block log are never uploaded. If you edit the same item on two phones, the newest edit is kept. You can turn sync off at any time in Settings. Delete cloud data in Settings removes your copy from the server. Your data on the phone is not affected."
  },
  {
    "h": "Friends and groups (optional)",
    "p": "Friends and group focus only work if you sign in and choose to join. When you join, FocusFlow stores on the developer's server a display name you choose, a friend code, and a few numbers about your activity: focus minutes this week and today, your streak, your level, your number of trees, and which of the last 30 days you focused. Friends you accept can see your display name and these numbers. A group room shows its members' display names and whether each is waiting, focusing or finished, and a room is deleted after 8 hours. Your level, achievements and garden are worked out on your phone from your sessions and tasks. In the app you can remove friends, block people and report them. Reports include the reported person and your reason, are kept for up to 90 days, and several reports from different people hide a user from others. Leave friends and delete my profile removes your name, friend code and shared numbers from the server."
  },
  {
    "h": "Permissions and why they are needed",
    "p": "Usage access lets FocusFlow see which app is open so Shield can block it during focus. This is checked on your phone and is not sent anywhere. Display over other apps lets FocusFlow show the block screen. Notifications tell you when a session ends and deliver the reminders you turn on. Do Not Disturb access, if you turn that option on, lets FocusFlow silence notifications during a session. A foreground service keeps Shield running during a session and shows a notification while it runs. FocusFlow also reads the list of installed apps so you can choose which to block. That list stays on your phone."
  },
  {
    "h": "Plugins that use Accessibility (optional)",
    "p": "The optional Shield+ and Reel Scroller plugins can block websites and 18+ websites, and can cover a blocked app the moment it opens. To do this they use Android's Accessibility service, which you must turn on yourself for each plugin in system settings. The service is told when an app's window opens and uses only the app's name, to check it against your list of blocked apps. In supported browsers (Chrome, Firefox, Edge, Brave, Opera, Samsung Internet, DuckDuckGo, Vivaldi and Kiwi) it also reads the address bar, to compare the site name with your list of blocked websites and with words that mark 18+ content. What it reads is checked on your phone, is not stored and is never sent anywhere. Two optional features read more, and only when you turn them on. For the study exemption on an app timer, the service reads the title, channel name and live badge of the video on screen in YouTube (in the app or a supported browser) and compares them with your study words and channels. For the Shorts and Reels limit, it looks at the layout of the screen in YouTube, Facebook, Instagram and TikTok to tell whether a short video feed is open, and reads the caption area to tell one video from the next; only the daily number of swipes per app is stored. It does not collect passwords or messages. Blocked 18+ websites are not written to the usage insights log. The FocusFlow app itself contains no accessibility service. You can turn the service off at any time in Accessibility settings."
  },
  {
    "h": "Ads and analytics",
    "p": "FocusFlow does not show ads and does not include third-party analytics or tracking."
  },
  {
    "h": "Exporting and deleting your data",
    "p": "Settings has an Export data option that lets you share your tasks and sessions as a file. To delete data on your phone, clear the app's storage in your phone settings or uninstall the app. To delete your cloud copy, use Delete cloud data in Settings."
  },
  {
    "h": "Changes to this policy",
    "p": "If this policy changes, the updated version will appear in the app and at the link on the store page."
  },
  {
    h: 'Live status and leaderboard (optional)',
    p: 'If you join Friends, friends you both added can see whether you are focusing and how long is left, while the app is open. If you switch on the global leaderboard, everyone using FocusFlow can see your display name, focus minutes, streak and level. Switching it off removes your entry. You can join Friends without appearing on it.',
  },
  {
    h: 'Phone use and Quiet Inbox (optional)',
    p: 'The Phone Use page reads today’s unlocks and app times on your phone and sends them nowhere. The Quiet Inbox plugin can see notifications in order to snooze them; it does not read, store or send their contents.',
  },
];

/** Shown at the bottom of the policy. Replace with a real address before publishing. */
export const CONTACT_EMAIL = "your-email@example.com";
