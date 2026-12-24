// DBG-R9 text of the debug build. The marble tools are English by design (I18N-R2); the log export follows the locale.
import { activeLocale } from '../game/i18n';

export const MARBLE_TEXT = {
  title: 'Debug', open: 'Open debug sheet', addMarbles: 'Add debug marbles', forceNext: 'Force next shot',
  skin: 'Mystery: new skin', duplicate: 'Mystery: duplicate', resetSkins: 'Reset skins', clearPity: 'Clear pity', save: 'Save',
  columns: ['Pocket', 'Expected', 'Observed'],
  pocket: (n: number): string => `Pocket ${n}`,
  roll: (n: number): string => `Roll x${n}`,
  mystery: (m: { skin: number; duplicate: number; common: number; rare: number }): string =>
    `Mystery: ${m.skin} skin / ${m.duplicate} duplicate (common ${m.common}, rare ${m.rare})`,
  pity: (n: number): string => `Pity fired: ${n}`,
} as const;

interface ExportText { button: string; done: string }
const EXPORT_EN: ExportText = { button: 'Export log', done: 'Log copied' };
const EXPORT: Readonly<Record<string, ExportText>> = {
  de: { button: 'Log exportieren', done: 'Log kopiert' },
  es: { button: 'Exportar registro', done: 'Registro copiado' },
  fr: { button: 'Exporter le journal', done: 'Journal copié' },
  id: { button: 'Ekspor log', done: 'Log disalin' },
  ja: { button: 'ログを書き出す', done: 'ログをコピーしました' },
  ko: { button: '로그 내보내기', done: '로그 복사됨' },
  pt: { button: 'Exportar registro', done: 'Registro copiado' },
  vi: { button: 'Xuất log', done: 'Đã chép log' },
  'zh-Hans': { button: '导出日志', done: '日志已复制' },
};
export const exportText = (): ExportText => EXPORT[activeLocale] ?? EXPORT_EN;
