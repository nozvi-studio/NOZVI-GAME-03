import { en } from './en';

export interface Locale { id: string; endonym: string; catalogue: Record<string, string> }

// I18N-R1 I1 ships an English stub; I3 replaces it with translated catalogues.
const catalogue: Record<string, string> = { ...en };

// I18N-R6 Endonyms are never translated; pseudo-locale xx is deliberately absent.
export const LOCALES: readonly Locale[] = [
  { id: 'en', endonym: 'English', catalogue: en },
  { id: 'es', endonym: 'Español', catalogue },
  { id: 'pt', endonym: 'Português', catalogue },
  { id: 'fr', endonym: 'Français', catalogue },
  { id: 'de', endonym: 'Deutsch', catalogue },
  { id: 'ja', endonym: '日本語', catalogue },
  { id: 'ko', endonym: '한국어', catalogue },
  { id: 'zh-Hans', endonym: '简体中文', catalogue },
  { id: 'id', endonym: 'Bahasa Indonesia', catalogue },
  { id: 'vi', endonym: 'Tiếng Việt', catalogue },
];

export { isLocale } from '../../meta/locales';
