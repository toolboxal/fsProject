import { useActionSheet } from '@expo/react-native-action-sheet'
import { MenuView, type MenuAction } from '@react-native-menu/menu'
import { Platform, Pressable } from 'react-native'
import type { ReactNode } from 'react'

type Props = {
  actions: (MenuAction & { id: string })[]
  onSelect: (id: string) => void
  children: ReactNode
}

export default function ReportDropdown({ actions, onSelect, children }: Props) {
  const { showActionSheetWithOptions } = useActionSheet()

  if (Platform.OS === 'web') {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          showActionSheetWithOptions(
            {
              options: [...actions.map((action) => action.title), 'Cancel'],
              cancelButtonIndex: actions.length,
            },
            (index) => {
              if (index !== undefined && actions[index]) {
                onSelect(actions[index].id)
              }
            },
          )
        }
      >
        {children}
      </Pressable>
    )
  }

  return (
    <MenuView
      actions={actions}
      onPressAction={({ nativeEvent }) => onSelect(nativeEvent.event)}
    >
      {children}
    </MenuView>
  )
}
