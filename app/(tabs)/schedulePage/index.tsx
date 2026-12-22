import { useCallback, useState } from 'react'
import {
  StyleSheet,
  View,
  Button,
  ScrollView,
  ActivityIndicator,
  Pressable,
  Platform,
  RefreshControl,
} from 'react-native'
import Text from '@/components/Text'
import { useRouter } from 'expo-router'
import * as Calendar from 'expo-calendar/legacy'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import * as Haptics from 'expo-haptics'
import { useQuery } from '@tanstack/react-query'
import { storage } from '@/store/storage'
import { Colors } from '@/constants/Colors'
import TabHeaderActions from '@/components/TabHeaderActions'
import NotesFloatingActionButton from '@/components/NotesFloatingActionButton'
import { format, Locale } from 'date-fns'
import { useTranslations } from '@/app/_layout'
import { enUS, es, ja, zhCN, ptBR, fr, ko } from 'date-fns/locale'
import useMyStore from '@/store/store'

const localeMap: Record<string, Locale> = {
  en: enUS,
  es: es,
  ja: ja,
  zh: zhCN,
  ptBR: ptBR,
  fr: fr,
  ko: ko,
}

const createCalendar = async () => {
  const newCalendarID = await Calendar.createCalendarAsync({
    title: 'FsPalCalendar',
    color: Colors.emerald500,
    entityType: Calendar.EntityTypes.EVENT,
    name: 'FsPalCalendar',
    ownerAccount: 'personal',
    accessLevel: Calendar.CalendarAccessLevel.OWNER,
    source:
      Platform.OS === 'android'
        ? { isLocalAccount: true, name: 'FsPalCalendar', type: 'local' }
        : undefined,
  })
  return newCalendarID
}

const fetchCalendarEvents = async () => {
  const { status } = await Calendar.requestCalendarPermissionsAsync()
  if (status !== 'granted') {
    throw new Error('Calendar permission not granted')
  }
  // console.log('fetching calendars.....')
  const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT)
  // console.log('all calendars ----> ', calendars)
  const fsPalCalendar = calendars.find(
    (calendar) => calendar.title === 'FsPalCalendar',
  )
  // console.log('fsPalCalendar ----> ', fsPalCalendar)
  if (!fsPalCalendar) {
    const newCalendarID = await createCalendar()
    storage.set('calendar.id', newCalendarID)
  } else {
    storage.set('calendar.id', fsPalCalendar.id)
  }

  // Get events for the next 365 days
  const startDate = new Date()
  const endDate = new Date()
  endDate.setDate(endDate.getDate() + 365)
  const calendarEvents = await Calendar.getEventsAsync(
    [storage.getString('calendar.id')!],
    startDate,
    endDate,
  )
  // console.log('events --->', calendarEvents)
  return calendarEvents
}

async function createCalendarEvent() {
  const id = storage.getString('calendar.id')
  const event = await Calendar.createEventInCalendarAsync(
    { calendarId: id },
    { startNewActivityTask: false },
  )
  // console.log('storage id -------> ', id)
}

