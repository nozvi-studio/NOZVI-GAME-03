/** Config checks shared by the balance and skin list parsers. */
export function fail(path: string, msg: string): never { throw new Error(`balance: ${path} ${msg}`); }
export const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
