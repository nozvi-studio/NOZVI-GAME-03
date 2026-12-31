// ASSET-R1 a few pictures as elements, for a screen that draws them on a canvas of its own. No Phaser.

/**
 * `ready` once all of them are in, `failed` at the first one that does not load. Returns a stop: nothing is called after it.
 */
export function loadImages<K extends string>(urls: Readonly<Record<K, string>>, ready: (images: Readonly<Record<K, HTMLImageElement>>) => void,
  failed: () => void, make: () => HTMLImageElement = () => new Image()): () => void {
  const names = Object.keys(urls) as K[];
  const images = names.map(() => make());
  let left = names.length;
  const stop = (): void => { for (const image of images) image.onload = image.onerror = null; };
  images.forEach((image, i) => {
    image.onload = () => {
      image.onload = image.onerror = null;
      if (--left === 0) ready(Object.fromEntries(names.map((name, j) => [name, images[j]!])) as Record<K, HTMLImageElement>);
    };
    image.onerror = () => { stop(); failed(); };
    image.src = urls[names[i]!];
  });
  return stop;
}
