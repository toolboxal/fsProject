import { Platform, Pressable, StyleSheet, Text } from 'react-native'
import { Colors } from '@/constants/Colors'

type HeaderActionButtonProps = {
  label: string
  onPress: () => void
}

export default function HeaderActionButton({
  label,
  onPress,
}: HeaderActionButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Text numberOfLines={1} style={styles.label}>
        {label}
      </Text>
    </Pressable>
  )
}

const minimumSize = Platform.OS === 'android' ? 48 : 44

const styles = StyleSheet.create({
  button: {
    minWidth: minimumSize,
    minHeight: minimumSize,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.55,
  },
  label: {
    color: Colors.emerald800,
    ...Platform.select({
      ios: { fontSize: 17, fontWeight: '500' as const },
      default: { fontFamily: 'IBM-Medium', fontSize: 18 },
    }),
  },
})
