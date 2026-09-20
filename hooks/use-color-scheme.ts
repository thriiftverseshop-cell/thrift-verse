import { useColorScheme as useRNColorScheme } from 'react-native';

/**
 * React Native 0.86 (Expo SDK 57) changed `ColorSchemeName` from
 * `'light' | 'dark' | null | undefined` to `'light' | 'dark' | 'unspecified'`.
 * The old `useColorScheme() ?? 'light'` idiom therefore stopped catching the
 * "no preference" case: `??` never fires, and `'unspecified'` leaked through to
 * theme lookups like `Colors[theme]`, which resolved to `undefined` at runtime.
 *
 * The runtime can still hand back `null`/`undefined` as well, so normalise both
 * shapes here and give consumers a value that is always safe to index with.
 */
export function useColorScheme(): 'light' | 'dark' {
  return useRNColorScheme() === 'dark' ? 'dark' : 'light';
}
