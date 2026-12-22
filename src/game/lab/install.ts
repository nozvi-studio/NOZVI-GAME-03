// SPIKE (perf/resource-loading): loader patches behind ?x= switches. Never merge.
import Phaser from 'phaser';
import { x } from './x';

/** ms of texture work allowed per frame by `budget`. */
const BUDGET_MS = 6;
interface LabFile { type: string; state: number; data: unknown; xhrLoader?: { response?: unknown } | null }
interface LabLoader { fileProcessComplete(file: LabFile): void }

export function installLab(): void {
  if (!x('one') && !x('budget') && !x('decode') && !x('bitmap')) return;
  const proto = (Phaser.Loader.LoaderPlugin as unknown as { prototype: LabLoader }).prototype;
  const original = proto.fileProcessComplete;
  const ready: (() => void)[] = [];
  let armed = false;
  const drain = (): void => {
    armed = false;
    const t0 = performance.now();
    do { ready.shift()?.(); } while (ready.length > 0 && x('budget') && performance.now() - t0 < BUDGET_MS);
    if (ready.length > 0) arm();
  };
  const arm = (): void => { if (!armed) { armed = true; requestAnimationFrame(drain); } };
  proto.fileProcessComplete = function (this: LabLoader, file: LabFile): void {
    const img = file.data;
    if (!(img instanceof HTMLImageElement)) { original.call(this, file); return; }
    const finish = (): void => {
      const run = (): void => { original.call(this, file); };
      if (x('one') || x('budget')) { ready.push(run); arm(); } else run();
    };
    const blob = file.xhrLoader?.response;
    if (x('bitmap') && file.type === 'image' && blob instanceof Blob) {
      createImageBitmap(blob, { premultiplyAlpha: 'premultiply' }).then(b => { file.data = b; }, () => undefined).then(finish);
    } else if (x('decode') || x('bitmap')) img.decode().then(finish, finish);
    else finish();
  };
}
