// The native side of the injectable interfaces.
import {
  AudioQuality,
  getRecordingPermissionsAsync,
  IOSOutputFormat,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  type RecordingOptions,
} from 'expo-audio'
import AudioModule from 'expo-audio/build/AudioModule'
import { Directory, File, Paths } from 'expo-file-system'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import * as SecureStore from 'expo-secure-store'
import type { Imaging, MediaFiles, MediaKind, Picker, Recorder, SecureStore as Store } from './types'

const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }

export const secureStore: Store = {
  get: (key) => SecureStore.getItemAsync(key, options),
  set: (key, value) => SecureStore.setItemAsync(key, value, options),
  remove: (key) => SecureStore.deleteItemAsync(key, options),
}

/** Survey photos must be saved here so that sign-out removes them. */
export const photosDirectory = () => new Directory(Paths.document, 'photos')
const directory = (kind: MediaKind) => (kind === 'photos' ? photosDirectory() : new Directory(Paths.document, 'voice'))
const file = (kind: MediaKind, name: string) => new File(directory(kind), name)

// Where the camera, picker, resizer and recorder leave their copies.
const CACHES = ['ImagePicker', 'Camera', 'ImageManipulator', 'Audio', 'ExpoAudio']

const ensure = (dir: Directory) => dir.create({ intermediates: true, idempotent: true })

const drop = (target: File | Directory) => {
  if (target.exists) target.delete()
}

function appendFile(form: FormData, field: string, source: File, filename: string, type: string) {
  // Expo's fetch reads `bytes`; React Native's reads `uri`.
  form.append(field, { uri: source.uri, name: filename, type, bytes: () => source.bytes() } as unknown as Blob)
}

export const mediaFiles: MediaFiles = {
  uri: (kind, name) => file(kind, name).uri,
  exists: (kind, name) => file(kind, name).exists,
  async save(kind, name, sourceUri) {
    ensure(directory(kind))
    const target = file(kind, name)
    try {
      drop(target)
      await new File(sourceUri).copy(target)
    } catch (err) {
      drop(target)
      throw err
    }
  },
  async remove(kind, name) {
    drop(file(kind, name))
  },
  async list(kind) {
    const dir = directory(kind)
    return dir.exists ? dir.list().map((entry) => entry.name) : []
  },
  async discard(uri) {
    // Never a user's own file: only our temporary copies.
    if (uri.startsWith(Paths.cache.uri)) drop(new File(uri))
  },
  async download(url, name) {
    ensure(photosDirectory())
    await File.downloadFileAsync(url, file('photos', name), { idempotent: true })
  },
  append(form, field, kind, name, filename, type) {
    appendFile(form, field, file(kind, name), filename, type)
  },
  appendTemp(form, field, uri, filename, type) {
    appendFile(form, field, new File(uri), filename, type)
  },
  async wipeAll() {
    const all = [directory('photos'), directory('voice'), ...CACHES.map((c) => new Directory(Paths.cache, c))]
    for (const dir of all) {
      try {
        drop(dir)
      } catch {
        // One stubborn folder must not leave the others behind.
      }
    }
  },
}

const pickOptions: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: true }

/** EXIF times are local, as 'YYYY:MM:DD HH:MM:SS'. No other EXIF (GPS included) is read. */
function takenAt(exif: Record<string, unknown> | null | undefined) {
  const m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(String(exif?.DateTimeOriginal ?? ''))
  if (!m) return undefined
  const [y, mo, d, h, mi, s] = m.slice(1).map(Number)
  return y ? new Date(y, mo - 1, d, h, mi, s).toISOString() : undefined
}

const assetsOf = (result: ImagePicker.ImagePickerResult) =>
  (result.assets ?? []).map((a) => ({ uri: a.uri, takenAt: takenAt(a.exif) }))

const picked = (result: ImagePicker.ImagePickerResult) =>
  result.canceled ? { status: 'cancelled' as const } : { status: 'picked' as const, assets: assetsOf(result) }

export const picker: Picker = {
  async camera() {
    const permission = await ImagePicker.requestCameraPermissionsAsync()
    if (!permission.granted) return { status: 'denied', canAskAgain: permission.canAskAgain }
    return picked(await ImagePicker.launchCameraAsync(pickOptions))
  },
  async library() {
    // The system picker needs no permission.
    return picked(await ImagePicker.launchImageLibraryAsync({ ...pickOptions, allowsMultipleSelection: true }))
  },
  async pending() {
    const result = await ImagePicker.getPendingResultAsync()
    return result && 'assets' in result && !result.canceled ? assetsOf(result) : []
  },
}

const LONGEST_SIDE = 1920

export const imaging: Imaging = {
  async compress(uri) {
    const context = ImageManipulator.manipulate(uri)
    let image = null
    try {
      // Rendering first applies the camera's rotation, so the longest side is the real one.
      image = await context.renderAsync()
      if (Math.max(image.width, image.height) > LONGEST_SIDE) {
        context.resize(image.width >= image.height ? { width: LONGEST_SIDE } : { height: LONGEST_SIDE })
        image.release()
        image = null
        image = await context.renderAsync()
      }
      return await image.saveAsync({ compress: 0.8, format: SaveFormat.JPEG })
    } finally {
      image?.release()
      context.release()
    }
  },
  async flatten(originalUri, strokes) {
    // Loaded on first use: Skia is a large native module.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { flattenToJpeg } = require('./flatten') as typeof import('./flatten')
    const { bytes, width, height } = await flattenToJpeg(originalUri, strokes)
    const dir = new Directory(Paths.cache, 'ImageManipulator')
    ensure(dir)
    const out = new File(dir, `marked-${Date.now()}.jpg`)
    out.write(bytes)
    return { uri: out.uri, width, height }
  },
}

const RECORDING = {
  extension: '.m4a',
  sampleRate: 22050,
  numberOfChannels: 1,
  bitRate: 32000,
  isMeteringEnabled: true,
  android: { outputFormat: 'mpeg4', audioEncoder: 'aac' },
  ios: { outputFormat: IOSOutputFormat.MPEG4AAC, audioQuality: AudioQuality.MEDIUM },
  web: {},
} satisfies RecordingOptions

type NativeRecorder = InstanceType<typeof AudioModule.AudioRecorder>
let active: NativeRecorder | null = null

export const recorder: Recorder = {
  async permission() {
    // Asking again, even when allowed, takes the app to the background for a moment.
    let p = await getRecordingPermissionsAsync()
    if (!p.granted) p = await requestRecordingPermissionsAsync()
    return p.granted ? 'ok' : p.canAskAgain ? 'denied' : 'blocked'
  },
  async start() {
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true })
    const next = new AudioModule.AudioRecorder({})
    try {
      await next.prepareToRecordAsync(RECORDING)
      next.record()
    } catch (err) {
      next.release()
      throw err
    }
    active = next
  },
  poll() {
    const status = active?.getStatus()
    // Metering is in decibels below full scale; -60 and quieter reads as silence.
    const level = Math.min(1, Math.max(0, ((status?.metering ?? -60) + 60) / 60))
    return { seconds: (status?.durationMillis ?? 0) / 1000, level }
  },
  async stop() {
    const current = active
    if (!current) throw new Error('Not recording')
    active = null
    try {
      const seconds = current.getStatus().durationMillis / 1000
      await current.stop()
      if (!current.uri) throw new Error('No recording')
      return { uri: current.uri, seconds }
    } finally {
      current.release()
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {})
    }
  },
}
