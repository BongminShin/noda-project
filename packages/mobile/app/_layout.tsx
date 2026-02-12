import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StyleSheet } from 'react-native';
import { Colors } from '@/constants/theme';
import { initLocalDb } from '@/db';
import { useAuthStore } from '@/store/auth';
import { startBackgroundSync, stopBackgroundSync } from '@/sync';

export default function RootLayout() {
  const [dbReady, setDbReady] = useState(false);
  const hydrate = useAuthStore((s) => s.hydrate);

  useEffect(() => {
    initLocalDb();
    setDbReady(true);
    hydrate();
    startBackgroundSync();
    return () => stopBackgroundSync();
  }, []);

  if (!dbReady) return null;

  return (
    <GestureHandlerRootView style={styles.container}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: Colors.bg },
          headerTintColor: Colors.text,
          headerTitleStyle: { fontWeight: '600' },
          contentStyle: { backgroundColor: Colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="login"
          options={{ headerShown: false, presentation: 'fullScreenModal' }}
        />
        <Stack.Screen
          name="workflow/[id]"
          options={{ title: 'Workflow Builder' }}
        />
        <Stack.Screen
          name="role/[id]"
          options={{ title: 'Role Editor' }}
        />
        <Stack.Screen
          name="run/[id]"
          options={{ title: 'Run Detail' }}
        />
      </Stack>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
});
