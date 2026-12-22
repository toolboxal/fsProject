import {
  View,
  StyleSheet,
  Pressable,
  ScrollView,
  Platform,
  Appearance,
} from 'react-native'
import Text from '@/components/Text'
import { SafeAreaView } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { router, type NativeStackNavigationOptions } from 'expo-router'
import { Colors } from '@/constants/Colors'
import TabHeaderActions from '@/components/TabHeaderActions'

import { useState, useEffect, useMemo, useCallback, useRef, memo } from 'react'
import { FlashList } from '@shopify/flash-list'
import SingleRecord from '@/components/SingleRecord'

import * as Haptics from 'expo-haptics'
import { storage } from '@/store/storage'
import { differenceInDays } from 'date-fns'
import { useTranslations } from '../../_layout'

import { db } from '@/drizzle/db'
import { TPersonWithTags, TTags } from '@/drizzle/schema'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { checkAndRequestReview } from '@/utils/storeReview'
import DetailsModal from '@/components/DetailsModal'
import NotesFloatingActionButton from '@/components/NotesFloatingActionButton'

const filterOptions = [
  { type: 'all', label: 'All' },
  { type: 'irregular', label: 'hard to find' },
  { type: 'frequent', label: 'frequent visits' },
  { type: 'committed', label: 'established' },
]

type RecordsListHeaderProps = {
  tags: TTags[] | undefined
  selectedTags: number[]
  backupMsg: string
  backupBannerColor: string
  emptyTagsText: string
  onToggleTag: (id: number) => void
}

const RecordsListHeader = memo(function RecordsListHeader({
  tags,
  selectedTags,
  backupMsg,
  backupBannerColor,
  emptyTagsText,
  onToggleTag,
}: RecordsListHeaderProps) {
  return (
    <View>
      <View
        style={{
          backgroundColor: backupBannerColor,
          paddingHorizontal: 5,
          paddingVertical: 3,
        }}
      >
        <Text
          style={{
            fontFamily: 'IBM-Regular',
            fontSize: 12,
            color: Colors.white,
          }}
        >
          {backupMsg}
        </Text>
      </View>
      {tags?.length === 0 ? (
        <Text
          style={{
            color: Colors.primary600,
            fontFamily: 'IBM-Regular',
            fontSize: 12,
            padding: 5,
          }}
        >
          {emptyTagsText}
        </Text>
      ) : (
        <ScrollView
          style={{
            paddingVertical: 6,
            backgroundColor: Colors.primary50,
          }}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 4 }}
        >
          {tags?.map((item) => {
            const selected = selectedTags.includes(item.id)
            return (
              <Pressable
                key={item.id}
                style={[
                  styles.tag,
                  selected && {
                    backgroundColor: Colors.emerald900,
                    borderColor: Colors.emerald900,
                  },
                ]}
                onPress={() => onToggleTag(item.id)}
              >
                <Text
                  style={[styles.tagText, selected && { color: Colors.white }]}
                >
                  {item.tagName}
                </Text>
              </Pressable>
            )
          })}
        </ScrollView>
      )}
    </View>
  )
})

