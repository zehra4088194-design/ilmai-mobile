import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

/** Native bottom sheet (Modal). Android back button closes it via onRequestClose. */
export function Sheet({ visible, onClose, title, children, height = '80%' }: { visible: boolean; onClose: () => void; title?: string; children: ReactNode; height?: `${number}%` }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { height, backgroundColor: colors.background, borderColor: colors.border, paddingBottom: insets.bottom }]}>
        <View style={[styles.grab, { backgroundColor: colors.border }]} />
        {title ? <Text variant="heading" style={styles.title}>{title}</Text> : null}
        {children}
      </View>
    </Modal>
  );
}
const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl, borderWidth: 1, paddingTop: 8 },
  grab: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 8 },
  title: { paddingHorizontal: 20, paddingBottom: 8 },
});
