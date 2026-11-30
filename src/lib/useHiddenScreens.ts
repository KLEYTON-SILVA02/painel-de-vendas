import { useMemo } from 'react';
import { validHiddenKeys } from './business/hiddenScreens';
import { useStoreSettings } from './queries';

/** Telas que a loja ocultou (store_settings.hidden_screens). Lista vazia enquanto
 * as configurações ainda não carregaram — nunca esconde nada por engano. */
export function useHiddenScreens(): string[] {
  const { data: storeSettings } = useStoreSettings();
  const raw = storeSettings?.hidden_screens;
  return useMemo(() => validHiddenKeys(raw), [raw]);
}
