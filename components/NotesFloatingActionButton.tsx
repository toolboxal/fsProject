import FontAwesome6 from '@expo/vector-icons/FontAwesome6'
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native'
import { Colors } from '@/constants/Colors'
import FloatingActionButton from './FloatingActionButton'

type Props = {
  onPress: () => void
  style?: StyleProp<ViewStyle>
  fallbackStyle?: StyleProp<ViewStyle>
  size?: number
}

export default function NotesFloatingActionButton({
  onPress,
  style,
  fallbackStyle = styles.button,
  size = 58,
}: Props) {
  return (
    <FloatingActionButton
      label="Notes"
      systemImage="square.and.pencil"
      tintColor={Colors.emerald800}
      onPress={onPress}
      style={style}
      fallbackStyle={fallbackStyle}
      size={size}
    >
      <FontAwesome6 name="pen-to-square" size={24} color={Colors.emerald400} />
    </FloatingActionButton>
  )
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: Colors.emerald900,
    borderRadius: 100,
    borderWidth: 2,
    borderColor: Colors.primary300,
    opacity: 0.85,
    width: 58,
    height: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
})
