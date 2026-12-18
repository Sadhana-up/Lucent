import 'react-native-gesture-handler';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { FONT_MAP, colors } from '../theme/tokens';
import { LucentSplash } from '../features/splash';
import { SplashDoneContext } from '../features/splash/splashState';
import { BallTransitionProvider } from '../components/lucent/transition';
import { CartProvider } from '../lib/cart-context';

// Expo Router SDK 58 uses an ErrorBoundary export, not a +error.tsx route.
export { default as ErrorBoundary } from '../components/lucent/error-boundary';

// Keep the native splash up until fonts are ready; fade it into our first frame.
SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 220, fade: true });

// Module scope survives foreground/resume: the splash plays once per cold start.
let consumedThisColdStart = false;

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(FONT_MAP);
  const fontsReady = fontsLoaded || Boolean(fontError);
  const [showSplash, setShowSplash] = useState(() => !consumedThisColdStart);
  const [appReady, setAppReady] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  // I1: resolve reduce-motion before mounting so the animation never flashes.
  const [motion, setMotion] = useState<boolean | null>(null);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => {
      if (alive) setMotion(v);
    });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!fontsReady) return;
    void SplashScreen.hideAsync();
    setAppReady(true);
  }, [fontsReady]);

  if (!fontsReady || motion === null) return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.night }]} />
  );

  return (
    <GestureHandlerRootView style={styles.flex}>
      <SafeAreaProvider>
        <StatusBar style={showSplash ? 'light' : 'dark'} />
        <SplashDoneContext.Provider value={splashDone}>
          {/* The rolling ball plays the transition, so the native stack animation is off. */}
          <BallTransitionProvider>
            <CartProvider>
              <View style={styles.app}>
                <Stack
                  screenOptions={{
                    headerShown: false,
                    animation: 'none',
                    contentStyle: { backgroundColor: colors.cream },
                  }}
                />
              </View>
            </CartProvider>
          </BallTransitionProvider>
          {showSplash && (
            <LucentSplash
              reduceMotion={motion}
              ready={appReady}
              minDuration={1500}
              skippable
              onDone={() => {
                consumedThisColdStart = true;
                setSplashDone(true);
                setShowSplash(false);
              }}
            />
          )}
        </SplashDoneContext.Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  app: { flex: 1, backgroundColor: colors.cream },
});