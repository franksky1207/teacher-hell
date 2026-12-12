// Speculation is restricted to presentation projections of already available
// records. This module does not import the engine, RNG, world reducer or storage.
export function preloadBudget(profile, deviceMemory) {
  const constrained = profile?.kind === 'phone' || (Number.isFinite(deviceMemory) && deviceMemory <= 4);
  return constrained ? {concurrency: 1, portraits: 5, backgrounds: 3} :
    profile?.kind === 'tablet' ? {concurrency: 2, portraits: 8, backgrounds: 4} :
      {concurrency: 2, portraits: 10, backgrounds: 6};
}

export function adjacentPages(index, count) {
  return [index + 1, index - 1, index + 2].filter(p => p >= 0 && p < count);
}

export function presentationResultIds(type, detail, option) {
  if (!option) return detail.results.map(row=>row.id);
  const selected = detail.options.findIndex(row=>row.id===option);
  if (selected < 0) return [];
  return detail.results.filter((r,i) => type === 'G' ? i === selected : detail.matrix[option]?.[i] > 0).map(row=>row.id);
}

export function evictPresentationCache(cache, max, protectedKeys = new Set()) {
  for (const key of cache.keys()) {
    if (cache.size <= max) break;
    if (!protectedKeys.has(key)) cache.delete(key);
  }
}

export function createPresentationQueue({concurrency, idle = fn => setTimeout(fn, 0)}) {
  let queue = [], busy = 0, scheduled = false;
  const running = new Set();
  function pump() {
    scheduled = false;
    while (busy < concurrency && queue.length) {
      const {key, load} = queue.shift();
      if (running.has(key)) continue;
      running.add(key);
      busy++;
      Promise.resolve().then(load).catch(() => {}).finally(() => {
        running.delete(key);
        busy--;
        kick();
      });
    }
  }
  function kick() {
    if (!scheduled && queue.length && busy < concurrency) {
      scheduled = true;
      idle(pump);
    }
  }
  return {
    replace(tasks) {
      const unique = new Map();
      for (const task of tasks) if (!unique.has(task.key) && !running.has(task.key)) unique.set(task.key, task);
      queue = [...unique.values()];
      kick();
    },
    clear() { queue = []; },
  };
}
