import { useLocalSearchParams } from 'expo-router';
import { ConversationScreen } from '../../../src/screens/ConversationScreen';

export default function ConversationRoute() {
  const { userId, name, avatarUrl } = useLocalSearchParams<{
    userId: string;
    name: string;
    avatarUrl?: string;
  }>();

  return (
    <ConversationScreen
      friendId={userId}
      friendName={name ?? ''}
      friendAvatarUrl={avatarUrl ?? null}
    />
  );
}
