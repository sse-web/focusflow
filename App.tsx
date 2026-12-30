import PluginLifecycleHost from './src/components/PluginLifecycleHost';
import PluginSlot from './src/components/PluginSlot';
import { BUILT_IN } from './src/i18n';
import { downloadOne, useDownloads } from './src/plugins/downloads';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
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
import { startReminderSync } from './src/reminders';
import { startSync } from './src/sync';
import { startUpdates } from './src/updates';
import { startWallpaper } from './src/wallpaper';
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
import BetaHomeScreen from './src/beta/BetaHomeScreen';
import BetaTasksScreen from './src/beta/BetaTasksScreen';
import BetaFocusScreen from './src/beta/BetaFocusScreen';
import BetaShieldScreen from './src/beta/BetaShieldScreen';
import BetaTabBar from './src/beta/BetaTabBar';
import PageHost from './src/components/PageHost';
import ErrorBoundary from './src/components/ErrorBoundary';
import DailyLockScreen from './src/components/DailyLockScreen';
import { enforceDailyCap, isDailyLocked, useDailyCap } from './src/dailyCap';
import { useStore } from './src/store';
import { todayStr } from './src/util/date';

const Tab = createBottomTabNavigator();
type IconName = React.ComponentProps<typeof Ionicons>['name'];
const ICONS: Record<string, IconName> = { Home: 'home', Tasks: 'checkbox', Focus: 'timer', Shield: 'shield-checkmark', More: 'menu' };