const RecordsPage = () => {
  const colorScheme = Appearance.getColorScheme()
  const [refreshing, setRefreshing] = useState(false)
  const [selectedPersonId, setSelectedPersonId] = useState<number | null>(null)
  const [modalVisible, setModalVisible] = useState(false)
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('')
  const [selectedTags, setSelectedTags] = useState<number[]>([])
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const queryClient = useQueryClient()
  const i18n = useTranslations()

  const lastBackupTimestamp = storage.getString('last_backup_timestamp')
  const diffInDays = lastBackupTimestamp
    ? differenceInDays(new Date(), new Date(lastBackupTimestamp))
    : 0
  // console.log('differenceInDays', diffInDays)
  const backupMsg =
    lastBackupTimestamp && diffInDays >= 1
      ? `Your last attempted backup was ${diffInDays} ${diffInDays === 1 ? 'day' : 'days'} ago.\nBackup to ${Platform.OS === 'ios' ? 'iCloud' : 'Google Drive'} ☁️ at least once a month.`
      : lastBackupTimestamp && diffInDays === 0
        ? `Thank you for backing up your data. 🙏`
        : `⚠️ Your records is your responsibility. Frequently create a backup to your ${Platform.OS === 'ios' ? 'iCloud' : 'Google Drive'}. Go to Options --> create backup`
  const backupBannerColor =
    !lastBackupTimestamp || diffInDays > 60 ? Colors.rose700 : Colors.primary600

  useEffect(() => {
    // storage.delete('last_backup_timestamp')
    checkAndRequestReview()
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current)
      }
    }
  }, [])

  const { data: persons } = useQuery({
    queryKey: ['persons'],
    queryFn: async () => {
      const result = await db.query.Person.findMany({
        with: {
          personsToTags: {
            with: {
              tag: true,
            },
          },
        },
      })
      return result as TPersonWithTags[]
    },
  })
  // console.log(persons)

  const { data: tags } = useQuery({
    queryKey: ['tags'],
    queryFn: async () => {
      const fetchedTags = await db.query.tags.findMany()
      return fetchedTags.sort((a, b) => a.tagName.localeCompare(b.tagName))
    },
  })

  const { flatMapped, stickyHeaderIndices } = useMemo(() => {
    const filteredPersons =
      persons?.filter((person) => {
        const matchesName = person.name
          ?.toLowerCase()
          .includes(debouncedSearchQuery)
        if (selectedTags.length === 0) {
          return matchesName
        }
        const personTagIds = (person.personsToTags || []).map((pt) => pt.tag.id)
        const matchesTags = selectedTags.some((tagId) =>
          personTagIds.includes(tagId),
        )
        return matchesName && matchesTags
      }) || []

    const categoryMap: { [key: string]: TPersonWithTags[] } = {}
    filteredPersons.forEach((person) => {
      const place = person.block || person.street
      if (!categoryMap[place ?? '']) {
        categoryMap[place ?? ''] = []
      }
      categoryMap[place ?? ''].push(person)
    })

    const formattedData = Object.entries(categoryMap).map(
      ([block, person]) => ({
        title: block,
        data: person,
      }),
    )

    const sorted = formattedData.sort((a, b) =>
      a.title.localeCompare(b.title, undefined, {
        numeric: true,
        sensitivity: 'base',
      }),
    )
    const nextFlatMapped = sorted.flatMap((item) => [item.title, ...item.data])
    const nextStickyHeaderIndices = nextFlatMapped
      .map((item, index) => (typeof item === 'string' ? index : null))
      .filter((item) => item !== null) as number[]

    return {
      flatMapped: nextFlatMapped,
      stickyHeaderIndices: nextStickyHeaderIndices,
    }
  }, [persons, debouncedSearchQuery, selectedTags])

  const onRefresh = async () => {
    setRefreshing(true)
    await queryClient.invalidateQueries({ queryKey: ['persons'] })
    setRefreshing(false)
  }

  // Move useCallback hooks outside conditional rendering to comply with Rules of Hooks
  const handleSelectPerson = useCallback((id: number) => {
    setSelectedPersonId(id)
    setModalVisible(true)
  }, [])

  const handleToggleTag = useCallback((id: number) => {
    setSelectedTags((prev) => {
      if (prev.includes(id)) {
        return prev.filter((tagId) => tagId !== id)
      }
      return [...prev, id]
    })
  }, [])

  const renderItem = useCallback(
    ({ item }: { item: string | TPersonWithTags }) => {
      if (typeof item === 'string') {
        // Rendering header
        return <Text style={styles.header}>{item}</Text>
      } else {
        // Render item
        return <SingleRecord item={item} onSelect={handleSelectPerson} />
      }
    },
    [handleSelectPerson],
  )

  const getItemType = useCallback((item: string | TPersonWithTags) => {
    return typeof item === 'string' ? 'sectionHeader' : 'row'
  }, [])

  const searchPlaceholder = i18n.t('records.searchBarPlaceholder')
  const newRecordLabel = i18n.t('records.tabHeaderLeft')
  const optionsLabel = i18n.t('records.tabHeaderRight')

  const openNewRecord = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    router.navigate('/formPage')
  }, [])

  const openOptions = useCallback(() => {
    router.navigate('/(options)/optionsPage')
  }, [])

  const headerOptions = useMemo<NativeStackNavigationOptions>(
    () => ({
      headerTitle: '',
      headerStyle: { backgroundColor: Colors.primary50 },
      headerSearchBarOptions: {
        placement: 'stacked',
        tintColor:
          colorScheme === 'dark' ? Colors.primary400 : Colors.primary700,
        textColor: Colors.primary700,
        hintTextColor: Colors.primary500,
        placeholder: searchPlaceholder,
        barTintColor:
          colorScheme === 'dark' ? Colors.primary300 : Colors.primary200,
        headerIconColor: Colors.emerald900,
        onChangeText: (event) => {
          const text = event.nativeEvent.text.trim().toLowerCase()
          if (searchTimeoutRef.current) {
            clearTimeout(searchTimeoutRef.current)
          }
          searchTimeoutRef.current = setTimeout(() => {
            setDebouncedSearchQuery(text)
          }, 180)
        },
        onCancelButtonPress: () => {
          if (searchTimeoutRef.current) {
            clearTimeout(searchTimeoutRef.current)
          }
          setDebouncedSearchQuery('')
        },
      },
    }),
    [colorScheme, searchPlaceholder],
  )

  // console.log('recordsPage render')

  return (
    <SafeAreaView
      style={styles.safeArea}
      collapsable={false}
      edges={
        Platform.OS === 'ios' ? ['right', 'left', 'top'] : ['right', 'left']
      }
    >
      <StatusBar style="dark" />
      <TabHeaderActions
        options={headerOptions}
        leftLabel={newRecordLabel}
        onLeftPress={openNewRecord}
        rightLabel={optionsLabel}
        onRightPress={openOptions}
      />

      {persons === undefined || persons.length === 0 ? (
        <View
          style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}
        >
          <Text
            style={{
              fontFamily: 'IBM-SemiBold',
              fontSize: 18,
              color: Colors.primary300,
            }}
          >
            {i18n.t('records.emptyRecordsText')}
          </Text>
        </View>
      ) : (
        <View
          style={{
            flex: 1,
            backgroundColor: Colors.primary200,
            // width: '100%',
          }}
        >
          <FlashList
            contentInsetAdjustmentBehavior={
              Platform.OS === 'android' ? 'never' : 'automatic'
            }
            contentContainerStyle={{
              paddingBottom: Platform.OS === 'android' ? 100 : 80,
            }}
            data={flatMapped}
            renderItem={renderItem}
            stickyHeaderIndices={stickyHeaderIndices}
            getItemType={getItemType}
            refreshing={refreshing}
            onRefresh={onRefresh}
            ListHeaderComponent={
              <RecordsListHeader
                tags={tags}
                selectedTags={selectedTags}
                backupMsg={backupMsg}
                backupBannerColor={backupBannerColor}
                emptyTagsText={i18n.t('records.emptyTagsText')}
                onToggleTag={handleToggleTag}
              />
            }
          />
        </View>
      )}
      <DetailsModal
        modalVisible={modalVisible}
        setModalVisible={setModalVisible}
        personId={selectedPersonId}
      />
      <NotesFloatingActionButton
        style={{
          position: 'absolute',
          bottom: Platform.OS === 'android' ? 95 : 100,
          alignSelf: 'flex-end',
          marginRight: 10,
        }}
        onPress={() => {
          router.push('/remindersPage')
        }}
      />
    </SafeAreaView>
  )
}
export default RecordsPage

const styles = StyleSheet.create({
  scrollViewContainer: {
    flex: 1,
    paddingHorizontal: 20,
  },
  headerContainer: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    paddingHorizontal: 15,
    backgroundColor: Colors.primary50,
    position: 'relative',
    zIndex: 2,
  },
  headerText: {
    fontFamily: 'IBM-Bold',
    fontSize: 25,
    color: Colors.emerald900,
  },
  addBtn: {
    flexDirection: 'row',
    alignContent: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 2,
    borderColor: Colors.emerald900,
    backgroundColor: Colors.primary100,
    padding: 10,
    borderRadius: 30,
  },
  header: {
    fontFamily: 'IBM-SemiBoldItalic',
    fontSize: 20,
    backgroundColor: Colors.primary200,
    color: Colors.emerald800,
    padding: 3,
    paddingLeft: 12,
  },
  safeArea: {
    flex: 1,
    backgroundColor: Colors.primary50,
    position: 'relative',
  },
  tag: {
    borderRadius: 8,
    padding: 10,
    marginHorizontal: 3,
    minWidth: 80,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.primary400,
  },
  tagText: {
    fontFamily: 'IBM-Regular',
    fontSize: 13,
    color: Colors.primary900,
  },
})
