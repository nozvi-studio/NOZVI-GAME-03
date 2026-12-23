// A stand-in for the asset store. No game import: vi.mock factories load this file while the game modules are still loading.
export const flush = (): Promise<void> => new Promise(r => setTimeout(r, 0));

/** Records what Boot asks for; the test decides when a bundle lands and what the bar reads. */
export class FakeAssets {
  readonly asked: string[] = [];
  readonly dropped: string[] = [];
  opts: unknown;
  value = 0;
  /** The bundles the loading bar was asked to cover. */
  covered: readonly string[] = [];
  private readonly waiting = new Map<string, () => void>();
  private wait(id: string): Promise<void> { this.asked.push(id); return new Promise(done => { this.waiting.set(id, done); }); }
  ensure(id: string): Promise<void> { return this.wait(id); }
  hold(id: string): { ready: Promise<void>; drop(): void } { return { ready: this.wait(id), drop: () => { this.dropped.push(id); } }; }
  progress(ids: readonly string[]): number { this.covered = ids; return this.value; }
  async land(...ids: string[]): Promise<void> { for (const id of ids) { this.waiting.get(id)?.(); await flush(); } }
}
let current = new FakeAssets();
export const newFakeAssets = (): FakeAssets => (current = new FakeAssets());
export const installFakeAssets = (_registry: unknown, _scene: unknown, opts: unknown): { store: FakeAssets; run: { background(): void }; menu: { background(): Promise<void> } } => {
  const store = current;
  store.opts = opts;
  return { store, run: { background: () => { store.asked.push('(run in the background)'); } }, menu: { background: async () => { store.asked.push('(menu art after it)'); } } };
};

