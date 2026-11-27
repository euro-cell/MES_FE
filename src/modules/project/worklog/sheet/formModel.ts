/**
 * DB 매칭 정보와 ExcelRenderer의 이름정의(칸 이름 -> 값) 형식을 서로 변환한다.
 * - slot: 저장 값 하나. 필드 key와 반복 순번으로 구분한다.
 * - range: 화면의 칸 하나. 한 값이 여러 칸에 매칭될 수 있다.
 */
import type ExcelJS from 'exceljs';
import type { NamedRangeInfo } from '../shared/excelUtils';
import { parseAddress } from '../../worklog-settings/cellUtils';
import type { Mapping } from '../../worklog-settings/worklogSettingsTypes';
import { getPrintedValue } from './excelModel';
import type { FormField, SheetValues, WorklogForm } from './sheetTypes';

export interface Equipment {
  id: number;
  name: string;
}

export interface Slot {
  id: string;
  field: FormField;
  groupKey: string | null;
  index: number;
}

export interface SheetCell {
  range: string;
  slot: Slot;
  sheet: string;
  address: string;
}

export type SlotValues = Record<string, unknown>;

export const slotId = (fieldKey: string, index: number) => `${fieldKey}|${index}`;

export function buildCells(form: WorklogForm, mappings: Mapping[]): SheetCell[] {
  const slots = new Map<string, Slot>();
  for (const section of form.sections) {
    for (const field of section.fields) {
      slots.set(slotId(field.key, 0), { id: slotId(field.key, 0), field, groupKey: null, index: 0 });
    }
    for (const group of section.groups) {
      for (const field of group.fields) {
        for (const index of field.repeatIndexes) {
          slots.set(slotId(field.key, index), { id: slotId(field.key, index), field, groupKey: group.key, index });
        }
      }
    }
  }

  return mappings.flatMap((mapping, order) => {
    const slot = slots.get(slotId(mapping.fieldKey, mapping.repeatIndex ?? 0));
    return slot ? [{ range: `${slot.id}|${order}`, slot, sheet: mapping.sheet, address: mapping.cell }] : [];
  });
}

export function toNamedRanges(cells: SheetCell[], sheet: string): Record<string, NamedRangeInfo> {
  return Object.fromEntries(
    cells
      .filter(c => c.sheet === sheet)
      .map(c => {
        const { row, col } = parseAddress(c.address);
        return [c.range, { name: c.range, sheetName: sheet, cellAddress: c.address, row, col, value: undefined }];
      }),
  );
}

const isEmpty = (value: unknown) => value === undefined || value === null || (typeof value === 'string' && value.trim() === '');

/** 저장 값 -> 화면 값 */
function toDisplay(field: FormField, value: unknown, equipments: Equipment[]) {
  if (isEmpty(value)) return undefined;
  if (field.type === 'check') return value ? '√' : '';
  if (field.type === 'equipment') return equipments.find(e => e.id === value)?.name ?? `설비 #${value}`;
  if (field.type === 'date') return String(value).slice(0, 10);
  return value;
}

const readStored = (values: SheetValues, slot: Slot) =>
  slot.groupKey ? (values[slot.groupKey] as SheetValues[] | undefined)?.[slot.index]?.[slot.field.key] : values[slot.field.key];

export function fromStored(cells: SheetCell[], values: SheetValues, equipments: Equipment[]): SlotValues {
  const result: SlotValues = {};
  for (const { slot } of cells) {
    const shown = toDisplay(slot.field, readStored(values, slot), equipments);
    if (shown !== undefined) result[slot.id] = shown;
  }
  return result;
}

/** 신규 작성의 초기값: 양식에 인쇄된 값 중 타입에 맞는 것 */
export function fromTemplate(cells: SheetCell[], workbook: ExcelJS.Workbook, equipments: Equipment[]): SlotValues {
  const result: SlotValues = {};
  for (const { slot, sheet, address } of cells) {
    const printed = getPrintedValue(workbook, sheet, address);
    if (printed === undefined || slot.field.readonly) continue;

    const { type, options } = slot.field;
    const text = String(printed).trim();
    const usable =
      type === 'number'
        ? typeof printed === 'number'
        : type === 'select'
          ? options?.includes(text)
          : type === 'check'
            ? text === '√'
            : type === 'equipment'
              ? equipments.some(e => e.name === text)
              : type !== 'date' && type !== 'time';
    if (usable) result[slot.id] = type === 'number' ? printed : text;
  }
  return result;
}

/** 화면 값 -> 저장 값. 비어 있는 항목은 보내지 않는다. */
export function toStored(cells: SheetCell[], slotValues: SlotValues, equipments: Equipment[], original: SheetValues): SheetValues {
  const result: SheetValues = {};
  const groups: Record<string, SheetValues[]> = {};

  for (const slot of new Map(cells.map(c => [c.slot.id, c.slot])).values()) {
    const { field, groupKey, index } = slot;
    if (field.readonly) continue;

    const shown = slotValues[slot.id];
    const before = readStored(original, slot);
    let value: unknown = isEmpty(shown) ? undefined : shown;

    if (field.type === 'check') {
      // 빈 칸은 '체크 안 함'으로 저장되어 있던 경우에만 false로 유지한다.
      value = shown === '√' ? true : before === false || before === true ? false : undefined;
    } else if (field.type === 'equipment' && value !== undefined) {
      const unchanged = toDisplay(field, before, equipments) === value;
      value = unchanged ? before : (equipments.find(e => e.name === value)?.id ?? value);
    }
    if (value === undefined) continue;

    if (!groupKey) {
      result[field.key] = value;
      continue;
    }
    const rows = (groups[groupKey] ??= []);
    while (rows.length <= index) rows.push({});
    rows[index][field.key] = value;
  }
  return { ...result, ...groups };
}
