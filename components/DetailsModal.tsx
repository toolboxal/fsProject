import { Colors } from '@/constants/Colors'
import {
  StyleSheet,
  View,
  Keyboard,
  Pressable,
  Platform,
  Alert,
  Image,
  ScrollView,
  FlatList,
  KeyboardAvoidingView,
  ActivityIndicator,
  TextInput as NativeTextInput,
} from 'react-native'
import Text from '@/components/Text'

import { MoveLeft } from 'lucide-react-native'
import {
  Person,
  personsToTags,
  tags,
  TPerson,
  TFollowUp,
  followUp,
} from '@/drizzle/schema'
import { Feather, FontAwesome5 } from '@expo/vector-icons'
import * as Linking from 'expo-linking'
import * as Haptics from 'expo-haptics'
import { useTranslations } from '@/app/_layout'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { db } from '@/drizzle/db'
import { eq } from 'drizzle-orm'
import { toast } from 'sonner-native'
import { useState, useEffect, useRef } from 'react'
import DateTimePicker from '@react-native-community/datetimepicker'
import { TextInput } from 'react-native-gesture-handler'
import { Controller, useForm } from 'react-hook-form'
import { format, isValid } from 'date-fns'
import { useRouter } from 'expo-router'
import { confirmDeletePerson, promptSharePerson } from '@/utils/personActions'
import useMyStore from '@/store/store'
import RecordDetailsSheet from './RecordDetailsSheet'
import RecordSheetActionButton from './RecordSheetActionButton'

const isNativeSheet = Platform.OS === 'ios'
const FollowUpTextInput = isNativeSheet ? NativeTextInput : TextInput

type props = {
  modalVisible: boolean
  setModalVisible: React.Dispatch<React.SetStateAction<boolean>>
  personId: number | null
  initialPageView?: 'profile' | 'followUp'
  closeAfterFollowUpSubmit?: boolean
}

