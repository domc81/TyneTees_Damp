import { BUILDING_DEFECTS, CUSTOM_DEFECT_LOCATIONS, DEFECT_URGENCIES } from '@core'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Outside } from '../components/stages/Outside'
import { ToastProvider } from '../components/ui'
import { photoActions, resetStore, store } from './helpers/capture'

jest.mock('@/lib/app', () => jest.requireActual('./helpers/capture').appMock())
jest.mock('expo-crypto', () => ({ randomUUID: () => 'AAAA-1' }))

const open = () =>
  render(
    <ToastProvider>
      <Outside id="s1" />
    </ToastProvider>
  )

beforeEach(() => {
  jest.useFakeTimers()
  jest.clearAllMocks()
  resetStore()
})

it('offers every defect and keeps "found" in step with the list', () => {
  open()
  for (const { value } of BUILDING_DEFECTS) fireEvent.press(screen.getByTestId(`defect-${value}`))
  expect([...store.capture.external.building_defects].sort()).toEqual(BUILDING_DEFECTS.map((d) => d.value).sort())
  expect(store.capture.external.building_defects_found).toBe(true)
  for (const { value } of BUILDING_DEFECTS) fireEvent.press(screen.getByTestId(`defect-${value}`))
  expect(store.capture.external.building_defects).toEqual([])
  expect(store.capture.external.building_defects_found).toBe(false)
})

it('photographs a preset defect under its exact label', async () => {
  photoActions.addFromCamera.mockResolvedValue({ status: 'added', ids: ['p'] })
  open()
  fireEvent.press(screen.getByTestId('defect-slipped_slates'))
  fireEvent.press(screen.getByTestId('photos-slipped_slates-add'))
  fireEvent.press(screen.getByTestId('photo-camera'))
  await waitFor(() =>
    expect(photoActions.addFromCamera).toHaveBeenCalledWith({
      step: 'external_inspection',
      category: 'external_defect',
      description: 'Slipped roof slates',
    })
  )
})

it('records concerns and the overall rating', () => {
  open()
  fireEvent.press(screen.getByTestId('wall-tie'))
  fireEvent.press(screen.getByTestId('cracking'))
  fireEvent.press(screen.getByTestId('outside-rating-amber'))
  expect(store.capture.external).toMatchObject({ wall_tie_concern: true, cracking_concern: true, urgency: 'amber' })
})

it('stores something else only once it says something, and undoes its removal', () => {
  open()
  fireEvent.press(screen.getByTestId('defect-add'))
  fireEvent.press(screen.getByTestId('custom-defect-done'))
  expect(store.capture.external.custom_defects ?? []).toEqual([])

  fireEvent.press(screen.getByTestId('defect-add'))
  fireEvent.changeText(screen.getByTestId('custom-title'), 'Coping stones')
  fireEvent.changeText(screen.getByTestId('custom-action'), 'Rebed them')
  for (const { value } of CUSTOM_DEFECT_LOCATIONS) {
    fireEvent.press(screen.getByTestId(`custom-location-${value}`))
    expect(store.capture.external.custom_defects?.[0].location).toBe(value)
  }
  for (const { value } of DEFECT_URGENCIES) {
    fireEvent.press(screen.getByTestId(`custom-urgency-${value}`))
    expect(store.capture.external.custom_defects?.[0].urgency).toBe(value)
  }
  fireEvent.press(screen.getByTestId('custom-defect-done'))
  const [defect] = store.capture.external.custom_defects!
  expect(defect).toMatchObject({ title: 'Coping stones', action: 'Rebed them' })
  expect(store.capture.external.building_defects_found).toBe(true)

  fireEvent.press(screen.getByTestId(`custom-${defect.id}`))
  fireEvent.press(screen.getByTestId('custom-delete'))
  expect(store.capture.external.custom_defects).toEqual([])
  expect(store.capture.external.building_defects_found).toBe(false)
  fireEvent.press(screen.getByTestId('toast-action'))
  expect(store.capture.external.custom_defects).toEqual([defect])
})
