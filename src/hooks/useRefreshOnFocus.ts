import { useCallback } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';

/** Refresh when opening a screen or returning from an external browser/payment app. */
export function useRefreshOnFocus(reload: () => void | Promise<void>) {
  useFocusEffect(useCallback(() => {
    void reload();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void reload();
    });
    return () => subscription.remove();
  }, [reload]));
}
