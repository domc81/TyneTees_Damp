import { FINDINGS } from '@core'
import type { FindingField } from '@core/catalogue'
import { render, screen } from '@testing-library/react-native'
import { FindingControl } from '../components/room/Issues'
import { ISSUES } from '../components/room/model'

jest.mock('@/lib/app', () => ({}))
jest.mock('@/components/capture', () => ({
  Field: ({ children }: { children: unknown }) => children,
  NumberField: () => null,
  PhotoStrip: () => null,
}))

const draw = (field: FindingField) => render(<FindingControl field={field} value={undefined} onChange={() => {}} />)

it('draws every catalogue field', () => {
  for (const { key } of ISSUES) {
    for (const field of FINDINGS[key]) expect(() => draw(field)).not.toThrow()
  }
})

it('refuses a kind it has no control for', () => {
  jest.spyOn(console, 'error').mockImplementation(() => {})
  const unknown = { field: 'made_up', label: 'Made up', kind: 'slider' } as unknown as FindingField
  expect(() => draw(unknown)).toThrow(/No control for finding kind "slider"/)
})

it('leaves a yes or no unanswered until one is tapped', () => {
  draw({ field: 'q', label: 'Question', kind: 'boolean' })
  expect(screen.getByTestId('finding-q-yes').props.accessibilityState.checked).toBe(false)
  expect(screen.getByTestId('finding-q-no').props.accessibilityState.checked).toBe(false)
})
