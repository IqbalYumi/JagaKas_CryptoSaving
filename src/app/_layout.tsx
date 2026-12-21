import { AuthProvider, useAuth } from '@/context/AuthContext';
import { FinanceProvider } from '@/context/FinanceContext';
import { registerForPushNotificationsAsync } from '@/services/notificationService';
import * as Notifications from 'expo-notifications';
import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, View } from 'react-native';

const ALLOWED_ROUTES = ['/', '/add-transaction', '/settings', '/notifications'] as const;
type AllowedRoute = (typeof ALLOWED_ROUTES)[number];

function extractValidRoute(response: Notifications.NotificationResponse): AllowedRoute | null {
  const rawRoute = response.notification.request.content.data?.route;
  if (typeof rawRoute === 'string' && ALLOWED_ROUTES.includes(rawRoute as AllowedRoute)) {
    return rawRoute as AllowedRoute;
  }
  return null;
}

function RootLayoutNav() {
  const { session, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  const lastHandledIdRef = useRef<string | null>(null);
  const pendingRouteRef = useRef<AllowedRoute | null>(null);

  // 1. Auth guard + eksekusi rute notifikasi yang tertunda setelah login siap
  useEffect(() => {
    if (isLoading) return;

    const inLoginScreen = (segments[0] as string) === 'login';

    if (!session && !inLoginScreen) {
      router.replace('/login' as any);
      return;
    }

    if (session && inLoginScreen) {
      if (pendingRouteRef.current) {
        const target = pendingRouteRef.current;
        pendingRouteRef.current = null;
        router.replace(target as any);
      } else {
        router.replace('/' as any);
      }
      return;
    }

    if (session && pendingRouteRef.current) {
      const target = pendingRouteRef.current;
      pendingRouteRef.current = null;
      router.push(target as any);
    }
  }, [session, isLoading, segments]);

  // 2. Registrasi Push Token ketika user sudah login
  useEffect(() => {
    if (!session) return;
    registerForPushNotificationsAsync().then((result) => {
      if (result.error) {
        console.log('[Notification Setup]:', result.error);
      }
    });
  }, [session]);

  // 3. Listener notifikasi masuk & respons tap (foreground, background, cold start)
  useEffect(() => {
    const handleResponse = (response: Notifications.NotificationResponse | null) => {
      if (!response) return;

      const notifId = response.notification.request.identifier;
      if (lastHandledIdRef.current === notifId) return;
      lastHandledIdRef.current = notifId;

      const targetRoute = extractValidRoute(response);
      if (!targetRoute) return;

      if (isLoading || !session) {
        pendingRouteRef.current = targetRoute;
      } else {
        router.push(targetRoute as any);
      }
    };

    // Tangani cold start (aplikasi dibuka dari tap notifikasi saat tertutup)
    Notifications.getLastNotificationResponseAsync().then(handleResponse);

    // Log notifikasi saat diterima ketika aplikasi aktif di layar
    const receivedSubscription = Notifications.addNotificationReceivedListener((notification) => {
      console.log('[Notifikasi Diterima]:', {
        title: notification.request.content.title,
        body: notification.request.content.body,
        data: notification.request.content.data,
      });
    });

    // Tangani tap notifikasi saat aplikasi di foreground atau background
    const responseSubscription = Notifications.addNotificationResponseReceivedListener(handleResponse);

    return () => {
      receivedSubscription.remove();
      responseSubscription.remove();
    };
  }, [session, isLoading]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8fafc' }}>
        <ActivityIndicator size="large" color="#0f172a" />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#f8fafc' },
      }}
    >
      {/* Rute Autentikasi */}
      <Stack.Screen name="login" />

      {/* Rute Terproteksi */}
      <Stack.Screen name="index" />
      <Stack.Screen
        name="add-transaction"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen
        name="settings"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen
        name="notifications"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <FinanceProvider>
        <RootLayoutNav />
      </FinanceProvider>
    </AuthProvider>
  );
}