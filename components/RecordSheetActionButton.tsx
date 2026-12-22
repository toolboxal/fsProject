import type { ReactNode } from 'react'
import type { ButtonProps } from '@expo/ui/swift-ui'
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native'

export type RecordSheetActionButtonProps = {
  label: string
  onPress: () => void
  systemImage?: ButtonProps['systemImage']
  prominent?: boolean
  destructive?: boolean
  compact?: boolean
  pressRetentionOffset?: PressableProps['pressRetentionOffset']
  style?: StyleProp<ViewStyle>
  children?: ReactNode
}

export default function RecordSheetActionButton({
  label,
  onPress,
  style,
  children,
  pressRetentionOffset,
}: RecordSheetActionButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={style}
      pressRetentionOffset={pressRetentionOffset}
    >
      {children}
    </Pressable>
  )
}
