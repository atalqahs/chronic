import { describe, expect, it } from 'vitest';
import { buildSceneModel } from '@/presentation/scene/buildSceneModel';
import { EMPTY_FILTER } from '@/domain/query/search';
import { calendarDate, toDayNumber } from '@/domain/time/calendarDate';
import { hexToNumber } from '@/design-system/tokens';
import { docWith, makeCategory, makeItem, makeTimeline } from '../../fixtures';

describe('buildSceneModel', () => {
  const cat = makeCategory({ id: 'c', color: '#E19A64' as never });
  const a = makeItem({ id: 'a', title: 'Alpha', categoryId: 'c', kind: 'milestone', status: 'confirmed' });
  const b = makeItem({ id: 'b', title: 'Beta', dependsOn: [{ itemId: 'a', kind: 'finish-start', lagDays: 0 }], actualDate: '2026-06-05' });
  const other = makeItem({ id: 'x', timelineId: 'other' });
  const doc = docWith([a, b, other], [makeTimeline({}), makeTimeline({ id: 'other', kind: 'sandbox', baseTimelineId: 'main' })], [cat]);
  const base = { doc, timelineId: 'main', selectedId: null, filter: EMPTY_FILTER, today: calendarDate('2026-11-26') };

  it('includes only the current timeline, colors by category and keeps kinds', () => {
    const m = buildSceneModel(base);
    expect(m.markers.map((x) => x.id).sort()).toEqual(['a', 'b']);
    expect(m.markers.find((x) => x.id === 'a')).toMatchObject({ kind: 'milestone', color: hexToNumber('#E19A64') });
    expect(m.today).toBe(toDayNumber(calendarDate('2026-11-26')));
    expect(m.variant).toBe('actual');
  });

  it('positions at the actual date and keeps the planned date as a ghost', () => {
    const marker = buildSceneModel(base).markers.find((x) => x.id === 'b');
    expect(marker?.day).toBe(toDayNumber(calendarDate('2026-06-05')));
    expect(marker?.plannedDay).toBe(toDayNumber(calendarDate('2026-06-01')));
  });

  it('filters without dropping the selected item and links dependencies of the selection', () => {
    const m = buildSceneModel({ ...base, filter: { ...EMPTY_FILTER, text: 'Alpha' }, selectedId: 'b' });
    expect(m.markers.map((x) => x.id).sort()).toEqual(['a', 'b']);
    expect(m.links).toEqual([{ fromId: 'a', toId: 'b' }]);
    const hidden = buildSceneModel({ ...base, filter: { ...EMPTY_FILTER, text: 'Alpha' } });
    expect(hidden.markers.map((x) => x.id)).toEqual(['a']);
  });

  it('marks sandboxes with the sandbox visual variant', () => {
    expect(buildSceneModel({ ...base, timelineId: 'other' }).variant).toBe('sandbox');
  });
});
