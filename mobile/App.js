import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ChatScreen from './src/screens/ChatScreen';
import * as NavigationBar from 'expo-navigation-bar';

export default function App() {
  useEffect(() => {
    async function configureNavigationBar() {
      if (Platform.OS === 'android') {
        try {
          // Hide the navigation bar and set it to sticky-immersive behavior
          await NavigationBar.setVisibilityAsync('hidden');
          await NavigationBar.setBehaviorAsync('sticky-immersive');
        } catch (error) {
          console.warn('Error setting navigation bar behavior:', error);
        }
      }
    }
    configureNavigationBar();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ChatScreen />
        <StatusBar hidden={true} />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
});
