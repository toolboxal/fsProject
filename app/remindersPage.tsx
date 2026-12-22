import {
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  TouchableWithoutFeedback,
  Platform,
  View,
  TextInput as RNTextInput,
} from 'react-native'
import Text from '@/components/Text'
import TextInput from '@/components/TextInput'

import { useState, useEffect, useRef } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Colors } from '@/constants/Colors'
import { Controller, useForm } from 'react-hook-form'
import { db } from '@/drizzle/db'
import { reminders } from '@/drizzle/schema'
import { useQueryClient, useQuery } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { format } from 'date-fns'
import { Stack, useRouter } from 'expo-router'
import { useTranslations } from '@/app/_layout'
import { useActionSheet } from '@expo/react-native-action-sheet'
import { eq, desc } from 'drizzle-orm'
import { toast } from 'sonner-native'
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons'

type NoteEditor = { mode: 'add' } | { mode: 'edit'; id: number }

const remindersPage = () => {
  const router = useRouter()
  const i18n = useTranslations()
  const [editor, setEditor] = useState<NoteEditor | null>(null)
  const queryClient = useQueryClient()
  const inputRef = useRef<RNTextInput>(null)

  const { data: remindersData } = useQuery({
    queryKey: ['reminders'],
    queryFn: () =>
      db.select().from(reminders).orderBy(desc(reminders.created_at)),
  })

  const {
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      reminder: '',
    },
  })

  // Animation values
  const height = useSharedValue(0)
  const opacity = useSharedValue(0)

  useEffect(() => {
    if (editor) {
      height.value = withTiming(150, { duration: 300 })
      opacity.value = withTiming(1, { duration: 300 })
      // Focus the input after animation starts
      const focusTimeout = setTimeout(() => {
        inputRef.current?.focus()
      }, 100)
      return () => clearTimeout(focusTimeout)
    } else {
      height.value = withTiming(0, { duration: 300 })
      opacity.value = withTiming(0, { duration: 300 })
    }
  }, [editor])

  const animatedStyle = useAnimatedStyle(() => {
    return {
      height: height.value,
      opacity: opacity.value,
      overflow: 'hidden',
      marginTop: 5,
      borderWidth: 1,
      borderColor: Colors.primary400,
      padding: 10,
      paddingTop: Platform.OS === 'android' ? 0 : 10,
      borderRadius: 12,
      backgroundColor: Colors.white,
      position: 'relative',
    }
  })

  const closeEditor = (discardDraft = true) => {
    if (discardDraft) reset()
    setEditor(null)
    Keyboard.dismiss()
  }

  const toggleEditor = () => {
    if (editor) {
      closeEditor(editor.mode === 'edit')
    } else {
      setEditor({ mode: 'add' })
    }
  }

  const onSubmit = async (data: { reminder: string }) => {
    if (!editor) return

    if (!data.reminder) {
      setError('reminder', {
        type: 'required',
        message: 'cannot be blank',
      })
      return
    }
    try {
      if (editor.mode === 'edit') {
        const result = await db
          .update(reminders)
          .set({ reminder: data.reminder })
          .where(eq(reminders.id, editor.id))

        if (result.changes === 0) {
          setError('reminder', {
            type: 'manual',
            message: 'This note no longer exists',
          })
          return
        }
      } else {
        await db.insert(reminders).values({
          reminder: data.reminder,
          created_at: new Date(),
        })
      }
      queryClient.invalidateQueries({
        queryKey: ['reminders'],
      })
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
      closeEditor()
    } catch (error) {
      console.error('Failed to save reminder:', error)
      setError('reminder', {
        type: 'manual',
        message: 'Failed to save reminder',
      })
    }
  }

  const { showActionSheetWithOptions } = useActionSheet()

  const handleActionSheet = (reminderInfo: {
    id: number
    reminder: string
    created_at: Date
  }) => {
    const title = reminderInfo.reminder.slice(0, 22) + '...'
    const options = ['Edit', 'Delete', 'Cancel']
    const editButtonIndex = 0
    const destructiveButtonIndex = 1
    const cancelButtonIndex = 2
    showActionSheetWithOptions(
      {
        title,
        options,
        destructiveButtonIndex,
        cancelButtonIndex,
      },
      (selectedIndex: number | undefined) => {
        switch (selectedIndex) {
          case editButtonIndex:
            reset(
              { reminder: reminderInfo.reminder },
              { keepDefaultValues: true },
            )
            setEditor({ mode: 'edit', id: reminderInfo.id })
            break
          case destructiveButtonIndex:
            handleDeleteSingleReminder(reminderInfo.id)
            break
          case cancelButtonIndex:
            break
        }
      },
    )
  }

  const handleDeleteSingleReminder = async (reminderId: number) => {
    await db.delete(reminders).where(eq(reminders.id, reminderId))
    if (editor?.mode === 'edit' && editor.id === reminderId) {
      closeEditor()
    }
    queryClient.invalidateQueries({ queryKey: ['reminders'] })
    toast.custom(
      <View
        style={{
          alignSelf: 'center',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 4,
          backgroundColor: Colors.primary950,
          width: 240,
          paddingHorizontal: 8,
          paddingVertical: 10,
          borderRadius: 8,
        }}
      >
        <MaterialCommunityIcons
          name="delete"
          size={23}
          color={Colors.rose500}
        />
        <Text
          style={{
            fontFamily: 'IBM-Regular',
            fontSize: 15,
            color: Colors.white,
          }}
        >
          Reminder deleted
        </Text>
      </View>,
      {
        duration: 3000,
      },
    )
  }

  return (
    <SafeAreaView
      style={{
        flex: 1,
        backgroundColor: Colors.primary50,
      }}
      edges={['top', 'left', 'right']}
    >
      {Platform.OS === 'ios' ? (
        <>
          <Stack.Toolbar placement="left">
            <Stack.Toolbar.Button
              disabled={isSubmitting}
              tintColor={Colors.emerald800}
              onPress={toggleEditor}
            >
              {editor ? 'Cancel' : 'Add'}
            </Stack.Toolbar.Button>
          </Stack.Toolbar>
          <Stack.Toolbar placement="right">
            <Stack.Toolbar.Button
              tintColor={Colors.primary600}
              onPress={() => router.dismiss()}
            >
              {i18n.t('options.closeBtn')}
            </Stack.Toolbar.Button>
          </Stack.Toolbar>
        </>
      ) : (
        <View style={styles.header}>
          <View style={styles.headerSide}>
            <Pressable
              accessibilityRole="button"
              disabled={isSubmitting}
              onPress={toggleEditor}
              style={styles.headerButton}
            >
              <Text
                style={{
                  color: Colors.emerald800,
                  fontFamily: 'IBM-Medium',
                  fontSize: 18,
                }}
              >
                {editor ? 'Cancel' : 'Add'}
              </Text>
            </Pressable>
          </View>
          <Text accessibilityRole="header" style={styles.headerTitle}>
            notes
          </Text>
          <View style={[styles.headerSide, styles.headerRight]}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                router.dismiss()
              }}
              style={styles.headerButton}
            >
              <Text
                style={{
                  fontFamily: 'IBM-Regular',
                  color: Colors.primary600,
                }}
              >
                {i18n.t('options.closeBtn')}
              </Text>
            </Pressable>
          </View>
        </View>
      )}
      <SafeAreaView edges={['bottom']} style={styles.body}>
        <TouchableWithoutFeedback
          onPress={() => {
            if (isSubmitting) return
            if (editor?.mode === 'add') {
              closeEditor(false)
            } else {
              Keyboard.dismiss()
            }
          }}
        >
          <View style={{ flex: 1 }}>
            <Animated.View
              style={animatedStyle}
              pointerEvents={editor ? 'auto' : 'none'}
            >
              {errors['reminder'] && (
                <Text style={styles.errorText}>
                  {errors['reminder']?.message?.toString()}
                </Text>
              )}
              <Controller
                control={control}
                name="reminder"
                render={({ field: { value, onChange, onBlur } }) => (
                  <TextInput
                    ref={inputRef}
                    editable={!isSubmitting}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    placeholder="notes or reminders"
                    placeholderTextColor={Colors.primary200}
                    autoComplete="off"
                    autoCorrect={true}
                    autoCapitalize="sentences"
                    selectionColor={Colors.primary950}
                    style={styles.input}
                    multiline
                    numberOfLines={4}
                  />
                )}
              />
              <Pressable
                onPress={handleSubmit(onSubmit)}
                disabled={isSubmitting}
                style={styles.submitBtn}
              >
                <Text
                  style={{
                    color: Colors.white,
                    fontFamily: 'IBM-Regular',
                    fontSize: 14,
                  }}
                >
                  {editor?.mode === 'edit' ? 'Save' : 'Submit'}
                </Text>
              </Pressable>
            </Animated.View>
            {remindersData && remindersData.length > 0 ? (
              <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingBottom: 15, marginTop: 5 }}
              >
                {remindersData?.map((reminder) => (
                  <Pressable
                    key={reminder.id}
                    disabled={isSubmitting}
                    style={styles.reminderItem}
                    onLongPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid)
                      handleActionSheet(reminder)
                    }}
                  >
                    <Text style={styles.reminderItemDate}>
                      {format(
                        new Date(reminder.created_at),
                        'dd MMM yyyy | HH:mm',
                      )}
                    </Text>
                    <Text style={styles.reminderItemTxt}>
                      {reminder.reminder}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : (
              <Text
                style={{
                  fontFamily: 'IBM-Regular',
                  fontSize: 18,
                  textAlign: 'center',
                  color: Colors.primary500,
                }}
              >
                No reminders found. Add one now.
              </Text>
            )}
          </View>
        </TouchableWithoutFeedback>
      </SafeAreaView>
    </SafeAreaView>
  )
}

