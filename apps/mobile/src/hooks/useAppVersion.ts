import { useEffect, useState } from 'react';
import Constants from 'expo-constants';
import { api } from '../lib/api';

type AppVersionResponse = {
  latestVersion: string;
  forceUpdate: boolean;
  updateUrl: string;
};

type AppVersionState = {
  newVersionAvailable: boolean;
  forceUpdate: boolean;
  updateUrl: string;
  latestVersion: string;
};

function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function useAppVersion(): AppVersionState {
  const [state, setState] = useState<AppVersionState>({
    newVersionAvailable: false,
    forceUpdate: false,
    updateUrl: '',
    latestVersion: '',
  });

  useEffect(() => {
    const currentVersion = Constants.expoConfig?.version ?? '0.0.0';
    api.get<AppVersionResponse>('/app/version').then((data) => {
      const isNewer = compareVersions(data.latestVersion, currentVersion) > 0;
      setState({
        newVersionAvailable: isNewer,
        forceUpdate: isNewer && data.forceUpdate,
        updateUrl: data.updateUrl,
        latestVersion: data.latestVersion,
      });
    }).catch(() => {
      // non-critical — silent fail
    });
  }, []);

  return state;
}
