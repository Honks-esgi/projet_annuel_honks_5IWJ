import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { api } from '../lib/api';
import type { ApiFriendDto, ApiHonkDto } from '../lib/api-types';
import { toReceivedHonks, type ReceivedHonk } from '../lib/honks';
import { useAuthStore } from '../store/auth';
import { useNotifStore } from '../store/notifs';

export type HonkAction = 'accept' | 'decline';

function message(e: unknown, fallback: string): string {
  return e instanceof Error && e.message ? e.message : fallback;
}

export function useReceivedHonks() {
  const userId = useAuthStore((s) => s.user?.id);
  const honksVersion = useNotifStore((s) => s.honksVersion);
  const [honks, setHonks]           = useState<ReceivedHonk[]>([]);
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError]           = useState<string | null>(null);
  const [pendingId, setPendingId]   = useState<string | null>(null);
  const focused = useRef(true);
  const rawRef  = useRef<{ honks: ApiHonkDto[]; friends: ApiFriendDto[] } | null>(null);

  const derive = useCallback(() => {
    if (!rawRef.current || !userId) return;
    setHonks(toReceivedHonks(rawRef.current.honks, userId, { friends: rawRef.current.friends }));
  }, [userId]);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const [received, friends] = await Promise.all([
        api.get<ApiHonkDto[]>('/honks/received'),
        api.get<ApiFriendDto[]>('/friends'),
      ]);
      if (!focused.current) return;
      rawRef.current = { honks: received, friends };
      setHonks(toReceivedHonks(received, userId, { friends }));
      setError(null);
    } catch (e) {
      if (focused.current) setError(message(e, 'Impossible de charger les Honks'));
    } finally {
      if (focused.current) setLoading(false);
    }
  }, [userId]);

  // reload on focus
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      void load();
      return () => { focused.current = false; };
    }, [load]),
  );

  // re-derive "il y a X min" every minute without network call
  useEffect(() => {
    const id = setInterval(derive, 60_000);
    return () => clearInterval(id);
  }, [derive]);

  // reload on socket events
  useEffect(() => {
    if (honksVersion > 0 && focused.current) void load();
  }, [honksVersion, load]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    if (focused.current) setRefreshing(false);
  }, [load]);

  const respond = useCallback(async (honkId: string, action: HonkAction) => {
    setPendingId(honkId);
    setError(null);
    try {
      await api.patch(`/honks/${honkId}/respond`, { action });
      setHonks((prev) => prev.map((h) =>
        h.id === honkId ? { ...h, response: action === 'accept' ? 'ACCEPTED' : 'DECLINED' } : h,
      ));
    } catch (e) {
      const msg = message(e, 'Réponse non envoyée, réessaie');
      // server state may have changed
      await load();
      if (focused.current) setError(msg);
    } finally {
      setPendingId(null);
    }
  }, [load]);

  return { honks, loading, refreshing, error, pendingId, refresh, respond };
}
