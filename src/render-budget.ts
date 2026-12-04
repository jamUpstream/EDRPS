export function createRenderBudget() {
  let limited = false;
  let samples = 0;
  let totalInterval = 0;
  let totalCost = 0;
  let healthyWindows = 0;

  return {
    get limited() { return limited; },
    observe(interval: number, cost: number, canRecover: boolean) {
      // Ignore the first frame and gaps caused by tab suspension.
      if (interval <= 0 || interval > 250) return false;
      samples++;
      totalInterval += interval;
      totalCost += cost;
      if (samples < 20) return false;
      const averageInterval = totalInterval / samples;
      const averageCost = totalCost / samples;
      samples = totalInterval = totalCost = 0;
      const previous = limited;
      if (!limited) {
        limited = averageInterval > 39 || averageCost > 24;
      } else {
        healthyWindows = canRecover && averageInterval <= 35.5 && averageCost <= 19 ? healthyWindows + 1 : 0;
        if (healthyWindows >= 3) {
          limited = false;
          healthyWindows = 0;
        }
      }
      return previous !== limited;
    },
  };
}
