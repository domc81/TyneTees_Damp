import Constants from 'expo-constants'
import type { Config } from './types'

export function readConfig(): Config {
  const extra = (Constants.expoConfig?.extra ?? {}) as Partial<Config>
  const { apiBaseUrl, supabaseUrl, supabaseAnonKey } = extra
  if (!apiBaseUrl || !supabaseUrl || !supabaseAnonKey) throw new Error('App configuration is missing')
  return { apiBaseUrl, supabaseUrl, supabaseAnonKey }
}
