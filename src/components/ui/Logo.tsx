import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { colors } from '@/constants/theme';

/** Selo ICPPD (o mesmo do ícone do app). */
export function Logo({ size = 96 }: { size?: number }) {
  return (
    <View style={[styles.wrap, { width: size, height: size, borderRadius: size / 4 }]}>
      <Image
        source={require('@/assets/images/icon.png')}
        style={{ width: size, height: size }}
        contentFit="cover"
        accessibilityLabel="Logotipo ICPPD"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', backgroundColor: colors.primary, alignSelf: 'center' },
});
