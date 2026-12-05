/** Images bundled by Metro resolve to an asset reference that React Native's Image accepts. */
declare module '*.png' {
  import type { ImageSourcePropType } from 'react-native';
  const source: ImageSourcePropType;
  export default source;
}
