// Node stand-ins for the phone's files, camera, resizer and recorder.
import fs from 'fs'
import os from 'os'
import path from 'path'
import type { Imaging, MediaFiles, MediaKind, PickResult, Picker, PickedAsset, Recorder } from '../../lib/types'

export const tempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ttdp-media-'))

export function nodeFiles(root: string) {
  const at = (kind: MediaKind, name: string) => path.join(root, kind, name)
  const state = { full: false }
  const files: MediaFiles = {
    uri: at,
    exists: (kind, name) => fs.existsSync(at(kind, name)),
    async save(kind, name, source) {
      if (state.full) throw new Error('ENOSPC')
      fs.mkdirSync(path.join(root, kind), { recursive: true })
      fs.copyFileSync(source, at(kind, name))
    },
    async remove(kind, name) {
      fs.rmSync(at(kind, name), { force: true })
    },
    async list(kind) {
      const dir = path.join(root, kind)
      return fs.existsSync(dir) ? fs.readdirSync(dir) : []
    },
    async discard(uri) {
      fs.rmSync(uri, { force: true })
    },
    async download() {
      throw new Error('offline')
    },
    append(form, field, kind, name, filename) {
      form.append(field, JSON.stringify({ filename, data: fs.readFileSync(at(kind, name), 'utf8') }))
    },
    appendTemp(form, field, uri, filename) {
      form.append(field, JSON.stringify({ filename, data: fs.readFileSync(uri, 'utf8') }))
    },
    async wipeAll() {
      for (const kind of ['photos', 'voice', 'cache']) fs.rmSync(path.join(root, kind), { recursive: true, force: true })
    },
  }
  let n = 0
  /** A temporary file, as the camera or recorder would leave. */
  const temp = (content: string) => {
    fs.mkdirSync(path.join(root, 'cache'), { recursive: true })
    const uri = path.join(root, 'cache', `t${n++}`)
    fs.writeFileSync(uri, content)
    return uri
  }
  const all = () => ['photos', 'voice', 'cache'].flatMap((d) => (fs.existsSync(path.join(root, d)) ? fs.readdirSync(path.join(root, d)) : []))
  return { files, state, temp, all }
}

export function fakeDevice(root: string) {
  const disk = nodeFiles(root)
  const device = {
    ...disk,
    camera: { permission: true, cancel: false, killed: false, pending: [] as PickedAsset[] },
    micPermission: 'ok' as 'ok' | 'denied' | 'blocked',
    recording: false,
    seconds: 4,
    /** Runs while the phone is asking for the microphone. */
    whileAsking: null as (() => void) | null,
    picker: null as unknown as Picker,
    imaging: null as unknown as Imaging,
    recorder: null as unknown as Recorder,
  }
  const pick = async (): Promise<PickResult> => {
    if (device.camera.cancel) return { status: 'cancelled' }
    return { status: 'picked', assets: [{ uri: disk.temp('pixels'), takenAt: '2026-12-29T08:00:00.000Z' }] }
  }
  device.picker = {
    async camera() {
      if (!device.camera.permission) return { status: 'denied', canAskAgain: false }
      // The activity is destroyed: the call never comes back.
      if (device.camera.killed) return new Promise<never>(() => {})
      return pick()
    },
    library: pick,
    pending: async () => device.camera.pending.splice(0),
  }
  device.imaging = {
    async compress(uri) {
      return { uri: disk.temp(`small:${fs.readFileSync(uri, 'utf8')}`), width: 1920, height: 1440 }
    },
    async flatten(uri, strokes) {
      return { uri: disk.temp(`${fs.readFileSync(uri, 'utf8')}+${strokes.length}`), width: 1920, height: 1440 }
    },
  }
  device.recorder = {
    async permission() {
      device.whileAsking?.()
      return device.micPermission
    },
    start: async () => void (device.recording = true),
    poll: () => ({ seconds: device.seconds, level: 0.5 }),
    async stop() {
      device.recording = false
      return { uri: disk.temp('audio'), seconds: device.seconds }
    },
  }
  return device
}
