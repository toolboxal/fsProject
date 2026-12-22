import { requireOptionalNativeModule } from 'expo'
import { createModifier } from '@expo/ui/swift-ui/modifiers'

// Loading the module registers the custom SwiftUI modifier. Older development
// clients can continue to render the regular sheet until they are rebuilt.
const nativeModule = requireOptionalNativeModule('RecordSheet')

export const recordSheetPresentation = (tintOpacity: number) =>
  nativeModule
    ? createModifier('recordSheetPresentation', { tintOpacity })
    : undefined
