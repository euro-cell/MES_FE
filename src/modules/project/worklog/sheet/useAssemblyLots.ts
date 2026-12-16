/** 조립 작업일지 자재 투입: 행에 맞는 LOT 목록, LOT에 따른 제조사와 Spec. */
import type { Dispatch, SetStateAction } from 'react';
import { useQueries } from '@tanstack/react-query';
import { getMaterialLots } from '../../../../api/material';
import { slotId, type SheetCell, type SlotValues } from './formModel';
import { applyLotInfo } from './lotInfo';

/** 양식의 자재 행 순서(CAN, Cap, Insulator, 전해액). 구분은 양식에 인쇄된 글자라 매칭 값이 없다. */
const ROWS = [
  { category: '원통형', keyword: 'can' },
  { category: '원통형', keyword: 'cap' },
  { category: '원통형', keyword: '절연' },
  { category: '전해액', keyword: '' },
];
const CATEGORIES = [...new Set(ROWS.map(r => r.category))];

export function useAssemblyLots(
  { processCode }: { processCode: string },
  cells: SheetCell[],
  values: SlotValues,
  setValues: Dispatch<SetStateAction<SlotValues>>,
) {
  const enabled = processCode === 'assembly';
  const queries = useQueries({
    queries: CATEGORIES.map(category => ({
      queryKey: ['worklogSheet', 'materialLots', category],
      queryFn: () => getMaterialLots({ category }),
      enabled,
    })),
  });

  const lotsOf = (index: number) => {
    const row = ROWS[index];
    if (!row) return [];
    const lots = queries[CATEGORIES.indexOf(row.category)].data ?? [];
    return lots.filter(l => l.name.toLowerCase().includes(row.keyword));
  };

  const applyOptions = <T extends { comboFields: Record<string, string[]> }>(options: T): T => {
    if (!enabled) return options;
    const comboFields = { ...options.comboFields };
    for (const { range, slot } of cells) {
      if (slot.field.key === 'materialLot' && ROWS[slot.index]) {
        comboFields[range] = [...new Set(lotsOf(slot.index).map(l => l.lot))];
      }
    }
    return { ...options, comboFields };
  };

  const handleChange = (id: string, value: unknown) => {
    if (!enabled) return;
    const index = ROWS.findIndex((_, i) => id === slotId('materialLot', i));
    if (index < 0) return;
    setValues(prev => applyLotInfo(prev, index, lotsOf(index), String(values[id] ?? '').trim(), String(value ?? '').trim()));
  };

  return { applyOptions, handleChange };
}
