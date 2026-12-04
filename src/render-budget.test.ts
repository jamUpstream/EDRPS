import { describe, expect, it } from 'vitest';
import { createRenderBudget } from './render-budget';

describe('render budget', () => {
  it('reduces effects under sustained load and restores them during quiet frames', () => {
    const budget = createRenderBudget();
    const sample = (interval: number, cost: number, canRecover = true) => {
      for (let i = 0; i < 20; i++) budget.observe(interval, cost, canRecover);
    };
    sample(33, 10);
    expect(budget.limited).toBe(false);
    sample(49, 12);
    expect(budget.limited).toBe(true);
    for (let i = 0; i < 4; i++) sample(33, 9, false);
    expect(budget.limited).toBe(true);
    sample(33, 11);
    sample(33, 11);
    expect(budget.limited).toBe(true);
    sample(33, 11);
    expect(budget.limited).toBe(false);
  });

  it('ignores tab suspension and handles high render cost at a steady cadence', () => {
    const budget = createRenderBudget();
    for (let i = 0; i < 30; i++) budget.observe(800, 70, true);
    expect(budget.limited).toBe(false);
    for (let i = 0; i < 20; i++) budget.observe(33, 27, true);
    expect(budget.limited).toBe(true);
  });
});
