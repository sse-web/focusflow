import React from 'react';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from './src/theme';
import TasksScreen from './src/screens/TasksScreen';
import ComingSoon from './src/screens/ComingSoon';

const Tab = createBottomTabNavigator();
type IconName = React.ComponentProps<typeof Ionicons>['name'];
const ICONS: Record<string, IconName> = { Home: 'home', Tasks: 'checkbox', Focus: 'timer', Shield: 'shield-checkmark', Analytics: 'stats-chart' };

export default function App() {
  const t = useTheme();
  const base = t.dark ? DarkTheme : DefaultTheme;
  const navTheme = { ...base, colors: { ...base.colors, background: t.bg, card: t.card, text: t.text, border: t.border, primary: t.primary } };
  return (
    <SafeAreaProvider>
      <NavigationContainer theme={navTheme}>
        <StatusBar style={t.dark ? 'light' : 'dark'} />
        <Tab.Navigator
          initialRouteName="Tasks"
          screenOptions={({ route }) => ({
            headerShown: false,
            tabBarActiveTintColor: t.primary,
            tabBarInactiveTintColor: t.muted,
            tabBarIcon: ({ color, size }) => <Ionicons name={ICONS[route.name]} size={size} color={color} />,
          })}
        >
          <Tab.Screen name="Home">{() => <ComingSoon title="Home dashboard" step="Step 4" />}</Tab.Screen>
          <Tab.Screen name="Tasks" component={TasksScreen} />
          <Tab.Screen name="Focus">{() => <ComingSoon title="Focus timer" step="Step 2" />}</Tab.Screen>
          <Tab.Screen name="Shield">{() => <ComingSoon title="App blocking Shield" step="Step 3" />}</Tab.Screen>
          <Tab.Screen name="Analytics">{() => <ComingSoon title="Analytics" step="Step 4" />}</Tab.Screen>
        </Tab.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
