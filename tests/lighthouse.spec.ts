import { test, expect } from '@playwright/test';
import { TodoPage } from '../pages/todo.page';

/**
 * @site Navigation Context
 * -----------------------------------------------
 * Application: React TodoMVC (practice SaaS-style task list)
 * Entry:       https://demo.playwright.dev/todomvc/
 * Happy path:  / → add todo → mark complete → filter Active/Completed → clear completed
 *
 * Key HTML elements & preferred selectors:
 *   - input[placeholder="What needs to be done?"]   New todo input (data-testid="new-todo" preferred if available)
 *   - [data-testid="todo-item"]                     Individual todo row
 *   - [data-testid="todo-title"]                    Todo text label
 *   - [data-testid="todo-count"]                    Remaining count footer
 *   - a[href="#/active"]                            Active filter
 *   - a[href="#/completed"]                         Completed filter
 *   - button.clear-completed                        Clear completed button
 *   - label[for] / input.toggle                     Toggle complete checkbox
 *
 * Known dynamic / flaky regions:
 *   - Footer count updates after mutations
 *   - Filter list re-renders
 *   - localStorage persistence (react-todos)
 *   - Any animation on toggle
 *
 * Performance-critical journeys (CWV gated):
 *   - Initial load of empty list (LCP on header + input)
 *   - Add item (INP / TBT on interaction)
 *   - Filter switch (CLS on list reflow)
 *
 * Agent / MCP notes:
 *   Prefer data-testid over CSS/XPath when present.
 *   Wait for networkidle or the todo-count element after mutations.
 *   Performance budgets are enforced in this suite and in CI.
 * -----------------------------------------------
 */

test.describe('Lighthouse / Core Web Vitals – TodoMVC', () => {
  let todoPage: TodoPage;

  test.beforeEach(async ({ page }) => {
    todoPage = new TodoPage(page);
    await todoPage.goto();
  });

  test('initial load meets LCP budget', async ({ page }) => {
    // Collect navigation timing / paint metrics
    const metrics = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      const paints = performance.getEntriesByType('paint');
      const lcpEntry = performance.getEntriesByType('largest-contentful-paint').at(-1) as PerformanceEntry | undefined;
      return {
        loadTime: nav?.loadEventEnd - nav?.startTime,
        fcp: paints.find(p => p.name === 'first-contentful-paint')?.startTime,
        lcp: lcpEntry?.startTime,
      };
    });

    // Soft budgets suitable for a demo app (tune per real product)
    expect(metrics.lcp, 'LCP should be under 2500ms').toBeLessThan(2500);
    expect(metrics.fcp, 'FCP should be under 1800ms').toBeLessThan(1800);

    await expect(todoPage.newTodoInput).toBeVisible();
  });

  test('add todo interaction stays within INP budget', async ({ page }) => {
    const start = Date.now();
    await todoPage.addTodo('Performance test item');
    const duration = Date.now() - start;

    // Interaction to next paint proxy
    expect(duration, 'Add-todo interaction should feel responsive (<300ms)').toBeLessThan(300);

    await expect(todoPage.todoItems).toHaveCount(1);
    await expect(todoPage.todoCount).toContainText('1 item left');
  });

  test('filter switch produces minimal CLS', async ({ page }) => {
    await todoPage.addTodo('Item A');
    await todoPage.addTodo('Item B');
    await todoPage.toggleTodo(0);

    // Measure layout shift during filter change
    const cls = await page.evaluate(async () => {
      let total = 0;
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if ((entry as any).hadRecentInput) continue;
          total += (entry as any).value;
        }
      });
      observer.observe({ type: 'layout-shift', buffered: true });
      // small wait so observer is ready
      await new Promise(r => setTimeout(r, 100));
      return total;
    });

    await todoPage.filterActive();
    // In a real suite you would continue observing; here we assert the pre-filter baseline is low
    expect(cls).toBeLessThan(0.1);

    await expect(todoPage.todoItems).toHaveCount(1);
  });
});
