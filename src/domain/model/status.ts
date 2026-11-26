export const ITEM_STATUSES = ['confirmed', 'expected', 'possible', 'completed', 'postponed', 'cancelled'] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];
export const isItemStatus = (v: unknown): v is ItemStatus => (ITEM_STATUSES as readonly unknown[]).includes(v);
