import { FeatureGate } from '@/features/FeatureGate';
import { useLocalSearchParams } from 'expo-router';
import { WorkspaceScreen } from '@/features/workspace/WorkspaceScreen';

/** `[id]` is the CONVERSATION id (the backend maps one conversation to one workspace). */
function WorkspaceRoute() { const { id } = useLocalSearchParams<{ id: string }>(); return <WorkspaceScreen conversationId={id} />; }

export default function ProtectedTool() {return <FeatureGate featureKey="ai_workspace"><WorkspaceRoute /></FeatureGate>;}
