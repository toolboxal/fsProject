import { Button, Host } from '@expo/ui/swift-ui'
import {
  buttonBorderShape,
  buttonStyle,
  controlSize,
  labelStyle,
  tint,
} from '@expo/ui/swift-ui/modifiers'
import type { FloatingActionButtonProps } from './FloatingActionButton'

export default function FloatingActionButton({
  label,
  systemImage,
  onPress,
  size = 58,
  prominent = false,
  tintColor,
  style,
}: FloatingActionButtonProps) {
  return (
    <Host
      style={[style, { width: size, height: size }]}
      ignoreSafeArea="container"
    >
      <Button
        label={label}
        systemImage={systemImage}
        onPress={onPress}
        modifiers={[
          buttonStyle(prominent ? 'glassProminent' : 'glass'),
          buttonBorderShape('circle'),
          controlSize(size >= 56 ? 'extraLarge' : 'large'),
          labelStyle('iconOnly'),
          ...(tintColor ? [tint(tintColor)] : []),
        ]}
      />
    </Host>
  )
}
