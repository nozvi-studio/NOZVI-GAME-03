// ASSET-R6 ASSET-R11 brings pictures that only the page (DOM) shows into the browser's cache, few at a time. Pure DOM: they never reach the GPU as textures.

export interface PageImages {
  has(url: string): boolean;
  load(url: string, done: (ok: boolean) => void): void;
  /** True while a cover hides the screen: the queue then runs without a limit. */
  cover(on: boolean): void;
}

export function createPageImages(parallelVisible: number): PageImages {
  const loaded = new Set<string>();
  const running = new Set<HTMLImageElement>(); // held here, so a running download is never garbage collected
  const waiting: { readonly url: string; readonly done: (ok: boolean) => void }[] = [];
  let covered = false;

  const next = (): void => {
    while (waiting.length > 0 && (covered || running.size < parallelVisible)) {
      const { url, done } = waiting.shift()!;
      const img = new Image();
      const end = (ok: boolean): void => {
        running.delete(img);
        if (ok) loaded.add(url);
        done(ok);
        next();
      };
      running.add(img);
      img.onload = () => { end(true); };
      img.onerror = () => { end(false); };
      img.src = url;
    }
  };

  return {
    has: url => loaded.has(url),
    load(url, done) { waiting.push({ url, done }); next(); },
    cover(on) { covered = on; next(); },
  };
}
