// ASSET-R6 spreads finished images over frames: decoding and uploading many in one frame freezes a slow phone. Pure: the clock is injected.

export interface UploadPacer {
  /** Queue the last step of one image (cache it, upload it). */
  push(job: () => void): void;
  /** True while a cover hides the screen: nothing visible can stutter, so the queue runs without a limit. */
  cover(on: boolean): void;
  readonly waiting: number;
}

export function createUploadPacer(nextFrame: (fn: () => void) => void): UploadPacer {
  const jobs: (() => void)[] = [];
  let covered = false;
  let armed = false;

  const arm = (): void => {
    if (armed || jobs.length === 0) return;
    armed = true;
    nextFrame(run);
  };
  const run = (): void => {
    armed = false;
    try {
      do jobs.shift()?.(); while (covered && jobs.length > 0);
    } finally {
      arm(); // a job that throws is reported by the caller's frame, and the queue goes on
    }
  };

  return {
    push(job) { jobs.push(job); arm(); },
    cover(on) { covered = on; },
    get waiting() { return jobs.length; },
  };
}
