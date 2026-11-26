import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, LogBox, Animated } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import * as LocalAuthentication from 'expo-local-authentication';
import { LinearGradient } from 'expo-linear-gradient';

// Ignore expo-notifications deprecation and unsupported warnings in Expo Go
LogBox.ignoreLogs([
  'expo-notifications: Android Push notifications',
  'expo-notifications` functionality is not fully supported in Expo Go'
]);

import { initDB } from './src/database/db';
import { WalletProvider } from './src/context/WalletContext';
import { getSetting } from './src/services/expenseService';

import HomeScreen from './src/screens/HomeScreen';
import StatsScreen from './src/screens/StatsScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import BudgetScreen from './src/screens/BudgetScreen';
import CustomSplashScreen from './src/screens/SplashScreen';
import NotificationsScreen from './src/screens/NotificationsScreen';

// Prevent native splash screen from auto-hiding
SplashScreen.preventAutoHideAsync().catch(() => {});

const Stack = createNativeStackNavigator();

export default function App() {
  const [appIsReady, setAppIsReady] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(true);
  const [splashOverlayVisible, setSplashOverlayVisible] = useState(true);
  const splashOpacity = useRef(new Animated.Value(1)).current;

  const handleUnlock = async () => {
    try {
      const result = await LocalAuthentication.authenticateAsync({ 
        promptMessage: "Unlock WalletX to continue",
        cancelLabel: "Cancel",
        disableDeviceFallback: false 
      });
      if (result.success) {
        setIsAuthenticated(true);
      }
    } catch (e) {
      console.warn("Unlock error:", e);
    }
  };

  useEffect(() => {
    async function prepare() {
      try {
        // Run DB init and startup transition in parallel
        await Promise.all([
          initDB(),
          new Promise(resolve => setTimeout(resolve, 3000))
        ]);

        try {
          const lockEnabled = await getSetting('appLock');

          if (lockEnabled === 'true') {
            const hasHardware = await LocalAuthentication.hasHardwareAsync();
            if (hasHardware) {
              const isEnrolled = await LocalAuthentication.isEnrolledAsync();
              if (isEnrolled) {
                setIsAuthenticated(false);
                const result = await LocalAuthentication.authenticateAsync({ 
                  promptMessage: "Unlock WalletX to continue",
                  cancelLabel: "Cancel",
                  disableDeviceFallback: false 
                });
                if (result.success) {
                  setIsAuthenticated(true);
                }
              }
            }
          }
        } catch (authError) {
          console.warn("Auth error:", authError);
        }
      } catch (e) {
        console.warn(e);
      } finally {
        setAppIsReady(true);
      }
    }

    prepare();
  }, []);

  useEffect(() => {
    // Hide native splash screen smoothly once the React tree has mounted
    const hideNativeSplash = async () => {
      try {
        await SplashScreen.hideAsync();
      } catch (e) {
        // Ignore in environments where hideAsync is not needed
      }
    };
    hideNativeSplash();
  }, []);

  // Smooth cross-fade transition from splash screen to main app
  useEffect(() => {
    if (appIsReady) {
      Animated.timing(splashOpacity, {
        toValue: 0,
        duration: 800,
        useNativeDriver: true,
      }).start(() => {
        setSplashOverlayVisible(false);
      });
    }
  }, [appIsReady]);

  return (
    <SafeAreaProvider>
      <AppContent 
        appIsReady={appIsReady} 
        isAuthenticated={isAuthenticated} 
        handleUnlock={handleUnlock}
        splashOverlayVisible={splashOverlayVisible}
        splashOpacity={splashOpacity}
      />
    </SafeAreaProvider>
  );
}

function AppContent({ appIsReady, isAuthenticated, handleUnlock, splashOverlayVisible, splashOpacity }) {
  if (!appIsReady) {
    return <CustomSplashScreen />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#121212' }}>
      {!isAuthenticated ? (
        <LockScreen onUnlock={handleUnlock} />
      ) : (
        <WalletProvider>
          <NavigationContainer>
            <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade' }}>
              <Stack.Screen name="Home" component={HomeScreen} />
              <Stack.Screen name="Stats" component={StatsScreen} />
              <Stack.Screen name="Budget" component={BudgetScreen} />
              <Stack.Screen name="Notifications" component={NotificationsScreen} />
              <Stack.Screen name="Settings" component={SettingsScreen} />
            </Stack.Navigator>
          </NavigationContainer>
        </WalletProvider>
      )}

      {splashOverlayVisible && (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFillObject,
            { opacity: splashOpacity, zIndex: 9999 }
          ]}
        >
          <CustomSplashScreen />
        </Animated.View>
      )}
    </View>
  );
}

const LockScreen = ({ onUnlock }) => {
  return (
    <LinearGradient colors={['#1f2937', '#111827']} style={lockStyles.container}>
      <View style={lockStyles.content}>
        <View style={lockStyles.iconBox}>
          <Feather name="lock" size={44} color="#00D09C" />
        </View>
        <Text style={lockStyles.title}>WalletX Locked</Text>
        <Text style={lockStyles.subtitle}>Authentication required to access your wallet</Text>
        
        <Pressable style={lockStyles.button} onPress={onUnlock}>
          <Text style={lockStyles.buttonText}>Unlock App</Text>
        </Pressable>
      </View>
    </LinearGradient>
  );
};

const lockStyles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    alignItems: 'center',
    padding: 24,
  },
  iconBox: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(0, 208, 156, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: '#9ca3af',
    textAlign: 'center',
    marginBottom: 40,
    maxWidth: 280,
  },
  button: {
    backgroundColor: '#00D09C',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 14,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
});
