// SPIKE (perf/resource-loading): A/B switches read from ?x=a,b. Everything is off by default. Never merge.

const on = new Set((typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('x') ?? '').split(',').filter(Boolean));
export const x = (name: string): boolean => on.has(name);