const schedulePage = () => {
  const router = useRouter()
  const { bottom } = useSafeAreaInsets()
  const [refreshing, setRefreshing] = useState(false)
  const i18n = useTranslations()
  const lang = useMyStore((state) => state.language)

  const {
    data: events = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['calendar-events'],
    queryFn: fetchCalendarEvents,
    refetchInterval: 600000,
  })

  const handleCreateCalendarEvent = useCallback(async () => {
    await createCalendarEvent()
    refetch()
  }, [refetch])

  const onRefresh = useCallback(async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
    setRefreshing(true)
    await refetch()
    setRefreshing(false)
  }, [refetch])

  const scrollBottomPadding =
    Platform.OS === 'android' ? bottom + 100 : 24
  const fabBottom = Platform.OS === 'android' ? 95 : 100

  const newScheduleLabel = i18n.t('schedule.tabHeaderLeft')
  const optionsLabel = i18n.t('schedule.tabHeaderRight')

  const openNewSchedule = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    handleCreateCalendarEvent()
  }, [handleCreateCalendarEvent])

  const openOptions = useCallback(() => {
    router.navigate('/(options)/optionsPage')
  }, [router])

  const headerActions = (
    <TabHeaderActions
      leftLabel={newScheduleLabel}
      onLeftPress={openNewSchedule}
      rightLabel={optionsLabel}
      onRightPress={openOptions}
    />
  )

  // Format events into sections
  const formatEvents = () => {
    if (events.length === 0) return { upcoming: [], later: [] }

    return {
      upcoming: events.slice(0, 1),
      later: events.slice(1),
    }
  }

  const { upcoming, later } = formatEvents()

  if (isLoading) {
    return (
      <View style={styles.container}>
        {headerActions}
        <ActivityIndicator size="large" color={Colors.emerald600} />
        <Text style={styles.noEvents}>Loading events...</Text>
      </View>
    )
  }

  if (error) {
    return (
      <View style={styles.container}>
        {headerActions}
        <Text style={styles.errorText}>
          Error:{' '}
          {error instanceof Error ? error.message : 'Failed to load events'}
        </Text>
        <Text
          style={{
            fontFamily: 'IBM-Regular',
            fontSize: 16,
            color: Colors.primary600,
            textAlign: 'center',
          }}
        >{`To grant access, go to app's Options > Settings > Permissions > Location and Calendar`}</Text>
      </View>
    )
  }

  return (
    <SafeAreaView
      style={styles.container}
      collapsable={false}
      edges={Platform.OS === 'android' ? ['bottom'] : []}
    >
      {headerActions}
      <Text style={styles.eventReminder}>
        {i18n.t('schedule.eventReminder')}
      </Text>
      <ScrollView
        style={styles.eventList}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          paddingBottom: scrollBottomPadding,
          backgroundColor: Colors.primary50,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.emerald400}
            colors={[Colors.emerald400]} // Android
            progressBackgroundColor={Colors.emerald50} // Android
          />
        }
      >
        {events.length === 0 ? (
          <Text style={styles.noEvents}>
            {i18n.t('schedule.backgroundTxt1')}
          </Text>
        ) : (
          <View>
            <Text style={styles.sectionHeader}>
              {i18n.t('schedule.upcomingHeader')}
            </Text>
            {upcoming.map((event, index) => (
              <Pressable
                key={event.id + index}
                style={({ pressed }) => {
                  return [
                    styles.eventItem,
                    {
                      backgroundColor: pressed
                        ? Colors.emerald100
                        : Colors.emerald50,
                    },
                  ]
                }}
                onLongPress={async () => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
                  await Calendar.editEventInCalendarAsync(
                    {
                      id: event.id,
                      instanceStartDate: event.startDate,
                    },
                    { startNewActivityTask: false },
                  )

                  refetch()
                }}
              >
                <Text style={styles.eventDate}>
                  {format(event.startDate, 'EEEE, dd MMM yyyy', {
                    locale: localeMap[lang] || enUS,
                  })}
                </Text>
                <Text style={styles.eventTime}>
                  {format(event.startDate, 'h:mmb', {
                    locale: localeMap[lang] || enUS,
                  })}
                </Text>
                <Text style={styles.eventTitle}>{event.title}</Text>
                <Text style={styles.eventNotes}>
                  {event.notes || i18n.t('schedule.noAddNotes')}
                </Text>
              </Pressable>
            ))}

            {later.length > 0 && (
              <View>
                <Text
                  style={[
                    styles.sectionHeader,
                    { fontSize: 16, color: Colors.primary700 },
                  ]}
                >
                  {i18n.t('schedule.subsequentHeader')}
                </Text>
                {later.map((event, index) => (
                  <Pressable
                    key={event.id + index * 99999}
                    style={({ pressed }) => {
                      return [
                        styles.eventItem,
                        styles.laterEvent,
                        {
                          backgroundColor: pressed
                            ? Colors.primary100
                            : Colors.primary50,
                        },
                      ]
                    }}
                    onLongPress={async () => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
                      await Calendar.editEventInCalendarAsync(
                        {
                          id: event.id,
                          instanceStartDate: event.startDate,
                        },
                        { startNewActivityTask: false },
                      )

                      refetch()
                    }}
                  >
                    <Text style={styles.eventDate}>
                      {format(event.startDate, 'EEEE, dd MMM yyyy', {
                        locale: localeMap[lang] || enUS,
                      })}
                    </Text>
                    <Text style={styles.eventTime}>
                      {format(event.startDate, 'h:mmb', {
                        locale: localeMap[lang] || enUS,
                      })}
                    </Text>
                    <Text style={styles.eventTitle}>{event.title}</Text>
                    <Text style={styles.eventNotes}>
                      {event.notes || i18n.t('schedule.noAddNotes')}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        )}
        {events.length !== 0 && (
          <Text style={styles.fyiTxt}>{i18n.t('schedule.fyiTxt')}</Text>
        )}
      </ScrollView>
      <NotesFloatingActionButton
        style={{
          position: Platform.OS === 'ios' ? 'absolute' : 'fixed',
          bottom: fabBottom,
          alignSelf: 'flex-end',
          marginRight: -5,
        }}
        onPress={() => {
          router.push('/remindersPage')
        }}
      />
    </SafeAreaView>
  )
}

export default schedulePage

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.primary50,
    paddingHorizontal: 15,
  },

  eventList: {
    flex: 1,
    marginBottom: 16,
  },
  eventItem: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    marginBottom: 8,
    borderRadius: 8,
    borderLeftWidth: 2,
    borderLeftColor: Colors.emerald300,
    borderBottomWidth: 2,
    borderBottomColor: Colors.emerald300,
  },
  eventDate: {
    fontFamily: 'IBM-SemiBold',
    color: Colors.primary600,
    fontSize: 16,
  },
  eventTime: {
    fontFamily: 'IBM-Medium',
    color: Colors.primary600,
    fontSize: 14,
  },
  eventTitle: {
    fontFamily: 'IBM-SemiBold',
    color: Colors.emerald800,
    fontSize: 17,
    marginBottom: 4,
  },
  eventNotes: {
    fontFamily: 'IBM-Regular',
    color: Colors.primary600,
    fontSize: 14,
  },
  noEvents: {
    fontFamily: 'IBM-SemiBold',
    fontSize: 20,
    textAlign: 'center',
    color: Colors.primary300,
    marginTop: 20,
  },
  errorText: {
    color: 'red',
    textAlign: 'center',
    marginVertical: 20,
    fontFamily: 'IBM-Regular',
    fontSize: 16,
  },
  sectionHeader: {
    fontSize: 22,
    fontFamily: 'IBM-MediumItalic',
    color: Colors.primary600,
    marginVertical: 10,
    paddingHorizontal: 5,
  },
  laterEvent: {
    borderLeftColor: Colors.primary200,
    borderBottomWidth: 2,
    borderBottomColor: Colors.primary200, // slightly lighter border for later events
  },
  fyiTxt: {
    marginTop: 20,
    paddingHorizontal: 5,
    fontFamily: 'IBM-Italic',
    fontSize: 12,
    color: Colors.primary500,
    textAlign: 'center',
  },
  eventReminder: {
    marginTop: 7,
    marginBottom: 5,
    // paddingHorizontal: 5,
    fontFamily: 'IBM-Regular',
    fontSize: 14,
    color: Colors.primary500,
    textAlign: 'left',
    lineHeight: 16,
  },
})
