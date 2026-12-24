// MEC-003-R21 DBG-R8 `window.__summarize(json)`: playtest numbers of an exported run log, for the console. Pure.
import type { Balance } from '../core';
import { deathCauseReport, summarizeLog, type RunLog } from '../meta';

export function installSummarize(balance: Balance, win: { __summarize?: (json: string) => unknown }): void {
  win.__summarize = (json: string) => {
    const log = JSON.parse(json) as RunLog;
    return {
      ...summarizeLog(log, balance.log.sessionGapMs),
      deathReport: deathCauseReport(log, balance.log.sessionGapMs),
    };
  };
}
