import { useLocalSearchParams } from 'expo-router';
import { ChatScreen } from '@/features/chat/ChatScreen';
export default function ExistingChat() { const { id } = useLocalSearchParams<{ id: string }>(); return <ChatScreen id={id} />; }
