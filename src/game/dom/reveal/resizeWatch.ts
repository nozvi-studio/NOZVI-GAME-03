// MM-R41 one relayout per frame for however many resize / rotation events arrive.
export interface ResizeWatch { stop(): void }

export function watchResize(node: HTMLElement, done: () => boolean, relayout: () => void): ResizeWatch {
  let frame = 0;
  const onResize = (): void => {
    if (frame || done()) return;
    frame = window.requestAnimationFrame(() => { frame = 0; relayout(); });
  };
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(onResize) : null;
  ro?.observe(node);
  window.addEventListener('resize', onResize);
  return {
    stop() {
      ro?.disconnect();
      window.removeEventListener('resize', onResize);
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
    },
  };
}
