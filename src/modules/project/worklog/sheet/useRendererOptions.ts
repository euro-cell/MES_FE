import { useQueries, useQuery } from '@tanstack/react-query';
import { getMaterialLots } from '../../../../api/material';
import { getSheetWorklogs } from '../../../../api/project/worklogSheet';
import { useMaterialCategories } from '../shared/useMaterialCategories';
import { LABEL_CATEGORY_MAP } from '../shared/processCategories';
import { slotId, type SheetCell, type SlotValues } from './formModel';
import type { WorklogDocument } from './queries';

/** 자재 분류 필드의 key. 같은 반복 블록의 자재 LOT 필드와 연결한다. */
const MATERIAL_NAME_KEY = 'materialName';
const LINE_OPTIONS = Object.keys(LABEL_CATEGORY_MAP);

/** 현재 값이 목록에 없어도 선택 상태로 보이게 한다. */
const withCurrent = (options: string[], current: unknown) => {
  const value = String(current ?? '');
  return value && !options.includes(value) ? [value, ...options] : options;
};

/** ExcelRenderer에 넘길 칸별 입력 방식 */
export function useRendererOptions({ form, equipments }: WorklogDocument, cells: SheetCell[], values: SlotValues) {
  const { categories } = useMaterialCategories();

  // 같은 반복 블록에 자재 LOT 필드가 있는 materialName만 자재 분류로 본다.
  const materialGroups = new Set(
    cells.filter(c => c.slot.field.type === 'materialLot' && c.slot.groupKey).map(c => c.slot.groupKey),
  );
  const isCategoryCell = ({ slot }: SheetCell) => slot.field.key === MATERIAL_NAME_KEY && materialGroups.has(slot.groupKey);
  const categoryGroups = new Set(cells.filter(isCategoryCell).map(c => c.slot.groupKey));

  const categoryOf = (cell: SheetCell) => String(values[slotId(MATERIAL_NAME_KEY, cell.slot.index)] ?? '');
  const usedCategories = [
    ...new Set(
      cells
        .filter(c => c.slot.field.type === 'materialLot' && categoryGroups.has(c.slot.groupKey))
        .map(categoryOf)
        .filter(Boolean),
    ),
  ];
  const lotQueries = useQueries({
    queries: usedCategories.map(category => ({
      queryKey: ['worklogSheet', 'materialLots', category],
      queryFn: () => getMaterialLots({ category }),
    })),
  });

  const hasLooseLot = cells.some(c => c.slot.field.type === 'materialLot' && !categoryGroups.has(c.slot.groupKey));
  const allLots = useQuery({
    queryKey: ['worklogSheet', 'materialLots'],
    queryFn: () => getMaterialLots(),
    enabled: hasLooseLot,
  });
  const prevLots = useQuery({
    queryKey: ['worklogSheet', 'prevLots', form.projectId],
    queryFn: () => getSheetWorklogs(form.projectId),
    enabled: cells.some(c => c.slot.field.type === 'prevProcessLot'),
    staleTime: 0,
  });

  const selectFields: Record<string, string[]> = {};
  const multiSelectFields: Record<string, string[]> = {};
  const comboFields: Record<string, string[]> = {};
  const lineValue = values[slotId('line', 0)];

  for (const cell of cells) {
    const { range, slot } = cell;
    const { field } = slot;
    if (field.readonly) continue;
    const current = values[slot.id];

    if (field.key === 'line') {
      selectFields[range] = withCurrent(LINE_OPTIONS, current);
    } else if (field.type === 'equipment') {
      let list: { name: string }[] = equipments.production;
      if (field.key === 'plant') {
        const matched = equipments.line.filter(e => e.line === lineValue);
        list = matched.length > 0 ? matched : equipments.line;
      }
      selectFields[range] = withCurrent([...new Set(list.map(e => e.name))], current);
    } else if (field.type === 'check') {
      selectFields[range] = ['√'];
    } else if (field.type === 'select') {
      selectFields[range] = withCurrent(field.options ?? [], current);
    } else if (isCategoryCell(cell) && categories.length > 0) {
      selectFields[range] = withCurrent(categories, current);
    } else if (field.type === 'materialLot') {
      if (categoryGroups.has(slot.groupKey)) {
        const lots = lotQueries[usedCategories.indexOf(categoryOf(cell))]?.data?.map(l => l.lot) ?? [];
        const selected = String(current ?? '')
          .split(',')
          .map(v => v.trim())
          .filter(Boolean);
        // 기존 화면처럼 LOT가 있을 때만 다중 선택, 없으면 직접 입력
        if (lots.length > 0) multiSelectFields[range] = [...new Set([...selected, ...lots])];
      } else {
        comboFields[range] = [...new Set(allLots.data?.map(l => l.lot) ?? [])];
      }
    } else if (field.type === 'prevProcessLot') {
      comboFields[range] = [
        ...new Set(
          (prevLots.data ?? [])
            .filter(w => w.processCode !== form.processCode)
            .map(w => w.productionLot)
            .filter((lot): lot is string => !!lot),
        ),
      ];
    }
  }

  const rangesOf = (...types: string[]) => cells.filter(c => types.includes(c.slot.field.type)).map(c => c.range);

  return {
    selectFields,
    multiSelectFields,
    comboFields,
    dateFields: rangesOf('date'),
    timeFields: rangesOf('time'),
    numericFields: rangesOf('number'),
    multilineFields: cells.filter(c => c.slot.field.key === 'remark').map(c => c.range),
    readOnlyFields: cells.filter(c => c.slot.field.readonly).map(c => c.range),
  };
}