const DetailsModal = ({
  modalVisible,
  setModalVisible,
  personId,
  initialPageView = 'profile',
  closeAfterFollowUpSubmit = false,
}: props) => {
  const router = useRouter()
  const setMapFocusRequest = useMyStore((state) => state.setMapFocusRequest)
  const [followUpDate, setFollowUpDate] = useState<Date>(new Date())
  const [editMode, setEditMode] = useState(false)
  const [followUpIdToEdit, setFollowUpIdToEdit] = useState<number>()
  const [pageView, setPageView] = useState<'profile' | 'followUp'>('profile')
  const [showDatePicker, setShowDatePicker] = useState(false)
  const pendingDismissAction = useRef<(() => void) | null>(null)

  const i18n = useTranslations()

  const queryClient = useQueryClient()

  const id = personId ?? 0

  const { data: person, isLoading: isPersonLoading } = useQuery({
    queryKey: ['person', personId],
    queryFn: async () => {
      return await db.query.Person.findFirst({
        where: eq(Person.id, personId!),
      })
    },
    enabled: personId != null && personId > 0 && modalVisible,
  })

  const {
    name,
    block,
    unit,
    remarks,
    category,
    status,
    contact,
    date,
    initialVisit,
    street,
    latitude,
    longitude,
    publications,
  } = person ?? {
    name: '',
    block: '',
    unit: '',
    remarks: '',
    category: '',
    status: 'frequent' as TPerson['status'],
    contact: '',
    date: '',
    initialVisit: null,
    street: '',
    latitude: 0,
    longitude: 0,
    publications: '',
  }

  const { data: tagsArr } = useQuery({
    queryKey: ['tags', id],
    queryFn: async () => {
      return await db
        .select({ tagName: tags.tagName })
        .from(personsToTags)
        .innerJoin(tags, eq(personsToTags.tagId, tags.id))
        .where(eq(personsToTags.personId, id))
    },
    enabled: id > 0 && modalVisible,
  })
  const { data: followUpsArr } = useQuery({
    queryKey: ['followUps', id],
    queryFn: async () => {
      return await db.query.followUp.findMany({
        where: eq(followUp.personId, id),
      })
    },
    enabled: id > 0 && modalVisible,
  })
  // console.log('followUpsArray --> ', followUpsArr)

  const sortedFollowUps = followUpsArr?.sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  )

  const statusOptions: {
    type: TPerson['status']
    color: string
    label: string
  }[] = [
    {
      type: 'irregular',
      label: i18n.t('statusOptions.labelIrregular'),
      color: Colors.sky200,
    },
    {
      type: 'frequent',
      label: i18n.t('statusOptions.labelFrequent'),
      color: Colors.purple100,
    },
    {
      type: 'committed',
      label: i18n.t('statusOptions.labelCommitted'),
      color: Colors.purple300,
    },
  ]

  const {
    control,
    handleSubmit,
    formState: { errors },
    setError,
    reset,
    setValue,
  } = useForm<TFollowUp>()

  useEffect(() => {
    if (!modalVisible) return

    setPageView(initialPageView)
    if (initialPageView === 'followUp') {
      setEditMode(false)
      setFollowUpIdToEdit(undefined)
      setFollowUpDate(new Date())
      reset()
    }
  }, [modalVisible, personId, initialPageView, reset])

  const handleDeleteAlert = (targetPersonId: number) => {
    confirmDeletePerson(
      targetPersonId,
      queryClient,
      {
        title: i18n.t('detailsModal.deleteAlertTitle'),
        description: i18n.t('detailsModal.deleteAlertDesc'),
        confirm: i18n.t('detailsModal.confirm'),
        cancel: i18n.t('detailsModal.cancel'),
        successToast: i18n.t('detailsModal.deleteToast'),
      },
      () => setModalVisible(false),
    )
  }

  // Function to open maps with navigation
  const openMapsForNavigation = async (latitude: number, longitude: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    const scheme = Platform.select({
      ios: 'maps:',
      android: 'geo:',
    })
    const latLng = `${latitude},${longitude}`
    const label = 'Selected Location'
    const url = Platform.select({
      ios: `${scheme}${latLng}?q=${label}@${latLng}`,
      android: `${scheme}${latLng}?q=${latLng}(${label})`,
    })

    Linking.canOpenURL(url!).then((supported) => {
      if (supported) {
        Linking.openURL(url!)
      } else {
        // Fallback to Google Maps web URL
        const webUrl = `https://www.google.com/maps/search/?api=1&query=${latLng}`
        Linking.openURL(webUrl)
      }
    })
  }

  const handleCalling = async (phoneNumber: string) => {
    if (!phoneNumber) return
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    try {
      // Format the phone number (remove any non-numeric characters)
      const formattedNumber = phoneNumber.replace(/\D/g, '')
      const callUrl = `tel:+${formattedNumber}`

      // Check if the device supports the tel URL scheme
      const supported = await Linking.canOpenURL(callUrl)
      if (supported) {
        await Linking.openURL(callUrl)
      } else {
        Alert.alert('Error', 'Phone calling is not supported on this device')
      }
    } catch (error) {
      console.error('Error making call:', error)
      Alert.alert('Error', 'Unable to make the phone call')
    }
  }

  const openWhatsApp = async (phoneNumber: string) => {
    if (!phoneNumber) return
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    try {
      // Format the phone number (remove any non-numeric characters)
      const formattedNumber = phoneNumber.replace(/\D/g, '')

      // Try the wa.me URL first as it's more reliable
      const url = `https://wa.me/${formattedNumber}`

      // Check if WhatsApp can handle the URL
      const supported = await Linking.canOpenURL(url)
      if (supported) {
        await Linking.openURL(url)
      } else {
        // Fallback to whatsapp:// scheme
        const fallbackUrl = `whatsapp://send?phone=${formattedNumber}`
        const fallbackSupported = await Linking.canOpenURL(fallbackUrl)
        if (fallbackSupported) {
          await Linking.openURL(fallbackUrl)
        } else {
          Alert.alert('Error', 'WhatsApp is not installed on this device')
        }
      }
    } catch (error) {
      console.log('Error opening WhatsApp:', error)
      Alert.alert('Error', 'Unable to open WhatsApp')
    }
  }

  const onSubmit = async (data: TFollowUp) => {
    const notesCheck = data['notes']
    if (!notesCheck) {
      setError('notes', {
        type: 'required',
        message: i18n.t('detailsModal.notesEmptyErrorMsg'),
      })
      return
    }
    try {
      if (!editMode) {
        await db.insert(followUp).values({
          personId: id,
          date: followUpDate,
          notes: notesCheck,
        })
        toast.success(i18n.t('detailsModal.toastSuccess'))
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      } else if (followUpIdToEdit !== undefined) {
        await db
          .update(followUp)
          .set({
            date: followUpDate,
            notes: notesCheck,
          })
          .where(eq(followUp.id, followUpIdToEdit))
        toast.success(i18n.t('detailsModal.toastSuccess'))

        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      } else {
        toast.error(i18n.t('detailsModal.toastError'))
      }
      reset()
      await queryClient.invalidateQueries({
        queryKey: ['followUps', id],
      })
      await queryClient.invalidateQueries({
        queryKey: ['persons'],
      })
      if (closeAfterFollowUpSubmit) {
        setModalVisible(false)
      } else {
        setPageView('profile')
      }
    } catch (error) {
      console.error('Failed to insert follow-up:', error)
      toast.error(i18n.t('detailsModal.toastCreationError'))
    }
  }

  const handleSharePerson = (targetPersonId: number) => {
    promptSharePerson(targetPersonId)
  }

  const dismissThen = (action: () => void) => {
    if (isNativeSheet) {
      if (pendingDismissAction.current) return
      pendingDismissAction.current = action
      setModalVisible(false)
    } else {
      setModalVisible(false)
      action()
    }
  }

  const handleSheetDismiss = () => {
    const action = pendingDismissAction.current
    pendingDismissAction.current = null
    action?.()
  }

  const handleLocate = () => {
    if (!latitude || !longitude) {
      toast.error(i18n.t('detailsModal.locateNoCoords'))
      return
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    dismissThen(() => {
      setMapFocusRequest({ personId: id })
      router.push('/')
    })
  }

  const handleFollowUpDelete = async (id: number) => {
    try {
      await db.delete(followUp).where(eq(followUp.id, id))
      toast.success(i18n.t('detailsModal.toastDeleteSuccess'))
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      queryClient.invalidateQueries({
        queryKey: ['followUps', id],
      })
      setPageView('profile')
    } catch (error) {
      console.error('Failed to delete follow-up:', error)
      toast.error(i18n.t('detailsModal.toastDeleteError'))
    }
  }

  const profileStyle = isNativeSheet
    ? styles.nativeCardContainer
    : styles.cardContainer
  const headerStyle = isNativeSheet ? styles.nativeTopBar : styles.topBar
  const FollowUpCard = isNativeSheet ? View : Pressable
  const FollowUpContent = isNativeSheet ? ScrollView : View

  return (
    <RecordDetailsSheet
      visible={modalVisible}
      onClose={() => setModalVisible(false)}
      onDismiss={handleSheetDismiss}
      followUp={pageView === 'followUp'}
    >
      {isPersonLoading ? (
        <View style={[profileStyle, styles.loadingContainer]}>
          <ActivityIndicator size="large" color={Colors.emerald500} />
        </View>
      ) : !person ? null : (
        <>
          {pageView === 'profile' && (
            <View style={profileStyle}>
              <View style={headerStyle}>
                <ScrollView
                  style={isNativeSheet ? styles.nativeActionScroll : undefined}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={[
                    styles.btnGroup,
                    isNativeSheet && styles.nativeBtnGroup,
                  ]}
                >
                  <RecordSheetActionButton
                    label={i18n.t('detailsModal.actionFollowUp')}
                    compact
                    style={styles.menuBtn}
                    onPress={() => {
                      reset()
                      setFollowUpDate(new Date())
                      setPageView('followUp')
                      setEditMode(false)
                    }}
                  >
                    <Text style={styles.menuTxt}>
                      {i18n.t('detailsModal.actionFollowUp')}
                    </Text>
                  </RecordSheetActionButton>
                  <RecordSheetActionButton
                    label={i18n.t('detailsModal.actionLocate')}
                    compact
                    style={styles.menuBtn}
                    onPress={handleLocate}
                  >
                    <Text style={styles.menuTxt}>
                      {i18n.t('detailsModal.actionLocate')}
                    </Text>
                  </RecordSheetActionButton>
                  <RecordSheetActionButton
                    label={i18n.t('detailsModal.actionEdit')}
                    compact
                    style={styles.menuBtn}
                    onPress={() => {
                      dismissThen(() => {
                        router.push({
                          pathname: '/editPage',
                          params: { id: String(id) },
                        })
                      })
                    }}
                  >
                    <Text style={styles.menuTxt}>
                      {i18n.t('detailsModal.actionEdit')}
                    </Text>
                  </RecordSheetActionButton>
                  <RecordSheetActionButton
                    label={i18n.t('detailsModal.actionShare')}
                    compact
                    style={styles.menuBtn}
                    onPress={() => handleSharePerson(id)}
                  >
                    <Text style={styles.menuTxt}>
                      {' '}
                      {i18n.t('detailsModal.actionShare')}
                    </Text>
                  </RecordSheetActionButton>
                  <RecordSheetActionButton
                    label={i18n.t('detailsModal.actionDelete')}
                    compact
                    destructive
                    style={styles.menuBtn}
                    onPress={() => handleDeleteAlert(id)}
                  >
                    <Text style={[styles.menuTxt, { color: Colors.rose400 }]}>
                      {' '}
                      {i18n.t('detailsModal.actionDelete')}
                    </Text>
                  </RecordSheetActionButton>
                </ScrollView>
                {isNativeSheet && (
                  <RecordSheetActionButton
                    label={i18n.t('options.closeBtn')}
                    systemImage="xmark"
                    compact
                    onPress={() => setModalVisible(false)}
                  />
                )}
              </View>
              <ScrollView
                style={
                  isNativeSheet
                    ? styles.nativeScrollContainer
                    : styles.scrollContainer
                }
                contentContainerStyle={{
                  flexGrow: 1,
                  paddingBottom: isNativeSheet ? 0 : 50,
                }}
                showsVerticalScrollIndicator={false}
              >
                <View style={styles.contentContainer}>
                  <View style={styles.nameContainer}>
                    <Text style={styles.nameTitle}>
                      {/* {name?.length! > 18 ? name?.slice(0, 22) + '..' : name} */}
                      {name}
                    </Text>
                    <View
                      style={[
                        styles.categoryCircle,
                        {
                          backgroundColor: `${
                            category === 'RV'
                              ? Colors.emerald600
                              : category === 'BS'
                                ? Colors.emerald900
                                : Colors.emerald400
                          }`,
                        },
                      ]}
                    >
                      <Text style={styles.categoryText}>{category}</Text>
                    </View>
                    <View
                      style={[
                        styles.statusBox,
                        {
                          backgroundColor: `${
                            statusOptions.find(
                              (option) => option.type === status,
                            )?.color
                          }`,
                        },
                      ]}
                    >
                      <Text style={styles.statusText}>
                        {
                          statusOptions.find(
                            (option) => option.type === status,
                          )?.label
                        }
                      </Text>
                    </View>
                  </View>
                  {tagsArr && (
                    <FlatList
                      style={styles.tagContainer}
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      data={tagsArr}
                      keyExtractor={(item, index) => index.toString()}
                      renderItem={({ item }) => (
                        <View style={styles.tagBox}>
                          <Text style={styles.tagText}>{item.tagName}</Text>
                        </View>
                      )}
                    />
                  )}
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: isNativeSheet ? 'center' : 'baseline',
                      justifyContent: 'flex-start',
                      gap: 6,
                      marginBottom: 3,
                    }}
                  >
                    <Text style={styles.addressTxt}>
                      {block ? 'Apt.' + block : ''}
                    </Text>
                    <Text style={styles.addressTxt}>#{unit}</Text>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        ...(isNativeSheet ? { flexShrink: 1 } : {}),
                      }}
                    >
                      <Text style={[
                        styles.addressTxt,
                        isNativeSheet && styles.shrinkText,
                      ]}>
                        {street?.length! > 25
                          ? street?.slice(0, 20) + '...'
                          : street}
                      </Text>
                      <RecordSheetActionButton
                        label="Navigate"
                        systemImage="car.fill"
                        compact
                        onPress={() => {
                          openMapsForNavigation(latitude!, longitude!)
                        }}
                        style={{
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: 1,
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: 'IBM-Bold',
                            fontSize: 7,
                            color: Colors.white,
                          }}
                        >
                          Navigate
                        </Text>
                        <FontAwesome5
                          name="car-alt"
                          size={13}
                          color={Colors.white}
                        />
                      </RecordSheetActionButton>
                    </View>
                  </View>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 15,
                      marginBottom: 5,
                    }}
                  >
                    <Text style={[
                      styles.contactText,
                      isNativeSheet && styles.shrinkText,
                    ]}>
                      {`${i18n.t('detailsModal.labelContact')}: ${contact}`}
                    </Text>
                    {contact && (
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <RecordSheetActionButton
                          label="Call"
                          systemImage="phone.fill"
                          compact
                          onPress={() => handleCalling(contact ?? '')}
                        >
                          <Feather
                            name="phone-call"
                            size={18}
                            color="white"
                          />
                        </RecordSheetActionButton>
                        <RecordSheetActionButton
                          label="WhatsApp"
                          compact
                          onPress={() => openWhatsApp(contact ?? '')}
                        >
                          <Image
                            source={require('@/assets/images/whatsapp-logo.png')}
                            style={styles.whatsAppImage}
                          />
                        </RecordSheetActionButton>
                      </View>
                    )}
                  </View>
                  <Text style={styles.dateText}>
                    {i18n.t('detailsModal.labelInitialVisit')}{' '}
                    {initialVisit
                      ? format(new Date(initialVisit), 'dd MMM yyyy (EEE)')
                      : date}
                  </Text>
                  {publications && (
                    <Text style={styles.publicationsText}>
                      {publications}
                    </Text>
                  )}
                  <View
                    style={[
                      styles.remarksBox,
                      isNativeSheet && styles.nativeRemarksBox,
                    ]}
                  >
                    <Text style={styles.remarksText}>{remarks}</Text>
                  </View>
                  {followUpsArr?.length! > 0 && (
                    <View>
                      <Text style={styles.labelText}>
                        {i18n.t('detailsModal.labelFollowUps')}
                      </Text>
                      {sortedFollowUps?.map((followUp) => (
                        <Pressable
                          key={followUp.id}
                          style={[
                            styles.remarksBox,
                            isNativeSheet && styles.nativeRemarksBox,
                            { marginBottom: 0 },
                          ]}
                          onLongPress={() => {
                            Haptics.impactAsync(
                              Haptics.ImpactFeedbackStyle.Light,
                            )
                            setEditMode(true)
                            setFollowUpIdToEdit(followUp.id)
                            setValue('notes', followUp.notes)
                            const parsedDate = new Date(followUp.date)
                            setFollowUpDate(
                              isValid(parsedDate) && parsedDate.getTime() > 0
                                ? parsedDate
                                : new Date(),
                            )
                            setPageView('followUp')
                          }}
                        >
                          <Text
                            style={{
                              color: Colors.white,
                              fontFamily: 'IBM-Regular',
                              fontSize: 13,
                              marginBottom: 3,
                            }}
                          >
                            {isValid(new Date(followUp.date)) &&
                            new Date(followUp.date).getTime() > 0
                              ? format(
                                  new Date(followUp.date),
                                  'dd MMM yyyy (EEE)',
                                )
                              : '--'}
                          </Text>
                          <Text style={styles.remarksText}>
                            {followUp.notes}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  )}
                </View>
              </ScrollView>
            </View>
          )}
          {pageView === 'followUp' && (
            <KeyboardAvoidingView
              behavior="padding"
              keyboardVerticalOffset={isNativeSheet ? 0 : 130}
              style={{
                flex: 1,
                width: '100%',
                justifyContent: isNativeSheet ? 'flex-start' : 'center',
              }}
              enabled={!isNativeSheet}
            >
              <FollowUpCard
                style={
                  isNativeSheet
                    ? styles.nativeCardContainer
                    : [styles.cardContainer2, { marginBottom: 20 }]
                }
              >
                <View style={headerStyle}>
                  <RecordSheetActionButton
                    label={i18n.t('form.tabHeaderLeft')}
                    systemImage="chevron.left"
                    onPress={() => {
                      if (isNativeSheet) Keyboard.dismiss()
                      reset()
                      setPageView('profile')
                    }}
                    style={{ paddingLeft: 3 }}
                    pressRetentionOffset={{ top: 10, right: 30, bottom: 10, left: 0 }}
                  >
                    <MoveLeft
                      color={Colors.white}
                      size={28}
                      strokeWidth={2.5}
                    />
                  </RecordSheetActionButton>
                  <Text
                    style={[
                      styles.followUpTitle,
                      isNativeSheet && styles.shrinkText,
                    ]}
                  >
                    {i18n.t('detailsModal.titleFollowingUpOn')} {name}
                  </Text>
                  {isNativeSheet && (
                    <RecordSheetActionButton
                      label={i18n.t('options.closeBtn')}
                      systemImage="xmark"
                      onPress={() => setModalVisible(false)}
                    />
                  )}
                </View>
                <FollowUpContent
                  style={
                    isNativeSheet
                      ? styles.nativeScrollContainer
                      : styles.scrollContainer
                  }
                  {...(isNativeSheet
                    ? { keyboardShouldPersistTaps: 'handled' as const }
                    : {})}
                >
                  <View
                    style={[styles.contentContainer, { paddingVertical: 5 }]}
                  >
                    <View style={{ position: 'relative' }}>
                      {errors['notes'] && (
                        <Text style={styles.errorText}>
                          {errors['notes']?.message?.toString()}
                        </Text>
                      )}
                      <Controller
                        control={control}
                        name="notes"
                        render={({ field: { value, onChange, onBlur } }) => (
                          <FollowUpTextInput
                            value={value}
                            onChangeText={onChange}
                            onBlur={onBlur}
                            placeholder={i18n.t(
                              'detailsModal.notesPlaceholder',
                            )}
                            multiline={true}
                            textAlignVertical="top"
                            autoComplete="name"
                            autoCorrect={true}
                            autoCapitalize="sentences"
                            autoFocus={true}
                            style={{
                              width: '100%',
                              height: 100,
                              backgroundColor: Colors.primary700,
                              padding: 10,
                              borderRadius: 5,
                              marginVertical: 15,
                              fontFamily: 'IBM-Regular',
                              fontSize: 16,
                              color: Colors.white,
                              borderWidth: 1,
                              borderColor: Colors.primary400,
                            }}
                          />
                        )}
                      />
                    </View>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        ...(isNativeSheet ? { flexWrap: 'wrap', gap: 8 } : {}),
                      }}
                    >
                      <View style={styles.dateContainer}>
                        {Platform.OS === 'android' ? (
                          <Pressable
                            onPress={() => setShowDatePicker(true)}
                            style={{
                              padding: 10,
                              backgroundColor: Colors.primary700,
                              borderRadius: 5,
                              borderWidth: 1,
                              borderColor: Colors.primary400,
                            }}
                          >
                            <Text
                              style={{
                                color: Colors.white,
                                fontFamily: 'IBM-Regular',
                              }}
                            >
                              {format(followUpDate, 'dd MMM yyyy')}
                            </Text>
                          </Pressable>
                        ) : (
                          <DateTimePicker
                            mode="date"
                            display="default"
                            value={followUpDate}
                            onValueChange={(_, selectedDate) =>
                              setFollowUpDate(selectedDate)
                            }
                            accentColor={Colors.emerald500}
                            textColor={Colors.white}
                            themeVariant="dark"
                          />
                        )}
                        {Platform.OS === 'android' && showDatePicker && (
                          <DateTimePicker
                            mode="date"
                            display="default"
                            value={followUpDate}
                            onValueChange={(_, selectedDate) => {
                              setShowDatePicker(false)
                              setFollowUpDate(selectedDate)
                            }}
                            onDismiss={() => setShowDatePicker(false)}
                          />
                        )}
                      </View>
                      {editMode && (
                        <RecordSheetActionButton
                          label={i18n.t('detailsModal.actionDelete')}
                          destructive
                          style={[
                            styles.submitBtn,
                            { backgroundColor: Colors.rose700 },
                          ]}
                          onPress={() => {
                            if (followUpIdToEdit !== undefined) {
                              handleFollowUpDelete(followUpIdToEdit)
                            } else {
                              toast.error(
                                'Error: No follow-up selected for deletion',
                              )
                            }
                          }}
                        >
                          <Text style={styles.submitTxt}>
                            {i18n.t('detailsModal.actionDelete')}
                          </Text>
                        </RecordSheetActionButton>
                      )}
                      <RecordSheetActionButton
                        label={
                          editMode
                            ? i18n.t('detailsModal.submitBtnUpdateFollowUp')
                            : i18n.t('detailsModal.submitBtnUpSubmitFollowUp')
                        }
                        prominent
                        style={styles.submitBtn}
                        onPress={handleSubmit(onSubmit)}
                      >
                        <Text style={styles.submitTxt}>
                          {editMode
                            ? i18n.t('detailsModal.submitBtnUpdateFollowUp')
                            : i18n.t(
                                'detailsModal.submitBtnUpSubmitFollowUp',
                              )}
                        </Text>
                      </RecordSheetActionButton>
                    </View>
                  </View>
                </FollowUpContent>
              </FollowUpCard>
            </KeyboardAvoidingView>
          )}
        </>
      )}
    </RecordDetailsSheet>
  )
}
export default DetailsModal

