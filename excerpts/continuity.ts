function hasContinuityBreak(breaks: readonly number[], fromMs: number, throughMs: number): boolean {
  let low = 0;
  let high = breaks.length;
  while (low < high) {
    const mid = low + Math.floor((high - low) / 2);
    if (breaks[mid] < fromMs) low = mid + 1;
    else high = mid;
  }
  return low < breaks.length && breaks[low] < throughMs;
}

export { hasContinuityBreak };
