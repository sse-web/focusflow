import React, { useEffect } from 'react';
import { AppState } from 'react-native';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from './src/theme';
import { useTimer } from './src/timer';
import { setupNotifications } from './src/notifications';
import { startGuardSync } from './src/guardSync';
import { loadSession } from './src/auth';
import { FocusGuard } from './modules/focus-guard';
import TasksScreen from './src/screens/TasksScreen';
import FocusScreen from './src/screens/FocusScreen';
import ShieldScreen from './src/screens/ShieldScreen';
import HomeScreen from './src/screens/HomeScreen';
import AnalyticsScreen from './src/screens/AnalyticsScreen';

const Tab = createBottomTabNavigator();
type IconName = React.ComponentProps<typeof Ionicons>['name'];
const ICONS: Record<string, IconName> = { Home: 'home', Tasks: 'checkbox', Focus: 'timer', Shield: 'shield-checkmark', Analytics: 'stats-chart' };

export default function App() {
  const t = useTheme();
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
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') { tick(); FocusGuard.start(); } });
    return () => { clearInterval(id); sub.remove(); stopSync(); };
  }, []);

  return (
    <SafeAreaProvider>
      <NavigationContainer theme={navTheme}>
        <StatusBar style={t.dark ? 'light' : 'dark'} />
        <Tab.Navigator
          initialRouteName="Home"
          screenOptions={({ route }) => ({
            headerShown: false,
            tabBarActiveTintColor: t.primary,
            tabBarInactiveTintColor: t.muted,
            tabBarStyle: { backgroundColor: t.bg, borderTopColor: t.border },
            tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
            tabBarIcon: ({ color, size, focused }) => <Ionicons name={(focused ? ICONS[route.name] : `${ICONS[route.name]}-outline`) as IconName} size={size} color={color} />,
          })}
        >
          <Tab.Screen name="Home" component={HomeScreen} />
          <Tab.Screen name="Tasks" component={TasksScreen} />
          <Tab.Screen name="Focus" component={FocusScreen} />
          <Tab.Screen name="Shield" component={ShieldScreen} />
          <Tab.Screen name="Analytics" component={AnalyticsScreen} />
        </Tab.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
