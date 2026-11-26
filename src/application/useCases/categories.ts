import type { EntityChange } from '@/domain/changes/changeSet';
import type { Category, CategoryId, HexColor } from '@/domain/model/category';
import { validateCategory } from '@/domain/rules/validation';
import { err, ok, type Result } from '@/shared/result';
import type { ServiceError } from '../errors';
import type { UseCaseContext } from './context';

export function createCategoryUseCases(ctx: UseCaseContext) {
  return {
    async create(name: string, color: HexColor): Promise<Result<CategoryId, ServiceError>> {
      const now = ctx.clock.now();
      const order = Math.max(-1, ...Object.values(ctx.doc().categories).map((c) => c.order)) + 1;
      const c: Category = { id: ctx.ids.next(), name: name.trim(), color, order, createdAt: now, updatedAt: now };
      const v = validateCategory(c);
      if (!v.ok) return err({ code: 'validation', issues: v.error });
      const r = await ctx.committer.commit({ label: { action: 'category.create', subject: c.name }, changes: [{ type: 'category', before: null, after: c }] });
      return r.ok ? ok(c.id) : r;
    },
    async update(id: CategoryId, patch: Partial<Pick<Category, 'name' | 'color'>>): Promise<Result<void, ServiceError>> {
      const before = ctx.doc().categories[id];
      if (!before) return err({ code: 'not-found' });
      const after: Category = { ...before, ...patch, updatedAt: ctx.clock.now() };
      const v = validateCategory(after);
      if (!v.ok) return err({ code: 'validation', issues: v.error });
      return ctx.committer.commit({ label: { action: 'category.update', subject: after.name }, changes: [{ type: 'category', before, after }] });
    },
    /** Items keep existing; they simply lose the category (same undoable step). */
    async remove(id: CategoryId): Promise<Result<void, ServiceError>> {
      const doc = ctx.doc();
      const c = doc.categories[id];
      if (!c) return err({ code: 'not-found' });
      const now = ctx.clock.now();
      const changes: EntityChange[] = Object.values(doc.items)
        .filter((i) => i.categoryId === id)
        .map((i) => ({ type: 'item', before: i, after: { ...i, categoryId: null, updatedAt: now } }));
      changes.push({ type: 'category', before: c, after: null });
      return ctx.committer.commit({ label: { action: 'category.delete', subject: c.name }, changes });
    },
  };
}
export type CategoryUseCases = ReturnType<typeof createCategoryUseCases>;
