// SPIKE (perf/resource-loading): A/B switches read from ?x=a,b. Everything is off by default. Never merge.

const on = new Set((typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('x') ?? '').split(',').filter(Boolean));
export const x = (name: string): boolean => on.has(name);

/** SPIKE ?x=gate: the background run load that PLAY waits for, and whether texture work may run at full speed (a veil hides it). */
export const run: { pending: Promise<void> | null; ready: boolean; fast: boolean } = { pending: null, ready: false, fast: false };
