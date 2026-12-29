import { useEffect, useRef } from 'react'
import { View } from 'react-native'
import { Cover } from '@/components/Cover'
import { Button, Text } from '@/components/ui'
import { useLock, useSession } from '@/lib/app'

export default function LockScreen() {
  const { unlock } = useLock()
  const { profile } = useSession()
  const prompted = useRef(false)

  useEffect(() => {
    if (prompted.current) return
    prompted.current = true
    void unlock()
  }, [unlock])

  return (
    <Cover>
      <Text variant="heading">{profile?.display_name ?? ' '}</Text>
      <View style={{ alignSelf: 'stretch' }}>
        <Button label="Unlock" onPress={() => void unlock()} />
      </View>
    </Cover>
  )
}
