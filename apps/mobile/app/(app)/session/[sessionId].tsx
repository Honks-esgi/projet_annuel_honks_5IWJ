import { useLocalSearchParams } from 'expo-router';
import { SessionScreen } from '../../../src/screens/SessionScreen';

export default function SessionPage() {
  const { sessionId, gameName, gameCoverUrl, startedAt } = useLocalSearchParams<{
    sessionId: string;
    gameName: string;
    gameCoverUrl: string;
    startedAt: string;
  }>();
  return (
    <SessionScreen
      sessionId={sessionId}
      gameName={gameName}
      gameCoverUrl={gameCoverUrl || null}
      startedAt={startedAt || null}
    />
  );
}
