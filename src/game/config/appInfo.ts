import { parseAppInfo } from './parseAppInfo';

/** ENV-R1 version, links, support address and splash time of this build. */
export const APP_INFO = parseAppInfo(import.meta.env);
