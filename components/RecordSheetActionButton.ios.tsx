import { Button, Host } from '@expo/ui/swift-ui'
import {
  buttonBorderShape,
  buttonStyle,
  controlSize,
  labelStyle,
  tint,
} from '@expo/ui/swift-ui/modifiers'
import { Colors } from '@/constants/Colors'
import type { RecordSheetActionButtonProps } from './RecordSheetActionButton'

export default function RecordSheetActionButton({
  label,
  onPress,
  systemImage,
  prominent = false,
  destructive = false,
  compact = false,
}: RecordSheetActionButtonProps) {
  return (
    <Host matchContents colorScheme="dark">
      <Button
        label={label}
        systemImage={systemImage}
        onPress={onPress}
        role={destructive ? 'destructive' : 'default'}
        modifiers={[
          buttonStyle(prominent ? 'glassProminent' : 'glass'),
          buttonBorderShape(systemImage ? 'circle' : 'capsule'),
          controlSize(compact ? 'regular' : 'large'),
          ...(systemImage ? [labelStyle('iconOnly')] : []),
          ...(prominent ? [tint(Colors.emerald700)] : []),
          ...(destructive ? [tint(Colors.rose400)] : []),
        ]}
      />
    </Host>
  )
}
