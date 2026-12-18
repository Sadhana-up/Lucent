import * as WebBrowser from 'expo-web-browser';
import { API_URL } from './auth-client';

export type LegalPage = 'privacy' | 'terms' | 'returns' | 'contact';

/** Opens the public policy page in an in-app browser tab. */
export function openLegal(page: LegalPage): void {
  void WebBrowser.openBrowserAsync(`${API_URL}/${page}`).catch(() => undefined);
}
