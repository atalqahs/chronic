import type { CategoryId } from './ids';

export type { CategoryId } from './ids';
export type HexColor = string & { readonly __brand: 'HexColor' };

export const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;
export const isHexColor = (v: unknown): v is HexColor => typeof v === 'string' && HEX_COLOR.test(v);

export interface Category {
  readonly id: CategoryId;
  readonly name: string;
  readonly color: HexColor;
  readonly order: number;
  readonly createdAt: number;
  readonly updatedAt: number;
}
