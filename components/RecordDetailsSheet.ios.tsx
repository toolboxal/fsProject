import { useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { BottomSheet, Group, Host, RNHostView } from '@expo/ui/swift-ui'
import {
  preferredColorScheme,
  presentationBackgroundInteraction,
  presentationDetents,
  presentationDragIndicator,
} from '@expo/ui/swift-ui/modifiers'
import type { RecordDetailsSheetProps } from './RecordDetailsSheet'
import { recordSheetPresentation } from '@/modules/record-sheet'

export default function RecordDetailsSheet({
  visible,
  onClose,
  onDismiss,
  children,
  followUp,
}: RecordDetailsSheetProps) {
  const [isMedium, setIsMedium] = useState(true)
  const presentation = recordSheetPresentation(isMedium && !followUp ? 0.50 : 0)
  const lastVisibleContent = useRef(children)
  if (visible) lastVisibleContent.current = children

  return (
    <Host style={styles.anchor} pointerEvents="box-none" colorScheme="dark">
      <BottomSheet
        isPresented={visible}
        onIsPresentedChange={(presented) => {
          if (!presented) onClose()
        }}
        onDismiss={() => {
          setIsMedium(true)
          onDismiss?.()
        }}
      >
        <Group
          modifiers={[
            presentationDetents(followUp ? ['large'] : ['medium', 'large'], {
              onSelectionChange: (detent) => setIsMedium(detent === 'medium'),
            }),
            presentationBackgroundInteraction(
              followUp
                ? 'disabled'
                : { type: 'enabledUpThrough', detent: 'medium' },
            ),
            presentationDragIndicator('visible'),
            preferredColorScheme('dark'),
            ...(presentation ? [presentation] : []),
          ]}
        >
          <RNHostView>
            <View style={styles.content}>
              {visible ? children : lastVisibleContent.current}
            </View>
          </RNHostView>
        </Group>
      </BottomSheet>
    </Host>
  )
}

const styles = StyleSheet.create({
  anchor: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 1,
    height: 1,
  },
  content: { flex: 1, backgroundColor: 'transparent' },
})
