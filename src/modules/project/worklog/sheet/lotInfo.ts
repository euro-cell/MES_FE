/** 자재 LOT를 바꿀 때 제조사와 Spec.을 맞춘다. */
import type { MaterialLot } from '../../../../api/material';
import { slotId, type SlotValues } from './formModel';

const LOT_INFO_KEYS = ['manufacturer', 'spec'] as const;

/**
 * 재고에 있는 LOT면 그 LOT의 값을 넣는다.
 * 없는 LOT면 앞 LOT에서 자동으로 채운 값만 지우고, 손으로 입력한 값은 둔다.
 */
export function applyLotInfo(values: SlotValues, index: number, lots: MaterialLot[], prevLot: string, nextLot: string): SlotValues {
  const matched = lots.find(l => l.lot === nextLot);
  const previous = lots.find(l => l.lot === prevLot);
  const next = { ...values };
  for (const key of LOT_INFO_KEYS) {
    const id = slotId(key, index);
    if (matched) next[id] = matched[key] ?? '';
    else if (previous?.[key] && next[id] === previous[key]) next[id] = '';
  }
  return next;
}
