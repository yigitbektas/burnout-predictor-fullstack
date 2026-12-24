import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

export default function RootLayout() {
  // Web: sayfa dilini bildir ve klavye odağını görünür yap.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    document.documentElement.lang = 'tr';
    const style = document.createElement('style');
    style.textContent =
      '[role="button"]:focus-visible,[role="radio"]:focus-visible,input:focus-visible{outline:3px solid #0B5FFF;outline-offset:2px}';
    document.head.appendChild(style);
    return () => style.remove();
  }, []);

  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={{
          title: 'BurnoutCheck',
          headerStyle: { backgroundColor: '#E8F0F4' },
          headerTintColor: '#0F3D4C',
          headerTitleAlign: 'center',
          headerShadowVisible: false,
        }}
      />
    </Stack>
  );
}
