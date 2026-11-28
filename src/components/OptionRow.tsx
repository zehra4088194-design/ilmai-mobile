import { ScrollView, View } from 'react-native';
import { Chip } from './Chip';
import { Text } from './Text';

/** Labelled horizontal chip selector for generation parameters (aspect ratio, resolution, duration…). */
export function OptionRow<T extends string | number>({ label, options, value, onChange, format }: { label: string; options: readonly T[]; value: T | undefined; onChange: (v: T) => void; format?: (v: T) => string }) {
  if (!options.length) return null;
  return (
    <View style={{ gap: 6 }}>
      <Text variant="label" muted>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {options.map((o) => <Chip key={String(o)} label={format ? format(o) : String(o)} selected={value === o} onPress={() => onChange(o)} />)}
      </ScrollView>
    </View>
  );
}
