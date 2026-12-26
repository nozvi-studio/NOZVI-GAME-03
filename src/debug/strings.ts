// DBG-R9 text of the debug build. The panel is English by design (I18N-R2); the log export follows the locale.
import { activeLocale } from '../game/i18n';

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
