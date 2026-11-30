import { useLocalSearchParams } from 'expo-router';
import { WorkspaceScreen } from '@/features/workspace/WorkspaceScreen';

/** `[id]` is the CONVERSATION id (the backend maps one conversation to one workspace). */
export default function WorkspaceRoute() { const { id } = useLocalSearchParams<{ id: string }>(); return <WorkspaceScreen conversationId={id} />; }
