import { Page, Locator, expect } from '@playwright/test';

export class TodoPage {
  readonly page: Page;
  readonly newTodoInput: Locator;
  readonly todoItems: Locator;
  readonly todoCount: Locator;
  readonly activeFilter: Locator;
  readonly completedFilter: Locator;
  readonly clearCompleted: Locator;

  constructor(page: Page) {
    this.page = page;
    this.newTodoInput = page.getByPlaceholder('What needs to be done?');
    this.todoItems = page.locator('[data-testid="todo-item"]');
    this.todoCount = page.locator('[data-testid="todo-count"]');
    this.activeFilter = page.locator('a[href="#/active"]');
    this.completedFilter = page.locator('a[href="#/completed"]');
    this.clearCompleted = page.locator('button.clear-completed');
  }

  async goto() {
    await this.page.goto('/');
    await expect(this.newTodoInput).toBeVisible();
  }

  async addTodo(text: string) {
    await this.newTodoInput.fill(text);
    await this.newTodoInput.press('Enter');
  }

  async toggleTodo(index: number) {
    const checkbox = this.todoItems.nth(index).locator('input.toggle');
    await checkbox.click();
  }

  async filterActive() {
    await this.activeFilter.click();
  }

  async filterCompleted() {
    await this.completedFilter.click();
  }
}
