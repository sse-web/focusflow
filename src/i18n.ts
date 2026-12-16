import { useSettings } from './settings';

const en = {
  'tab.home': 'Home', 'tab.tasks': 'Tasks', 'tab.focus': 'Focus', 'tab.shield': 'Shield', 'tab.analytics': 'Analytics',
  'home.morning': 'Good morning', 'home.afternoon': 'Good afternoon', 'home.evening': 'Good evening',
  'home.ready': 'Ready to focus?', 'home.next': 'NEXT SESSION', 'home.free': 'Free focus', 'home.start': 'Start focus',
  'home.today': 'Focused today', 'home.streak': 'Day streak', 'home.done': 'Tasks done', 'home.goal': 'Daily goal',
  'home.upnext': 'Up next', 'home.seeall': 'See all',
  'focus.title': 'Focus', 'focus.break': 'Break', 'focus.task': 'Active task', 'focus.none': 'No task (free focus)',
  'focus.reset': 'Reset', 'focus.start': 'Start', 'focus.pause': 'Pause', 'focus.resume': 'Resume',
  'focus.finish': 'Finish & log', 'focus.skip': 'Skip break', 'focus.presets': 'Presets', 'focus.addpreset': '+ Custom',
  'focus.holdhint': 'Hold a preset to delete it.',
  'preset.title': 'New preset', 'preset.focus': 'Focus', 'preset.break': 'Break', 'preset.min': 'min', 'preset.save': 'Save preset', 'preset.cancel': 'Cancel',
  'set.title': 'Settings', 'set.appearance': 'Appearance', 'set.system': 'System', 'set.light': 'Light', 'set.dark': 'Dark',
  'set.language': 'Language', 'set.alerts': 'Alerts', 'set.sound': 'Sound', 'set.soundDesc': 'Play a sound when a session ends.',
  'set.vibrate': 'Vibration', 'set.vibrateDesc': 'Vibrate when a session ends.', 'set.data': 'Your data',
  'set.export': 'Export data', 'set.exportDesc': 'Share your tasks and sessions as JSON.',
  'set.help': 'Help and about', 'set.battery': 'Battery guide', 'set.batteryDesc': 'Keep Shield running on your phone.',
  'set.privacy': 'Privacy policy', 'set.replay': 'Replay intro', 'set.version': 'Version',
  'ob.skip': 'Skip', 'ob.next': 'Next', 'ob.go': 'Get started', 'ob.allow': 'Allow', 'ob.granted': 'Allowed',
  'ob.t1': 'Welcome to FocusFlow', 'ob.b1': 'A focus timer, a task planner and an app blocker, all in one place for studying.',
  'ob.t2': 'Block distractions', 'ob.b2': 'Shield locks distracting apps while you focus. It needs two permissions to work.',
  'ob.usage': 'Usage access', 'ob.usageWhy': 'Lets FocusFlow see which app is open.',
  'ob.overlay': 'Display over other apps', 'ob.overlayWhy': 'Lets FocusFlow show the block screen.',
  'ob.t3': 'Ready when you are', 'ob.b3': 'Start your first session and build a streak. You can change everything later in Settings.',
  'bat.title': 'Battery guide', 'bat.intro': 'Some phones close background apps to save battery. Set FocusFlow to unrestricted so Shield keeps working.',
  'bat.open': 'Open battery settings', 'bat.note': 'Menu names differ by phone and software version.',
  'pol.title': 'Privacy policy',
  'set.reminders': 'Reminders', 'set.daily': 'Daily reminder', 'set.dailyDesc': 'A nudge at the time you pick.', 'set.time': 'Reminder time',
  'set.saver': 'Streak saver', 'set.saverDesc': 'At 9 pm if you have not focused today.',
  'set.focusmode': 'During focus', 'set.dnd': 'Do Not Disturb', 'set.dndDesc': 'Silence notifications while a session runs. Alarms still ring.',
  'set.dndNeed': 'Needs Do Not Disturb access. Tap to allow.',
  'focus.sound': 'Focus sound', 'snd.off': 'Off', 'snd.rain': 'Rain', 'snd.white': 'White noise', 'snd.brown': 'Brown noise', 'snd.waves': 'Waves',
  'ref.title': 'How focused were you?', 'ref.1': 'Scattered', 'ref.2': 'Distracted', 'ref.3': 'Okay', 'ref.4': 'Focused', 'ref.5': 'Deep focus', 'ref.skip': 'Skip',
  'home.rating': 'Average focus rating',
  'rem.title': 'Time to focus', 'rem.body': 'A short session now keeps you on track.',
  'sav.title': 'Keep your streak alive', 'sav.body': 'One focus session today keeps your streak going.',
  'set.report': 'Weekly report', 'set.reportDesc': 'A summary of your week, Sundays at 7 pm.',
  'rep.title': 'Your weekly report is ready', 'rep.body': 'See how your week of focus went.',
  'wind.title': 'Time to wind down', 'wind.body': 'Bedtime mode starts in {m} minutes. Start putting the phone away.',
};