export default remindersPage
const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.primary200,
  },
  headerSide: {
    flex: 1,
    alignItems: 'flex-start',
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  headerButton: {
    minWidth: 44,
    minHeight: 44,
    maxWidth: '100%',
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 100,
    backgroundColor: Colors.white,
  },
  headerTitle: {
    color: Colors.primary600,
    fontSize: 17,
    fontWeight: '600',
  },
  body: {
    flex: 1,
    backgroundColor: Colors.primary100,
    padding: 10,
  },
  input: {
    fontFamily: 'IBM-Regular',
    fontSize: 18,
    color: Colors.primary950,
    backgroundColor: Colors.white,
    height: 100,
  },
  submitBtn: {
    marginTop: 3,
    padding: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 100,
    backgroundColor: Colors.primary950,
    width: '20%',
    alignSelf: 'flex-end',
  },
  errorText: {
    fontFamily: 'IBM-Bold',
    fontSize: 11,
    color: Colors.rose400,
    position: 'absolute',
    top: 1,
    left: 10,
    zIndex: 1,
  },
  reminderItem: {
    padding: 15,
    backgroundColor: Colors.white,
    borderRadius: 8,
    marginBottom: 10,
    shadowColor: Colors.primary950,
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 1,
    elevation: 5,
  },
  reminderItemDate: {
    fontFamily: 'IBM-Medium',
    fontSize: 12,
    color: Colors.primary400,
    alignSelf: 'flex-end',
    marginBottom: 3,
  },
  reminderItemTxt: {
    fontFamily: 'IBM-Regular',
    fontSize: 16,
    color: Colors.emerald800,
  },
})
