import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Stack } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { Text } from 'react-native'
import { GestureDetector } from 'react-native-gesture-handler'
import PhotoScreen from '../app/survey/[id]/photo/[photoId]'
import { ToastProvider } from '../components/ui'
import type { Stroke } from '../lib/types'
import { photo, photoActions, resetStore, store } from './helpers/capture'

jest.mock('@/lib/app', () => jest.requireActual('./helpers/capture').appMock())
jest.requireMock('react-native-reanimated').useReducedMotion = () => false

const open = (photoId: string) =>
  renderRouter(
    {
      _layout: () => (
        <ToastProvider>
          <Stack />
        </ToastProvider>
      ),
      index: () => <Text>Home</Text>,
      'survey/[id]/index': () => <Text>Survey home</Text>,
      'survey/[id]/photo/[photoId]': PhotoScreen,
    },
    { initialUrl: `/survey/s1/photo/${photoId}` }
  )

beforeEach(() => {
  jest.useFakeTimers()
  jest.clearAllMocks()
  resetStore()
  store.photos = [
    photo({ id: 'p1', category: 'general' }),
    photo({ id: 'p2', category: 'external_defect', description: 'Slipped roof slates' }),
  ]
})

it('changes who sees it and what it shows', () => {
  open('p1')
  fireEvent.press(screen.getByTestId('photo-more'))
  fireEvent.press(screen.getByTestId('visibility-office'))
  expect(photoActions.update).toHaveBeenCalledWith('p1', { visibility: 'office' })
  fireEvent.press(screen.getByTestId('category-roof_defect'))
  expect(photoActions.update).toHaveBeenCalledWith('p1', { category: 'roof_defect' })
})

it('will not break the link between a photo and its defect', () => {
  open('p2')
  expect(screen.getByText('Defect: Slipped roof slates')).toBeTruthy()
  fireEvent.press(screen.getByTestId('photo-more'))
  expect(screen.getByTestId('visibility-office')).toBeTruthy()
  expect(screen.queryByTestId('photo-caption')).toBeNull()
  expect(screen.queryByTestId('category-general')).toBeNull()
})

it('can undo a delete after leaving the photo', async () => {
  const app = open('p1')
  fireEvent.press(screen.getByTestId('photo-more'))
  fireEvent.press(screen.getByTestId('photo-delete'))
  await waitFor(() => expect(app.getPathname()).not.toContain('photo'))
  fireEvent.press(await screen.findByTestId('toast-action'))
  expect(photoActions.restore).toHaveBeenCalledWith('p1')
})

it('draws on the original and saves the strokes as fractions of the width', async () => {
  store.photos = [photo({ id: 'p1', uri: 'file:///flat.jpg', originalUri: 'file:///original.jpg' })]
  open('p1')
  fireEvent.press(screen.getByTestId('photo-markup'))
  fireEvent(screen.getByTestId('markup-surface'), 'layout', {
    nativeEvent: { layout: { width: 400, height: 300 } },
  })
  // The reanimated mock cannot deliver worklet gesture events, so call the handlers
  const { handlers } = screen.UNSAFE_getByType(GestureDetector).props.gesture as {
    handlers: Record<'onBegin' | 'onUpdate' | 'onFinalize', (e: { x: number; y: number }) => void>
  }
  act(() => {
    handlers.onBegin({ x: 40, y: 40 })
    handlers.onUpdate({ x: 80, y: 60 })
    handlers.onUpdate({ x: 200, y: 120 })
    handlers.onFinalize({ x: 200, y: 120 })
  })
  await act(async () => void jest.runOnlyPendingTimers())
  fireEvent.press(screen.getByTestId('markup-done'))
  await waitFor(() => expect(photoActions.annotate).toHaveBeenCalled())
  const [, strokes] = photoActions.annotate.mock.calls[0] as unknown as [string, Stroke[]]
  expect(strokes).toHaveLength(1)
  expect(strokes[0]).toMatchObject({ tool: 'arrow', colour: '#FF3B30' })
  expect(strokes[0].points).toEqual([
    { x: 0.1, y: 0.1 },
    { x: 0.5, y: 0.3 },
  ])
})
