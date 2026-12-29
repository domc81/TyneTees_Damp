import { useCallback } from 'react'
import { Linking, Platform } from 'react-native'
import { useToast } from '@/components/ui'

export function useOpenLink() {
  const toast = useToast()
  const open = useCallback(
    (urls: string[], failure: string) => {
      const attempt = ([url, ...rest]: string[]): Promise<unknown> =>
        Linking.openURL(url).catch((err) => {
          if (!rest.length) throw err
          return attempt(rest)
        })
      attempt(urls).catch(() => toast.show({ message: failure, tone: 'error' }))
    },
    [toast]
  )
  return {
    navigate(address: string) {
      const q = encodeURIComponent(address)
      open(
        [
          Platform.OS === 'android' ? `geo:0,0?q=${q}` : `maps:?q=${q}`,
          `https://www.google.com/maps/search/?api=1&query=${q}`,
        ],
        'No app on this phone can show a map'
      )
    },
    call(phone: string) {
      open([`tel:${phone.replace(/\s+/g, '')}`], 'This device cannot make calls')
    },
  }
}
