/** MEC-003-R22 hand an error to the page's error log (main.ts) without stopping the caller. Works where `reportError` does not exist yet. */
export function reportLater(error: unknown): void {
  setTimeout(() => { throw error; });
}
