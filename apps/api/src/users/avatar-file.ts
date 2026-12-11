import { rm } from 'node:fs/promises';
import { basename, join } from 'node:path';

export const AVATAR_DIR = './uploads/avatars';

// only files owned by this user
export async function removeAvatarFile(
  userId: string,
  avatarUrl: string | null,
): Promise<void> {
  const name = basename(avatarUrl ?? '');
  if (!name.startsWith(`${userId}-`)) return;
  await rm(join(AVATAR_DIR, name), { force: true });
}
