import Constants from 'expo-constants';
import { useEffect, useState } from 'react';

import { api } from '@/lib/api';
import type { AppVersionInfo } from '@/lib/types';

/** versionCode do APK instalado (app.json → android.versionCode). */
export function installedVersionCode(): number {
  return Number(Constants.expoConfig?.android?.versionCode ?? 0);
}

/**
 * Consulta a última versão publicada no servidor (spec §15). Silencioso quando está sem internet.
 */
export function useAppUpdate() {
  const [info, setInfo] = useState<AppVersionInfo>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    let active = true;
    api.appVersion(installedVersionCode()).then((value) => active && setInfo(value)).catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const check = async () => {
    setChecking(true);
    try {
      setInfo(await api.appVersion(installedVersionCode()));
    } catch {
      // sem conexão: tenta na próxima abertura
    } finally {
      setChecking(false);
    }
  };

  return { info, checking, check, available: !!info?.update_available };
}