export default function App() {
  const t = useTheme();
  const tr = useT();
  const reportOpen = useUi((s) => s.report);
  const lastResponse = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (lastResponse?.notification.request.content.data?.open === 'report') useUi.getState().showReport();
  }, [lastResponse]);
  const hydrated = useHydrated();
  const lang = useSettings((x) => x.lang);
  const betaUi = useSettings((x) => x.betaUi);
  const [reloadKey, setReloadKey] = useState(0);
  const [reloading, setReloading] = useState(false);
  const prevBeta = useRef<boolean | null>(null);

  // Full app shell reload when switching between Classic UI and FocusFlow 4.0 Beta UI.
  useEffect(() => {
    if (!hydrated) return;
    if (prevBeta.current === null) {
      prevBeta.current = betaUi;
      return;
    }
    if (prevBeta.current !== betaUi) {
      prevBeta.current = betaUi;
      useUi.getState().closePage();
      setReloading(true);
      const id = setTimeout(() => {
        setReloadKey((k) => k + 1);
        setReloading(false);
      }, 450);
      return () => clearTimeout(id);
    }
  }, [hydrated, betaUi]);

  useEffect(() => {
    if (hydrated && !BUILT_IN.includes(lang) && !useDownloads.getState().languages.includes(lang)) void downloadOne('languages', lang).catch(() => {});
  }, [hydrated, lang]);
  const onboarded = useSettings((s) => s.onboarded);
  const timerRunning = useTimer((s) => s.running);
  const lockedDay = useDailyCap((s) => s.lockedDay);
  const sessionCount = useStore((s) => s.sessions.length);
  const shield = usePlugins().shield;
  const base = t.dark ? DarkTheme : DefaultTheme;
  const navTheme = { ...base, colors: { ...base.colors, background: t.bg, card: t.card, text: t.text, border: t.border, primary: t.primary } };

  useEffect(() => {
    void setupNotifications();
    void loadSession();
    const tick = () => useTimer.getState().tick();
    tick();
    const stopSync = startGuardSync();
    const stopWidget = startWidgetSync();
    const stopReminders = startReminderSync();
    const stopCloud = startSync();
    const stopUpdates = startUpdates();
    const stopWallpaper = startWallpaper();
    const stopProgress = startProgressWatch();
    const onUrl = (url: string | null) => {
      if (!url || !url.includes('/unlock')) return;
      const q = Linking.parse(url).queryParams ?? {};
      if (typeof q.pkg === 'string') useUnlock.getState().open(q.pkg, typeof q.app === 'string' ? q.app : q.pkg);
    };
    void Linking.getInitialURL().then(onUrl);
    const urlSub = Linking.addEventListener('url', (e) => onUrl(e.url));
    enforceDailyCap();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') { enforceDailyCap(); tick(); FocusGuard.start(); } });
    return () => { sub.remove(); stopSync(); stopWidget(); stopReminders(); stopCloud(); stopUpdates(); stopWallpaper(); stopProgress(); urlSub.remove(); };
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => useTimer.getState().tick(), 500);
    return () => clearInterval(id);
  }, [timerRunning]);

  if (!hydrated) return null;

  if (reloading) {
    return (
      <SafeAreaProvider>
        <StatusBar style={t.dark ? 'light' : 'dark'} />
        <View style={[styles.reload, { backgroundColor: t.bg }]}>
          <View style={[styles.reloadIcon, { backgroundColor: t.primarySoft }]}>
            <Ionicons name={betaUi ? 'sparkles' : 'apps'} size={30} color={t.primary} />
          </View>
          <Text style={{ color: t.text, fontSize: 19, fontWeight: '800', marginTop: 16 }}>
            {betaUi ? 'Loading FocusFlow 4.0 Beta UI…' : 'Loading Classic UI…'}
          </Text>
          <Text style={{ color: t.muted, fontSize: 13, marginTop: 6 }}>Reloading interface</Text>
          <ActivityIndicator color={t.primary} style={{ marginTop: 20 }} />
        </View>
      </SafeAreaProvider>
    );
  }

  const dailyLocked = lockedDay === todayStr() || (sessionCount >= 0 && isDailyLocked());
  if (dailyLocked) {
    return (
      <SafeAreaProvider>
        <StatusBar style={t.dark ? 'light' : 'dark'} />
        <DailyLockScreen />
      </SafeAreaProvider>
    );
  }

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
      <ErrorBoundary bg={t.bg} text={t.text} muted={t.muted} primary={t.primary} onReset={() => setReloadKey((k) => k + 1)}>
      <NavigationContainer
        key={`${betaUi ? 'beta' : 'classic'}-${reloadKey}`}
        theme={navTheme}
        linking={{ prefixes: ['sse.world.focusflow://widget'], config: { screens: { Home: 'home', Tasks: 'tasks', Focus: 'focus', Shield: 'shield', More: 'more' } } }}
      >
        <StatusBar style={t.dark ? 'light' : 'dark'} />
        <Tab.Navigator
          initialRouteName="Home"
          tabBar={betaUi ? (props) => <BetaTabBar {...props} /> : undefined}
          screenOptions={({ route }) => ({
            headerShown: false,
            tabBarActiveTintColor: t.primary,
            tabBarInactiveTintColor: t.muted,
            tabBarStyle: { backgroundColor: t.bg, borderTopColor: t.border },
            tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
            tabBarButton: (p: any) => (
              <Pressable accessibilityRole="button" accessibilityState={p.accessibilityState} accessibilityLabel={p.accessibilityLabel ?? p['aria-label']}
                testID={p.testID} onPress={p.onPress} onLongPress={p.onLongPress} style={p.style}>{p.children}</Pressable>
            ),
            tabBarIcon: ({ color, size, focused }) => <Ionicons name={(focused ? ICONS[route.name] : `${ICONS[route.name]}-outline`) as IconName} size={size} color={color} />,
          })}
        >
          <Tab.Screen name="Home" component={betaUi ? BetaHomeScreen : HomeScreen} options={{ title: tr('tab.home') }} />
          <Tab.Screen name="Tasks" component={betaUi ? BetaTasksScreen : TasksScreen} options={{ title: tr('tab.tasks') }} />
          <Tab.Screen name="Focus" component={betaUi ? BetaFocusScreen : FocusScreen} options={{ title: tr('tab.focus') }} />
          <Tab.Screen name="Shield" component={betaUi ? BetaShieldScreen : ShieldScreen} options={{ title: tr('tab.shield') }} />
          <Tab.Screen name="More" component={MoreScreen} options={{ title: tr('tab.more') }} />
        </Tab.Navigator>
        <PluginLifecycleHost />
        <PluginSlot name="focus.overlay" />
        <PluginSlot name="global.overlays" />
        <PageHost />
        <UnlockSheet />
        <StatusBarCover />
        <AchievementToast />
        {reportOpen ? <ReportSheet onClose={() => useUi.getState().hideReport()} /> : null}
      </NavigationContainer>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  reload: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  reloadIcon: { width: 68, height: 68, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
