import type { ReactNode } from 'react'
import type { ButtonProps } from '@expo/ui/swift-ui'
import { Pressable, type StyleProp, type ViewStyle } from 'react-native'

export type FloatingActionButtonProps = {
  label: string
  systemImage: NonNullable<ButtonProps['systemImage']>
  onPress: () => void
  size?: number
  prominent?: boolean
  tintColor?: string
  style?: StyleProp<ViewStyle>
  fallbackStyle: StyleProp<ViewStyle>
  children: ReactNode
}

export default function FloatingActionButton({
  label,
  onPress,
  style,
  fallbackStyle,
  children,
}: FloatingActionButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[style, fallbackStyle]}
    >
      {children}
    </Pressable>
  )
}