const hi: typeof en = {
  'tab.home': 'होम', 'tab.tasks': 'टास्क', 'tab.focus': 'फोकस', 'tab.shield': 'शील्ड', 'tab.analytics': 'एनालिटिक्स',
  'home.morning': 'सुप्रभात', 'home.afternoon': 'नमस्कार', 'home.evening': 'शुभ संध्या',
  'home.ready': 'फोकस के लिए तैयार?', 'home.next': 'अगला सेशन', 'home.free': 'फ्री फोकस', 'home.start': 'फोकस शुरू करें',
  'home.today': 'आज का फोकस', 'home.streak': 'दिनों की स्ट्रीक', 'home.done': 'पूरे टास्क', 'home.goal': 'रोज़ का लक्ष्य',
  'home.upnext': 'आगे के टास्क', 'home.seeall': 'सभी देखें',
  'focus.title': 'फोकस', 'focus.break': 'ब्रेक', 'focus.task': 'चुना हुआ टास्क', 'focus.none': 'कोई टास्क नहीं (फ्री फोकस)',
  'focus.reset': 'रीसेट', 'focus.start': 'शुरू', 'focus.pause': 'रोकें', 'focus.resume': 'जारी रखें',
  'focus.finish': 'पूरा करें', 'focus.skip': 'ब्रेक छोड़ें', 'focus.presets': 'प्रीसेट', 'focus.addpreset': '+ अपना बनाएं',
  'focus.holdhint': 'प्रीसेट हटाने के लिए उसे दबाकर रखें।',
  'preset.title': 'नया प्रीसेट', 'preset.focus': 'फोकस', 'preset.break': 'ब्रेक', 'preset.min': 'मिनट', 'preset.save': 'प्रीसेट सेव करें', 'preset.cancel': 'रद्द करें',
  'set.title': 'सेटिंग्स', 'set.appearance': 'दिखावट', 'set.system': 'सिस्टम', 'set.light': 'लाइट', 'set.dark': 'डार्क',
  'set.language': 'भाषा', 'set.alerts': 'अलर्ट', 'set.sound': 'आवाज़', 'set.soundDesc': 'सेशन खत्म होने पर आवाज़ बजाएं।',
  'set.vibrate': 'वाइब्रेशन', 'set.vibrateDesc': 'सेशन खत्म होने पर वाइब्रेट करें।', 'set.data': 'आपका डेटा',
  'set.export': 'डेटा एक्सपोर्ट करें', 'set.exportDesc': 'अपने टास्क और सेशन JSON में शेयर करें।',
  'set.help': 'मदद और जानकारी', 'set.battery': 'बैटरी गाइड', 'set.batteryDesc': 'अपने फोन पर Shield चालू रखें।',
  'set.privacy': 'प्राइवेसी पॉलिसी', 'set.replay': 'इंट्रो दोबारा देखें', 'set.version': 'वर्शन',
  'ob.skip': 'छोड़ें', 'ob.next': 'आगे', 'ob.go': 'शुरू करें', 'ob.allow': 'अनुमति दें', 'ob.granted': 'अनुमति मिल गई',
  'ob.t1': 'FocusFlow में स्वागत है', 'ob.b1': 'पढ़ाई के लिए फोकस टाइमर, टास्क प्लानर और ऐप ब्लॉकर, सब एक ही जगह।',
  'ob.t2': 'डिस्ट्रैक्शन रोकें', 'ob.b2': 'Shield फोकस के दौरान ध्यान भटकाने वाले ऐप्स लॉक करता है। इसके लिए दो अनुमतियाँ चाहिए।',
  'ob.usage': 'यूज़ेज एक्सेस', 'ob.usageWhy': 'ताकि FocusFlow देख सके कि कौन सा ऐप खुला है।',
  'ob.overlay': 'दूसरे ऐप्स के ऊपर दिखाएं', 'ob.overlayWhy': 'ताकि FocusFlow ब्लॉक स्क्रीन दिखा सके।',
  'ob.t3': 'आप तैयार हैं', 'ob.b3': 'पहला सेशन शुरू करें और अपनी स्ट्रीक बनाएं। सब कुछ बाद में सेटिंग्स में बदल सकते हैं।',
  'bat.title': 'बैटरी गाइड', 'bat.intro': 'कुछ फोन बैटरी बचाने के लिए बैकग्राउंड ऐप्स बंद कर देते हैं। Shield चलता रहे, इसलिए FocusFlow को अनरिस्ट्रिक्टेड पर सेट करें।',
  'bat.open': 'बैटरी सेटिंग खोलें', 'bat.note': 'मेन्यू के नाम फोन और सॉफ्टवेयर वर्शन के हिसाब से अलग हो सकते हैं।',
  'pol.title': 'प्राइवेसी पॉलिसी',
  'set.reminders': 'रिमाइंडर', 'set.daily': 'रोज़ का रिमाइंडर', 'set.dailyDesc': 'आपके चुने समय पर याद दिलाएगा।', 'set.time': 'रिमाइंडर का समय',
  'set.saver': 'स्ट्रीक बचाने वाला अलर्ट', 'set.saverDesc': 'अगर आज फोकस नहीं किया तो रात 9 बजे।',
  'set.focusmode': 'फोकस के दौरान', 'set.dnd': 'डू नॉट डिस्टर्ब', 'set.dndDesc': 'सेशन चलते समय नोटिफिकेशन शांत रहेंगे। अलार्म फिर भी बजेंगे।',
  'set.dndNeed': 'डू नॉट डिस्टर्ब की अनुमति चाहिए। अनुमति देने के लिए दबाएं।',
  'focus.sound': 'फोकस साउंड', 'snd.off': 'बंद', 'snd.rain': 'बारिश', 'snd.white': 'व्हाइट नॉइज़', 'snd.brown': 'ब्राउन नॉइज़', 'snd.waves': 'लहरें',
  'ref.title': 'आप कितने फोकस्ड थे?', 'ref.1': 'बिखरा हुआ', 'ref.2': 'ध्यान भटका', 'ref.3': 'ठीक-ठाक', 'ref.4': 'फोकस्ड', 'ref.5': 'गहरा फोकस', 'ref.skip': 'छोड़ें',
  'home.rating': 'औसत फोकस रेटिंग',
  'rem.title': 'फोकस का समय', 'rem.body': 'अभी एक छोटा सेशन आपको ट्रैक पर रखेगा।',
  'sav.title': 'अपनी स्ट्रीक बचाएं', 'sav.body': 'आज एक फोकस सेशन आपकी स्ट्रीक बनाए रखेगा।',
  'set.report': 'साप्ताहिक रिपोर्ट', 'set.reportDesc': 'आपके हफ्ते का सार, रविवार शाम 7 बजे।',
  'rep.title': 'आपकी साप्ताहिक रिपोर्ट तैयार है', 'rep.body': 'देखें कि आपका फोकस वाला हफ्ता कैसा रहा।',
  'wind.title': 'सोने की तैयारी का समय', 'wind.body': 'बेडटाइम मोड {m} मिनट में शुरू होगा। फोन रखने की तैयारी करें।',
};

export type Key = keyof typeof en;
const dict = { en, hi };

/** Translate outside React, for example for notification text. */
export const translate = (k: Key): string => dict[useSettings.getState().lang][k] ?? en[k];

/** Returns a translate function for the chosen language. English is the fallback. */
export function useT() {
  const lang = useSettings((s) => s.lang);
  return (k: Key): string => dict[lang][k] ?? en[k];
}
