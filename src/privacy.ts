export const POLICY_SECTIONS: { h: string; p: string }[] = [
  {
    "h": "What FocusFlow stores",
    "p": "Your tasks, notes, flashcards, exams, subjects, focus sessions, goals, Shield rules and settings are stored on your phone. Shield also keeps a short log of which apps it blocked and when (the last 600 events) so it can show you usage insights. This log stays on your phone. FocusFlow does not upload any of this unless you turn on Cloud sync (see below)."
  },
  {
    "h": "Signing in (optional)",
    "p": "You can sign in with your SSE Account. Sign-in opens in your browser. FocusFlow keeps the sign-in tokens in your phone's secure storage and shows your name and email. A small service run by the developer completes the sign-in by exchanging the sign-in code for tokens. You can sign out at any time, which removes the tokens from your phone."
  },
  {
    "h": "Cloud sync (optional, off by default)",
    "p": "If you sign in and turn on Cloud sync in Settings, FocusFlow keeps a copy of your tasks, notes, flashcards, focus sessions, subjects, exams, weekly goals and preferences on a server run by the developer, so you can restore them on a new phone and keep two phones in step. Data is sent over HTTPS. It is stored under an identifier made from your SSE Account, and the developer's service checks your sign-in token with SSE before reading or writing it. Shield rules, the list of apps you block and the block log are never uploaded. If you edit the same item on two phones, the newest edit is kept. You can turn sync off at any time. Delete cloud data in Settings removes your copy from the server. Your data on the phone is not affected."
  },
  {
    "h": "Permissions and why they are needed",
    "p": "Usage access lets FocusFlow see which app is open so Shield can block it during focus. This is checked on your phone and is not sent anywhere. Display over other apps lets FocusFlow show the block screen. Notifications tell you when a session ends and deliver the reminders you turn on. Do Not Disturb access, if you turn that option on, lets FocusFlow silence notifications during a session. A foreground service keeps Shield running during a session and shows a notification while it runs. FocusFlow also reads the list of installed apps so you can choose which to block. That list stays on your phone."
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
  }
];

/** Shown at the bottom of the policy. Replace with a real address before publishing. */
export const CONTACT_EMAIL = "your-email@example.com";
