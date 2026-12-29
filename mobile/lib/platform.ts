// The native side of the injectable interfaces.
import { Directory, File, Paths } from 'expo-file-system'
import * as SecureStore from 'expo-secure-store'
import type { PhotoFiles, SecureStore as Store } from './types'

const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }

export const secureStore: Store = {
  get: (key) => SecureStore.getItemAsync(key, options),
  set: (key, value) => SecureStore.setItemAsync(key, value, options),
  remove: (key) => SecureStore.deleteItemAsync(key, options),
}

/** Survey photos must be saved here so that sign-out removes them. */
export const photosDirectory = () => new Directory(Paths.document, 'photos')

export const photoFiles: PhotoFiles = {
  async remove(uri) {
    const file = new File(uri)
    if (file.exists) file.delete()
  },
  async wipeAll() {
    const dir = photosDirectory()
    if (dir.exists) dir.delete()
  },
}
