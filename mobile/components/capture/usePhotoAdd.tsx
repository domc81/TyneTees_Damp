import { Camera, CameraOff, Images, ImageOff } from 'lucide-react-native'
import { useRef, useState } from 'react'
import { Linking, View } from 'react-native'
import { Button, Card, ListRow, Sheet, Text } from '@/components/ui'
import { usePhotos } from '@/lib/app'
import type { AddResult, PhotoTarget } from '@/lib/types'
import { useTheme } from '@/theme'

type Source = 'camera' | 'library'
type Problem = { source: Source; message: string; settings: boolean }

/** The add-a-photo flow: `open` shows the choice; `element` must be rendered. */
export function usePhotoAdd(surveyId: string, target: PhotoTarget) {
  const { colors, radius, space, size } = useTheme()
  const { addFromCamera, addFromLibrary } = usePhotos(surveyId)
  const [visible, setVisible] = useState(false)
  const [problem, setProblem] = useState<Problem>()
  const busy = useRef(false)

  const add = async (source: Source) => {
    if (busy.current) return
    busy.current = true
    setProblem(undefined)
    let result: AddResult
    try {
      result = await (source === 'camera' ? addFromCamera(target) : addFromLibrary(target))
    } catch {
      result = { status: 'failed', message: 'The photo was not saved. Try again.' }
    }
    busy.current = false
    // Closed only now: iOS drops a picker opened while a modal is closing.
    setVisible(false)
    if (result.status === 'failed') setProblem({ source, message: result.message, settings: false })
    if (result.status === 'denied') {
      const what = source === 'camera' ? 'the camera' : 'your photos'
      setProblem({ source, message: `The app needs ${what} to add this.`, settings: !result.canAskAgain })
    }
  }

  const Missing = problem?.source === 'library' ? ImageOff : CameraOff
  const element = (
    <>
      {problem ? (
        <Card tone="amber" padding="md">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <Missing size={size.icon.lg} color={colors.tone.amber.ink} />
            <Text variant="label" color="amber" accessibilityRole="alert" style={{ flex: 1 }}>
              {problem.message}
            </Text>
          </View>
          {problem.settings ? (
            <Button label="Open settings" variant="outline" size={48} onPress={() => void Linking.openSettings()} />
          ) : (
            <Button label="Try again" variant="outline" size={48} onPress={() => void add(problem.source)} />
          )}
        </Card>
      ) : null}
      <Sheet visible={visible} onClose={() => setVisible(false)} title="Add a photo" testID="photo-source">
        <View
          style={{
            borderRadius: radius.lg,
            borderWidth: size.hairline,
            borderColor: colors.separator,
            overflow: 'hidden',
          }}
        >
          <ListRow title="Take a photo" icon={Camera} divider onPress={() => void add('camera')} testID="photo-camera" />
          <ListRow
            title="Choose from this phone"
            icon={Images}
            onPress={() => void add('library')}
            testID="photo-library"
          />
        </View>
      </Sheet>
    </>
  )
  return { open: () => setVisible(true), element }
}
