import { memo, useMemo } from 'react'
import { Platform } from 'react-native'
import { Stack, type NativeStackNavigationOptions } from 'expo-router'
import { Colors } from '@/constants/Colors'
import HeaderActionButton from './HeaderActionButton'

type TabHeaderActionsProps = {
  leftLabel: string
  onLeftPress: () => void
  rightLabel: string
  onRightPress: () => void
  options?: NativeStackNavigationOptions
}

const defaultOptions: NativeStackNavigationOptions = {
  headerTitle: '',
  headerShadowVisible: false,
  headerStyle: { backgroundColor: Colors.primary50 },
}

export default memo(function TabHeaderActions({
  leftLabel,
  onLeftPress,
  rightLabel,
  onRightPress,
  options = defaultOptions,
}: TabHeaderActionsProps) {
  const screenOptions = useMemo<NativeStackNavigationOptions>(
    () =>
      Platform.OS === 'ios'
        ? options
        : {
            ...options,
            headerLeft: () => (
              <HeaderActionButton label={leftLabel} onPress={onLeftPress} />
            ),
            headerRight: () => (
              <HeaderActionButton label={rightLabel} onPress={onRightPress} />
            ),
          },
    [options, leftLabel, onLeftPress, rightLabel, onRightPress],
  )

  return (
    <>
      <Stack.Screen options={screenOptions} />
      {Platform.OS === 'ios' && (
        <>
          <Stack.Toolbar placement="left">
            <Stack.Toolbar.Button
              accessibilityLabel={leftLabel}
              tintColor={Colors.emerald800}
              onPress={onLeftPress}
            >
              {leftLabel}
            </Stack.Toolbar.Button>
          </Stack.Toolbar>
          <Stack.Toolbar placement="right">
            <Stack.Toolbar.Button
              accessibilityLabel={rightLabel}
              tintColor={Colors.emerald800}
              onPress={onRightPress}
            >
              {rightLabel}
            </Stack.Toolbar.Button>
          </Stack.Toolbar>
        </>
      )}
    </>
  )
})