const styles = StyleSheet.create({
  nativeCardContainer: { flex: 1, width: '100%', paddingTop: 4 },
  nativeScrollContainer: { flex: 1 },
  nativeTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingTop: 16,
    paddingBottom: 10,
    gap: 5,
  },
  nativeActionScroll: { flex: 1 },
  nativeBtnGroup: { gap: 4, paddingHorizontal: 2 },
  nativeRemarksBox: { backgroundColor: 'rgba(31, 41, 55, 0.36)' },
  shrinkText: { flexShrink: 1 },
  followUpTitle: {
    fontFamily: 'IBM-Bold',
    fontSize: 14,
    color: Colors.emerald300,
  },
  cardContainer: {
    width: '98%',
    // marginBottom: 100,
    marginHorizontal: 'auto',
    // borderTopLeftRadius: 20,
    // borderTopRightRadius: 20,
    borderRadius: 40,
    marginBottom: 5,
    backgroundColor: Colors.primary950,
    height: '53%',
    overflow: 'hidden',
  },
  loadingContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardContainer2: {
    width: '96%',
    // marginBottom: 100,
    marginHorizontal: 'auto',
    borderRadius: 20,
    backgroundColor: Colors.primary950,
    // flex: 1,
    overflow: 'hidden',
    height: 250,
  },
  scrollContainer: {},
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.primary950,
    paddingHorizontal: 12,
    paddingVertical: 15,
  },
  btnGroup: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 4,
  },
  menuBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 5,
    backgroundColor: Colors.primary950,
    // borderBottomWidth: 1,
    borderRightWidth: 1,
    // borderBottomColor: Colors.primary700,
    borderRightColor: Colors.primary700,
  },
  menuTxt: {
    fontFamily: 'IBM-SemiBold',
    fontSize: 13,
    color: Colors.white,
  },
  contentContainer: {
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  nameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 10,
  },
  nameTitle: {
    fontFamily: 'IBM-Bold',
    fontSize: 18,
    color: Colors.white,
  },
  categoryCircle: {
    width: 30,
    height: 30,
    borderRadius: 50,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#fff',
  },
  categoryText: {
    fontFamily: 'IBM-Bold',
    fontSize: 14,
    color: Colors.white,
  },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 5,
    borderRadius: 5,
  },
  statusText: {
    fontFamily: 'IBM-SemiBold',
    fontSize: 13,
    color: Colors.primary900,
  },
  addressTxt: {
    fontFamily: 'IBM-Bold',
    fontSize: 15,
    color: Colors.emerald200,
  },
  whatsAppImage: {
    width: 37,
    aspectRatio: 'auto',
    height: 37,
  },
  contactText: {
    fontFamily: 'IBM-Bold',
    fontSize: 15,
    color: Colors.emerald200,
  },
  dateText: {
    fontFamily: 'IBM-SemiBold',
    fontSize: 14,
    color: Colors.white,
  },
  publicationsText: {
    fontFamily: 'IBM-SemiBoldItalic',
    fontSize: 16,
    color: Colors.lemon200,
    marginTop: 5,
  },
  remarksBox: {
    padding: 12,
    paddingBottom: 15,
    backgroundColor: Colors.primary800,
    borderRadius: 5,
    marginVertical: 10,
  },
  remarksText: {
    fontFamily: 'IBM-Regular',
    fontSize: 15,
    color: Colors.white,
  },
  tagContainer: {
    marginBottom: 10,
  },
  tagBox: {
    padding: 5,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: Colors.lemon300,
    marginRight: 8,
  },
  tagText: {
    fontFamily: 'IBM-Medium',
    fontSize: 13,
    color: Colors.lemon300,
  },
  labelText: {
    fontFamily: 'IBM-MediumItalic',
    fontSize: 14,
    color: Colors.white,
    paddingLeft: 6,
  },
  dateContainer: {
    flexDirection: 'row',
    gap: 2,
    alignItems: 'center',
  },
  submitBtn: {
    padding: 8,
    paddingHorizontal: 12,
    backgroundColor: Colors.emerald700,
    borderRadius: 5,
  },
  submitTxt: {
    fontFamily: 'IBM-Bold',
    fontSize: 15,
    color: Colors.white,
  },
  errorText: {
    fontFamily: 'IBM-Bold',
    fontSize: 12,
    color: Colors.rose300,
    position: 'absolute',
    bottom: 20,
    left: 10,
    zIndex: 1,
  },
})
