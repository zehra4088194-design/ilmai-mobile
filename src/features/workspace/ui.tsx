import { Platform, type TextStyle } from 'react-native';
export const MONO: TextStyle = { fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), fontSize: 12, lineHeight: 17 };
