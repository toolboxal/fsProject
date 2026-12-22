import { ThemeProvider, DefaultTheme } from 'expo-router/react-navigation'
import { NativeTabs } from 'expo-router/unstable-native-tabs'
import { Colors } from '@/constants/Colors'
import { useTranslations } from '../_layout'
import useMyStore from '@/store/store'

const { Icon, Label } = NativeTabs.Trigger

const TabsLayout = () => {
  const i18n = useTranslations()
  const lang = useMyStore((state) => state.language)

  return (
    <ThemeProvider value={DefaultTheme}>
      <NativeTabs key={lang} tintColor={Colors.emerald600}>
        <NativeTabs.Trigger name="index">
          <Icon sf={{ default: 'map', selected: 'map.fill' }} />
          <Label>{i18n.t('tabbar.map')}</Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="recordsPage">
          <Icon sf={{ default: 'folder', selected: 'folder.fill' }} />
          <Label>{i18n.t('tabbar.records')}</Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="reportPage">
          <Icon sf={{ default: 'chart.bar', selected: 'chart.bar.fill' }} />
          <Label>{i18n.t('tabbar.reports')}</Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="schedulePage">
          <Icon sf="calendar" />
          <Label>{i18n.t('tabbar.schedule')}</Label>
        </NativeTabs.Trigger>
      </NativeTabs>
    </ThemeProvider>
  )
}

export default TabsLayout
