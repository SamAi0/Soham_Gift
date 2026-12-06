/**
 * Adaptive Progressive Loading utility for Soham Gifting.
 * Dynamically determines product batch sizes and image prefetch concurrency
 * based on network capability, device hardware, viewport width, and observed load timings.
 */

let observedTimings = [];

/**
 * Detect network, device, and viewport capabilities with safe fallbacks.
 * Returns { initialBatch, stepBatch, prefetchConcurrency, tier }
 */
export function getAdaptiveBatchConfig() {
  const conn = typeof navigator !== 'undefined'
    ? (navigator.connection || navigator.mozConnection || navigator.webkitConnection)
    : null;

  const effectiveType = conn?.effectiveType || '4g';
  const saveData = Boolean(conn?.saveData);
  const downlink = typeof conn?.downlink === 'number' ? conn.downlink : null;

  const deviceMemory = typeof navigator !== 'undefined' && typeof navigator.deviceMemory === 'number'
    ? navigator.deviceMemory
    : 4;
  const hardwareConcurrency = typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number'
    ? navigator.hardwareConcurrency
    : 4;
  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1280;

  let tier = 'normal';
  let initialBatch = 12;
  let stepBatch = 12;
  let prefetchConcurrency = 3;

  if (saveData || effectiveType === 'slow-2g' || effectiveType === '2g' || (downlink !== null && downlink < 0.5)) {
    tier = 'very-slow';
    initialBatch = 6;
    stepBatch = 6;
    prefetchConcurrency = 1;
  } else if (effectiveType === '3g' || (downlink !== null && downlink < 1.5)) {
    tier = 'slow';
    initialBatch = 8;
    stepBatch = 8;
    prefetchConcurrency = 2;
  } else if (
    effectiveType === '4g' &&
    (downlink === null || downlink >= 5) &&
    deviceMemory >= 4 &&
    hardwareConcurrency >= 4 &&
    viewportWidth >= 768
  ) {
    tier = 'fast';
    initialBatch = 16;
    stepBatch = 16;
    prefetchConcurrency = 4;
  }

  // Clamp for low-end devices (low RAM or very few CPU cores)
  if (deviceMemory <= 2 || hardwareConcurrency <= 2) {
    initialBatch = Math.min(initialBatch, 8);
    stepBatch = Math.min(stepBatch, 8);
    prefetchConcurrency = Math.min(prefetchConcurrency, 2);
  }

  // Adjust stepBatch dynamically based on recent observed API/image load timings
  if (observedTimings.length > 0) {
    const avgMs = observedTimings.reduce((sum, t) => sum + t, 0) / observedTimings.length;
    if (avgMs > 2500) {
      stepBatch = Math.max(4, Math.floor(stepBatch * 0.5));
      prefetchConcurrency = 1;
    } else if (avgMs > 1200) {
      stepBatch = Math.max(6, Math.floor(stepBatch * 0.75));
      prefetchConcurrency = Math.min(prefetchConcurrency, 2);
    } else if (avgMs < 400 && tier === 'fast') {
      stepBatch = 20;
    }
  }

  return {
    initialBatch,
    stepBatch,
    prefetchConcurrency,
    tier,
  };
}

/**
 * Record an observed API or image batch load duration in milliseconds.
 * Keeps a rolling window of the last 5 measurements.
 */
export function recordLoadTiming(ms) {
  if (typeof ms !== 'number' || Number.isNaN(ms) || ms < 0) return;
  observedTimings.push(ms);
  if (observedTimings.length > 5) {
    observedTimings = observedTimings.slice(-5);
  }
}

/**
 * Reset recorded timings (useful for testing).
 */
export function resetLoadTimings() {
  observedTimings = [];
}
