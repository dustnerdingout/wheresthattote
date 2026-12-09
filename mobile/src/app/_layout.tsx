/**
 * _layout.tsx: wraps every screen. Expo Router turns each file in src/app into a screen:
 *   index.tsx      ->  Home
 *   b/[code].tsx   ->  one bin, like /b/WT-004 (same address as the website's labels)
 *   scan.tsx       ->  the scanner
 *   menu.tsx       ->  Your data: backup, restore, spreadsheet, contact
 *   labels.tsx     ->  Print labels (blank or for bins), with the Amazon supply links
 * This file loads the saved data once and adds the toast area and safe areas (notch, home bar).
 */
import { useEffect } from 'react'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { ToastProvider } from '../components/ui'
import { load } from '../lib/store'
import { C } from '../lib/theme'

export default function Layout() {
  useEffect(() => { load() }, [])
  return (
    <SafeAreaProvider>
      <ToastProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
          <Stack.Screen name="scan" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
          <Stack.Screen name="menu" options={{ presentation: 'modal' }} />
        </Stack>
      </ToastProvider>
    </SafeAreaProvider>
  )
}
