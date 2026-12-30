import { BUILD_ERAS, CONSTRUCTION_TYPES, PROPERTY_TYPES, WEATHER } from '@core'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Property } from '../components/stages/Property'
import { ToastProvider } from '../components/ui'
import { photo, photoActions, resetStore, store } from './helpers/capture'

jest.mock('@/lib/app', () => jest.requireActual('./helpers/capture').appMock())

const open = () =>
  render(
    <ToastProvider>
      <Property id="s1" />
    </ToastProvider>
  )

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 29, 8) })
  jest.clearAllMocks()
  resetStore()
})

it('dates an undated survey today and steps by a day', () => {
  open()
  expect(store.capture.site.inspection_date).toBe('2026-12-29')
  expect(screen.getByTestId('date-value')).toHaveTextContent('Tue 29 Dec')
  fireEvent.press(screen.getByTestId('date-back'))
  expect(store.capture.site.inspection_date).toBe('2026-12-28')
})

it('writes every choice to its capture key', () => {
  open()
  const each = (group: string, options: { value: string }[], key: keyof typeof store.capture.site) => {
    for (const { value } of options) {
      fireEvent.press(screen.getByTestId(`${group}-${value}`))
      expect(store.capture.site[key]).toBe(value)
    }
  }
  each('weather', WEATHER, 'weather')
  each('property-type', PROPERTY_TYPES, 'property_type')
  each('construction', CONSTRUCTION_TYPES, 'construction_type')
  each('era', BUILD_ERAS, 'approx_build_year')
})

it('treats an untouched zero temperature as not set, and asks the floor only for a flat', () => {
  open()
  expect(screen.getByTestId('temperature').props.accessibilityLabel).toBe('Temperature, not recorded')
  expect(screen.queryByTestId('flat-floor')).toBeNull()
  fireEvent.press(screen.getByTestId('property-type-flat'))
  fireEvent.press(screen.getByTestId('flat-floor'))
  fireEvent.press(screen.getByTestId('flat-floor-pad-key-2'))
  fireEvent.press(screen.getByTestId('flat-floor-pad-done'))
  expect(store.capture.site.flat_floor_number).toBe('2')
})

it('explains a refused camera and offers settings', async () => {
  photoActions.addFromCamera.mockResolvedValue({ status: 'denied', canAskAgain: false })
  open()
  fireEvent.press(screen.getByTestId('front-photo'))
  fireEvent.press(screen.getByTestId('photo-camera'))
  await waitFor(() => expect(screen.getByText('Open settings')).toBeTruthy())
  expect(photoActions.addFromCamera).toHaveBeenCalledWith({ step: 'site_details', category: 'property_front' })
})

const front = (id: string, status: 'uploaded' | 'waiting' | 'failed') =>
  photo({ id, step: 'site_details', category: 'property_front', status })

it('captions the front photo and counts the others', () => {
  store.photos = [front('a', 'uploaded'), front('b', 'uploaded'), front('c', 'uploaded')]
  open()
  expect(screen.getByTestId('front-count')).toHaveTextContent('1 / 3')
  expect(screen.getByText('Front of the property')).toBeTruthy()
  expect(screen.queryByTestId('front-photo')).toBeNull()
})

it.each([
  ['uploaded', false],
  ['waiting', true],
  ['failed', true],
] as const)('marks the front photo when %s: %s', (status, marked) => {
  store.photos = [front('a', status)]
  open()
  expect(!!screen.queryByTestId('front-status')).toBe(marked)
})

it('says Today only for today', () => {
  open()
  expect(screen.getByText('Today')).toBeTruthy()
  fireEvent.press(screen.getByTestId('date-forward'))
  expect(screen.getByTestId('date-value')).toHaveTextContent('Wed 30 Dec')
  expect(screen.queryByText('Today')).toBeNull()
})
