import { en } from './en';
import { es } from './locales/es';
import { pt } from './locales/pt';
import { fr } from './locales/fr';
import { de } from './locales/de';
import { ja } from './locales/ja';
import { ko } from './locales/ko';
import { zhHans } from './locales/zh-Hans';
import { id } from './locales/id';
import { vi } from './locales/vi';

export interface Locale { id: string; endonym: string; catalogue: Record<string, string> }

// I18N-R1 Each shipped locale owns its provisional translated catalogue.

// I18N-R6 Endonyms are never translated; pseudo-locale xx is deliberately absent.
export const LOCALES: readonly Locale[] = [
  { id: 'en', endonym: 'English', catalogue: en },
  { id: 'es', endonym: 'Español', catalogue: es },
  { id: 'pt', endonym: 'Português', catalogue: pt },
  { id: 'fr', endonym: 'Français', catalogue: fr },
  { id: 'de', endonym: 'Deutsch', catalogue: de },
  { id: 'ja', endonym: '日本語', catalogue: ja },
  { id: 'ko', endonym: '한국어', catalogue: ko },
  { id: 'zh-Hans', endonym: '简体中文', catalogue: zhHans },
  { id: 'id', endonym: 'Bahasa Indonesia', catalogue: id },
  { id: 'vi', endonym: 'Tiếng Việt', catalogue: vi },
];

export { isLocale } from '../../meta/locales';
