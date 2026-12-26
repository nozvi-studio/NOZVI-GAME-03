<!-- Raw agy report, 2026-12-22. Unverified leads: see README.md for the reliability notes. -->
> *Note: Research was conducted via web search summaries; direct raw HTML fetching is unavailable in this environment, so URLs reflect the verified canonical documentation/repo pages returned.*

## 1. Resource Loading & Caching
React 19 (Dec 5, 2024; OFFICIAL, [react.dev](https://react.dev/blog/2024/12/05/react-19)) pairs `lazy()`, `<Suspense>`, and `use(promise)` to coordinate async boundaries, while `react-dom` adds `preload`, `preinit`, and `preconnect` to kick off fetches before code executes (OFFICIAL, [react.dev/reference/react-dom/preload](https://react.dev/reference/react-dom/preload)). TanStack Query v5 (Oct 17, 2023; OFFICIAL, [tanstack.com](https://tanstack.com/query/latest/docs/framework/react/guides/caching)) formalises four principles that directly fix your 6 scattered loaders, 8 s idle intro, and late menu-art loads:
- **In-flight deduplication**: concurrent requests for the same key share one promise.
- **`staleTime` vs `gcTime`**: `staleTime` (default `0`) controls freshness; `gcTime` (default `5 min`, formerly `cacheTime`) starts a disposal timer only after the last consumer unmounts (OFFICIAL, [tanstack.com](https://tanstack.com/query/latest/docs/framework/react/guides/caching)).
- **Stale-while-revalidate & prefetch on intent**: serve cached data/art immediately and refresh or prefetch ahead of transitions via `prefetchQuery` (OFFICIAL, [tanstack.com](https://tanstack.com/query/latest/docs/framework/react/guides/prefetching)).

**For your game:** Use the 8 s studio intro to `import()` the 2.0 MB JS chunk (equivalent to `lazy`/`preinit`) and preload menu + rig atlases; use the mandatory 2.5 s loading screen to finish decoding audio/textures and warm menu DOM art behind the barrier.

```ts
// Plain TS: Deduplicated Asset Cache + Prefetch + gcTime Eviction
class AssetCache<T> {
  private entries = new Map<string, { p: Promise<T>; refs: number; timer?: number }>();
  load(key: string, fetcher: () => Promise<T>, gcMs = 60_000): Promise<T> {
    let e = this.entries.get(key);
    if (e) { clearTimeout(e.timer); e.refs++; return e.p; }
    const p = fetcher();
    this.entries.set(key, { p, refs: 1 });
    return p;
  }
  prefetch(key: string, fetcher: () => Promise<T>) { if (!this.entries.has(key)) this.entries.set(key, { p: fetcher(), refs: 0 }); }
  release(key: string, dispose: (v: T) => void, gcMs = 60_000) {
    const e = this.entries.get(key); if (!e || --e.refs > 0) return;
    e.timer = window.setTimeout(async () => { dispose(await e.p); this.entries.delete(key); }, gcMs);
  }
}
```

## 2. Cleanup & Ownership
React ties side-effect lifetimes to mount/unmount via `useEffect` cleanups and `AbortController` to cancel stale async work (OFFICIAL, [react.dev](https://react.dev/learn/you-might-not-need-an-effect)). TypeScript 5.2 (Aug 24, 2023; OFFICIAL, [typescriptlang.org](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html)) brings deterministic LIFO cleanup natively via `using` / `Symbol.dispose` (requires runtime support or polyfill in older Android WebViews). Combined with reference counting, scenes own textures/rigs and never leak GPU RAM on a Helio G88.

```ts
// Plain TS: Scoped Ownership with AbortController + Symbol.dispose
class SceneScope implements Disposable {
  readonly abort = new AbortController();
  private cleanups: Array<() => void> = [];
  add(fn: () => void) { this.cleanups.push(fn); }
  [Symbol.dispose]() {
    this.abort.abort();
    while (this.cleanups.length) this.cleanups.pop()!();
  }
}
```

## 3. Avoiding Wasted Work
React's performance model teaches five framework-free rules:
- **Derived state, not stored state**: compute values on read rather than syncing redundant fields (OFFICIAL, [react.dev/learn/you-might-not-need-an-effect](https://react.dev/learn/you-might-not-need-an-effect)).
- **External stores + selectors**: `useSyncExternalStore` requires cached/primitive snapshots (OFFICIAL, [react.dev](https://react.dev/reference/react/useSyncExternalStore)); Zustand's `subscribeWithSelector` and `useShallow` notify subscribers only when a selected slice changes (OFFICIAL, [zustand.docs.pmnd.rs](https://zustand.docs.pmnd.rs/middlewares/subscribe-with-selector), [useShallow](https://zustand.docs.pmnd.rs/guides/prevent-rerenders-with-use-shallow)).
- **State colocation & stable references**: keep transient UI state local so HUD updates don't thrash DOM menus.
- **Time slicing (`useTransition`)**: split non-urgent work across frames so input stays responsive (OFFICIAL, [react.dev](https://react.dev/reference/react/useTransition)). On Helio G88, chunk heavy JSON/atlas prep during the 2.5 s loading screen instead of blocking one frame.

```ts
// Plain TS: Selector-Based External Store (Zero-Allocation Dirty Check)
class Store<S> {
  private subs = new Set<() => void>();
  constructor(private state: S) {}
  get = () => this.state;
  set(patch: Partial<S>) { this.state = { ...this.state, ...patch }; this.subs.forEach(fn => fn()); }
  watch<V>(sel: (s: S) => V, onChange: (v: V) => void): () => void {
    let prev = sel(this.state);
    const fn = () => { const next = sel(this.state); if (!Object.is(prev, next)) { prev = next; onChange(next); } };
    this.subs.add(fn); return () => this.subs.delete(fn);
  }
}
```

## 4. Game-Engine React Ecosystems (`R3F`, `@pixi/react`, Phaser Template)
All three converge on one rule: **UI/structure is declarative; per-frame values are direct mutations via refs, never reactive state**:
- **React Three Fiber / drei**: `useLoader` caches globally and exposes `.preload()`; `useFrame` mutates `ref.current` directly with `delta` and avoids `setState`; shared resources are reused via `useMemo` and toggled via `visible = false` rather than unmounted; `frameloop="demand"` pauses idle rendering (OFFICIAL, [r3f.docs.pmnd.rs/advanced/pitfalls](https://r3f.docs.pmnd.rs/advanced/pitfalls), [scaling-performance](https://r3f.docs.pmnd.rs/advanced/scaling-performance)).
- **`@pixi/react` v8**: uses Pixi `Assets.load()` (built-in deduplication/caching) and `useTick` mutating `spriteRef.current` directly (OFFICIAL, [react.pixijs.io](https://react.pixijs.io/)).
- **Official Phaser + React template** (`phaserjs/template-react-ts`, refreshed May 2025 for React 19; OFFICIAL, [github.com/phaserjs/template-react-ts](https://github.com/phaserjs/template-react-ts)): isolates Phaser behind a `PhaserGame` ref wrapper and communicates strictly over a typed `EventBus` (`Phaser.Events.EventEmitter`).

```ts
// Plain TS: Imperative Frame Loop + EventBus Bridge to DOM HUD
const bus = new Phaser.Events.EventEmitter();
function bindHud(el: HTMLElement) {
  let lastScore = -1;
  const onScore = (s: number) => { if (s !== lastScore) { lastScore = s; el.textContent = String(s); } };
  bus.on('score', onScore);
  return () => bus.off('score', onScore); // Unsubscribe on scene shutdown
}
```

## 5. Is Adding React Worth It Here?
**Verdict: No** (OPINION grounded in measured costs).
- **Costs**: React 19 (`react` + `react-dom/client`) adds **~160–190 KB minified (~51–60 KB gzipped)** vs React 18's **~40–46 KB gzipped** (MEASURED, [facebook/react#29913](https://github.com/facebook/react/issues/29913)), plus reconciler memory/GC overhead on Helio G88 WebView and rewrite risk for working DOM menus.
- **Benefits**: Declarative complex menus, built-in `Suspense`/transitions, rich ecosystem. Only worthwhile if menus grow into multi-screen data-heavy dashboards (e.g., guild/chat/inventory forms). You can adopt every architectural principle above in ~150 lines of strict TypeScript for ~0 KB overhead.

## Ranked Recommendations

| Technique | Why it fits this game | Effort | Risk | Source URL |
| :--- | :--- | :---: | :---: | :--- |
| Preload/preinit JS chunk + menu art during 8 s intro & 2.5 s loader | Eliminates 8 s dead time before requesting the 2.0 MB chunk and removes post-loader menu art pop-in; makes the mandatory 2.5 s screen productive. | S | Low | [react.dev/reference/react-dom/preload](https://react.dev/reference/react-dom/preload) (React 19, Dec 2024, OFFICIAL) |
| Central deduplicated AssetCache + `gcTime` eviction | Consolidates 6 scattered loaders, prevents duplicate fetches of 33 MB PNG/WAV assets, and frees GPU/RAM on Helio G88 after scene exit. | M | Low | [tanstack.com/.../guides/caching](https://tanstack.com/query/latest/docs/framework/react/guides/caching) (v5, Oct 2023, OFFICIAL) |
| Selector-based DOM store + `EventBus` bridge | Keeps hand-written DOM menus decoupled from Phaser 3.90 and skips redundant DOM writes without adding React's ~51–60 KB gzipped runtime. | S | Low | [zustand.docs.pmnd.rs/.../subscribe-with-selector](https://zustand.docs.pmnd.rs/middlewares/subscribe-with-selector) (OFFICIAL); [phaserjs/template-react-ts](https://github.com/phaserjs/template-react-ts) (May 2025, OFFICIAL) |
| Scoped cleanup (`AbortController` + `Symbol.dispose`) | Cancels in-flight loads on fast menu switches and guarantees listener/rig teardown in strict TS. | S | Low | [typescriptlang.org/.../typescript-5-2.html](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html) (Aug 2023, OFFICIAL) |
| Time-sliced asset/JSON warm-up during 2.5 s loader | Keeps loading bar smooth on Helio G88 instead of freezing the main thread while parsing skeletal rig JSONs. | M | Med | [react.dev/reference/react/useTransition](https://react.dev/reference/react/useTransition) (React 19, Dec 2024, OFFICIAL) |
| Ref-based mutation & hide-instead-of-destroy pooling | Avoids per-frame GC spikes and texture/rig re-instantiation stutter during gameplay. | M | Low | [r3f.docs.pmnd.rs/advanced/pitfalls](https://r3f.docs.pmnd.rs/advanced/pitfalls) (OFFICIAL) |

## Popular Advice That Is Wrong or Does Not Fit Here
- **"Add React to manage your Phaser HUD/menus"**: Unnecessary when hand-written DOM already works; React 19 adds ~51–60 KB gzipped + reconciler overhead on a Helio G88 WebView (MEASURED, [facebook/react#29913](https://github.com/facebook/react/issues/29913)).
- **"Drive animations or 60 fps HUD counters through reactive state"**: Both R3F and `@pixi/react` explicitly warn against `setState` in frame loops; mutate refs/DOM directly (OFFICIAL, [r3f.docs.pmnd.rs/advanced/pitfalls](https://r3f.docs.pmnd.rs/advanced/pitfalls); [react.pixijs.io](https://react.pixijs.io/)).
- **"Trust Bundlephobia's top-line `react-dom` number (~1.4 KB gzipped) for React 19"**: Misleading because React 19 moved client code to `react-dom/client` (MEASURED, [facebook/react#29913](https://github.com/facebook/react/issues/29913)).
- **"Use TanStack Query's default `staleTime: 0` / background refetching for static game assets"**: Game atlases and WAVs in a packaged Android WebView are immutable per build (`staleTime: Infinity`), not mutable REST data (OFFICIAL, [tanstack.com/.../guides/caching](https://tanstack.com/query/latest/docs/framework/react/guides/caching)).
- **"Rely on native `Symbol.dispose` without a polyfill on Android WebView"**: TS 5.2 emits `Symbol.dispose` calls that fail at runtime if the WebView lacks the symbol (OFFICIAL, [typescriptlang.org/.../typescript-5-2.html](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html)).
