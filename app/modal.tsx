import { useThemeColor } from '@/hooks/use-theme-color';
import { StyleSheet, View } from 'react-native';

export default function ModalScreen() {
  const backgroundColor = useThemeColor({}, 'background');
  return <View style={[styles.container, { backgroundColor }]} />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
