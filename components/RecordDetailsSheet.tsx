import type { ReactNode } from 'react'
import { Modal, Pressable, StyleSheet, View } from 'react-native'

export type RecordDetailsSheetProps = {
  visible: boolean
  onClose: () => void
  onDismiss?: () => void
  children: ReactNode
  followUp: boolean
}

export default function RecordDetailsSheet({
  visible,
  onClose,
  children,
}: RecordDetailsSheetProps) {
  return (
    <Modal
      animationType="fade"
      transparent
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        <Pressable style={styles.overlay} onPress={onClose} />
        {children}
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  overlay: {
    flex: 1,
    width: '100%',
  },
})
