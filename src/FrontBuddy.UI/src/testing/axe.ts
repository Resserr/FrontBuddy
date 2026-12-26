import axe from 'axe-core';
import { expect } from 'vitest';

/**
 * Runs axe on a rendered element and fails with the violation ids and targets.
 * Colour contrast is off: jsdom can't compute styles; contrast is checked by hand in both themes.
 */
export async function expectNoAxeViolations(element: Element): Promise<void> {
  const result = await axe.run(element, {
    rules: { 'color-contrast': { enabled: false } },
  });
  const violations = result.violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  );
  expect(violations).toEqual([]);
}
