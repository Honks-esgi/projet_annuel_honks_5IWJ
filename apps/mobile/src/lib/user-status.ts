export type ApiUserStatus = 'ONLINE' | 'AWAY' | 'OFFLINE';
export type UiUserStatus = 'online' | 'away' | 'offline';

export const UI_STATUSES: UiUserStatus[] = ['online', 'away', 'offline'];

export const toApiStatus = (s: UiUserStatus): ApiUserStatus =>
  s.toUpperCase() as ApiUserStatus;

export const toUiStatus = (s: ApiUserStatus | undefined): UiUserStatus =>
  s ? (s.toLowerCase() as UiUserStatus) : 'online';
