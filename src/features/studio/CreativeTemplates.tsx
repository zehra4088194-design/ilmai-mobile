import { Card, ErrorBanner, ListRow, Text } from '@/components';
import { useAsync } from '@/hooks/useAsync';
import { creativesApi } from '@/services/api';
import { studioTemplates } from '@/utils/creativeTemplates';

export function CreativeTemplates({ kind, disabled, onSelect }: {
  kind: 'image_template' | 'video_template'; disabled?: boolean; onSelect: (prompt: string) => void;
}) {
  const creatives = useAsync(() => creativesApi.list(kind), kind);
  const templates = studioTemplates(kind, creatives.data ?? []);
  if (!templates.length && !creatives.error) return null;
  return (
    <Card style={{ gap: 4 }}>
      <Text variant="label" muted>{kind === 'image_template' ? 'Prompt templates' : 'Admin templates'}</Text>
      {templates.map((item) => (
        <ListRow key={item.id} title={item.label} subtitle={item.description} disabled={disabled} onPress={() => onSelect(item.prompt)} />
      ))}
      {creatives.error ? <ErrorBanner message="Could not load the latest admin templates." onRetry={creatives.reload} /> : null}
    </Card>
  );
}
