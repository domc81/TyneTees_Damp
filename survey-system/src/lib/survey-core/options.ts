// Choice lists for capture screens. Labels are the web wizard's. The preset
// defect label is load-bearing: photos link to a defect by description === label.

import {
  BUILDING_DEFECTS,
  CONSTRUCTION_TYPES,
  CUSTOM_DEFECT_LOCATIONS,
  FLOOR_LEVELS,
  PROPERTY_TYPES,
  WEATHER_OPTIONS,
  type DefectUrgency,
  type RoomType,
} from '../../types/survey-wizard.types'

export { BUILDING_DEFECTS, CONSTRUCTION_TYPES, CUSTOM_DEFECT_LOCATIONS, FLOOR_LEVELS, PROPERTY_TYPES }
export const WEATHER = WEATHER_OPTIONS

export const DEFECT_URGENCIES: { value: DefectUrgency; label: string }[] = [
  { value: 'immediate', label: 'Immediate (urgent repair needed)' },
  { value: 'short_term', label: 'Short term (within 3 months)' },
  { value: 'medium_term', label: 'Medium term (within 6 months)' },
  { value: 'long_term', label: 'Long term (within 12 months)' },
]

// The web takes free text for the build year; these are bands for a picker.
export const BUILD_ERAS: { value: string; label: string }[] = [
  'Pre-1900',
  '1900-1919',
  '1920-1939',
  '1940-1959',
  '1960-1979',
  '1980-1999',
  '2000+',
].map((era) => ({ value: era, label: era }))

export const PHOTO_VISIBILITIES: { value: 'customer' | 'technician' | 'office'; label: string }[] = [
  { value: 'customer', label: 'Customer Report' },
  { value: 'technician', label: 'Technician Only' },
  { value: 'office', label: 'Office Only' },
]

export const ROOM_NAMES: { name: string; room_type: RoomType }[] = [
  { name: 'Living Room', room_type: 'living_room' },
  { name: 'Dining Room', room_type: 'dining_room' },
  { name: 'Kitchen', room_type: 'kitchen' },
  { name: 'Hallway', room_type: 'hallway' },
  { name: 'Landing', room_type: 'landing' },
  { name: 'Bedroom 1', room_type: 'bedroom' },
  { name: 'Bedroom 2', room_type: 'bedroom' },
  { name: 'Bedroom 3', room_type: 'bedroom' },
  { name: 'Bathroom', room_type: 'bathroom' },
  { name: 'Study', room_type: 'other' },
  { name: 'Utility Room', room_type: 'utility' },
  { name: 'Conservatory', room_type: 'conservatory' },
  { name: 'Cellar', room_type: 'cellar' },
  { name: 'Basement', room_type: 'cellar' },
  { name: 'Loft', room_type: 'loft' },
  { name: 'Garage', room_type: 'garage' },
]
