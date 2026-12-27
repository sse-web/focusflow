import { startExtras } from './src/extras/runtime';
import { startSocialSocket } from './src/socialSocket';
import { BUILT_IN } from './src/i18n';
import { downloadOne, useDownloads } from './src/plugins/downloads';
import React, { useEffect } from 'react';
import { AppState, Pressable } from 'react-native';
import * as Linking from 'expo-linking';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from './src/theme';
import { useHydrated, useSettings } from './src/settings';
import { useT } from './src/i18n';
import Onboarding from './src/components/Onboarding';
import AccessGate from './src/components/AccessGate';
import { accessRequired } from './src/access';
import { isFull } from './src/edition';
import { usePlugins } from './src/plugins/bridge';
import UnlockSheet from './src/components/UnlockSheet';
import ReportSheet from './src/components/ReportSheet';
import { useUi } from './src/ui';
import * as Notifications from 'expo-notifications';
import { useUnlock } from './src/unlock';
import { useTimer } from './src/timer';
import { setupNotifications } from './src/notifications';
import { startGuardSync } from './src/guardSync';
import { startWidgetSync } from './src/widgetSync';
import { startSoundSync } from './src/sounds';
import { startReminderSync } from './src/reminders';
import { startSync } from './src/sync';
import { startUpdates } from './src/updates';
import { startWallpaper } from './src/wallpaper';
import { startSocial } from './src/social';
import { startProgressWatch } from './src/progressStore';
import AchievementToast from './src/components/AchievementToast';
import StatusBarCover from './src/components/StatusBarCover';
import { loadSession } from './src/auth';
import { FocusGuard } from './modules/focus-guard';
import TasksScreen from './src/screens/TasksScreen';
import FocusScreen from './src/screens/FocusScreen';
import ShieldScreen from './src/screens/ShieldScreen';
import HomeScreen from './src/screens/HomeScreen';
import MoreScreen from './src/screens/MoreScreen';
import PageHost from './src/components/PageHost';

const Tab = createBottomTabNavigator();
type IconName = React.ComponentProps<typeof Ionicons>['name'];
const ICONS: Record<string, IconName> = { Home: 'home', Tasks: 'checkbox', Focus: 'timer', Shield: 'shield-checkmark', More: 'menu' };

export default function App() {
  const t = useTheme();
  const tr = useT();
  const reportOpen = useUi((s) => s.report);
  // Tapping the Sunday notification opens the weekly report, including when the app was closed.
  const lastResponse = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (lastResponse?.notification.request.content.data?.open === 'report') useUi.getState().showReport();
  }, [lastResponse]);
  const hydrated = useHydrated();
  // Someone updating with another language selected gets it downloaded without asking. Offline, it shows English meanwhile.
  const lang = useSettings((x) => x.lang);
  useEffect(() => {
    if (hydrated && !BUILT_IN.includes(lang) && !useDownloads.getState().languages.includes(lang)) void downloadOne('languages', lang).catch(() => {});
  }, [hydrated, lang]);
  const onboarded = useSettings((s) => s.onboarded);
  const shield = usePlugins().shield;
  const base = t.dark ? DarkTheme : DefaultTheme;
  const navTheme = { ...base, colors: { ...base.colors, background: t.bg, card: t.card, text: t.text, border: t.border, primary: t.primary } };

  // Drives the countdown and finishes a session that ended while the app was closed.
  useEffect(() => {
    void setupNotifications();
    void loadSession();
    const tick = () => useTimer.getState().tick();
    tick();
    const id = setInterval(tick, 500);
    const stopSync = startGuardSync();
    const stopWidget = startWidgetSync();
    const stopSound = startSoundSync();
    const stopReminders = startReminderSync();
    const stopCloud = startSync();
    const stopUpdates = startUpdates();
    const stopWallpaper = startWallpaper();
    const stopSocial = startSocial();
    const stopLive = startSocialSocket();
    const stopExtras = startExtras();
    const stopProgress = startProgressWatch();
    // The block screen's "Need it? Unlock" link opens the app at .../widget/unlock?pkg=...&app=...
    const onUrl = (url: string | null) => {
      if (!url || !url.includes('/unlock')) return;
      const q = Linking.parse(url).queryParams ?? {};
      if (typeof q.pkg === 'string') useUnlock.getState().open(q.pkg, typeof q.app === 'string' ? q.app : q.pkg);
    };
    void Linking.getInitialURL().then(onUrl);
    const urlSub = Linking.addEventListener('url', (e) => onUrl(e.url));
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') { tick(); FocusGuard.start(); } });
    return () => { clearInterval(id); sub.remove(); stopSync(); stopWidget(); stopSound(); stopReminders(); stopCloud(); stopUpdates(); stopWallpaper(); stopSocial(); stopLive(); stopExtras(); stopProgress(); urlSub.remove(); };
  }, []);

  if (!hydrated) return null;
  if (!onboarded) {
    return (
      <SafeAreaProvider>
        <StatusBar style={t.dark ? 'light' : 'dark'} />
        <Onboarding />
      </SafeAreaProvider>
    );
  }

  if (accessRequired(isFull, FocusGuard.available, shield?.ready ?? false)) {
    return (
      <SafeAreaProvider>
        <StatusBar style={t.dark ? 'light' : 'dark'} />
        <AccessGate />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <NavigationContainer
        theme={navTheme}
        // Opened by the home screen widget, e.g. sse.world.focusflow://widget/focus?start=1
        linking={{ prefixes: ['sse.world.focusflow://widget'], config: { screens: { Home: 'home', Tasks: 'tasks', Focus: 'focus', Shield: 'shield', More: 'more' } } }}
      >
        <StatusBar style={t.dark ? 'light' : 'dark'} />
        <Tab.Navigator
          initialRouteName="Home"
          screenOptions={({ route }) => ({
            headerShown: false,
            tabBarActiveTintColor: t.primary,
            tabBarInactiveTintColor: t.muted,
            tabBarStyle: { backgroundColor: t.bg, borderTopColor: t.border },
            tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
            // A plain press target: the default one draws a ripple that spreads down under the navigation bar.
            tabBarButton: (p: any) => (
              <Pressable accessibilityRole="button" accessibilityState={p.accessibilityState} accessibilityLabel={p.accessibilityLabel ?? p['aria-label']}
                testID={p.testID} onPress={p.onPress} onLongPress={p.onLongPress} style={p.style}>{p.children}</Pressable>
            ),
            tabBarIcon: ({ color, size, focused }) => <Ionicons name={(focused ? ICONS[route.name] : `${ICONS[route.name]}-outline`) as IconName} size={size} color={color} />,
          })}
        >
          <Tab.Screen name="Home" component={HomeScreen} options={{ title: tr('tab.home') }} />
          <Tab.Screen name="Tasks" component={TasksScreen} options={{ title: tr('tab.tasks') }} />
          <Tab.Screen name="Focus" component={FocusScreen} options={{ title: tr('tab.focus') }} />
          <Tab.Screen name="Shield" component={ShieldScreen} options={{ title: tr('tab.shield') }} />
          <Tab.Screen name="More" component={MoreScreen} options={{ title: tr('tab.more') }} />
        </Tab.Navigator>
        <PageHost />
        <UnlockSheet />
        <StatusBarCover />
        <AchievementToast />
        {reportOpen ? <ReportSheet onClose={() => useUi.getState().hideReport()} /> : null}
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
