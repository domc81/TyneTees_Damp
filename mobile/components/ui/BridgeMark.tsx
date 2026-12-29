import Svg, { Path } from 'react-native-svg'
import { useTheme } from '@/theme'
import { arch, deck, hangers, wordmarkPaths } from './bridgeGeometry'

export type BridgeMarkProps = { width?: number; color?: string; wordmark?: boolean; testID?: string }

export function BridgeMark({ width, color, wordmark = false, testID }: BridgeMarkProps) {
  const { colors, size } = useTheme()
  const w = width ?? size.illustration.width
  const box = { width: 288.5, height: wordmark ? 111 : 90 }
  return (
    <Svg
      testID={testID}
      width={w}
      height={(w * box.height) / box.width}
      viewBox={`5.25 4.5 ${box.width} ${box.height}`}
      accessibilityRole="image"
      accessibilityLabel="Tyne Tees Damp Proofing"
    >
      {[arch, deck, ...hangers, ...(wordmark ? wordmarkPaths : [])].map((d) => (
        <Path key={d} d={d} fill={color ?? colors.accent} />
      ))}
    </Svg>
  )
}
