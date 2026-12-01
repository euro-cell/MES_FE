/**
 * 코팅 작업일지의 선택 목록과 자동 입력 (기존 파우치 코팅 화면과 같은 동작)
 * - 호일 구분에 맞는 LOT 목록, LOT 선택 시 제조사와 Spec.
 * - 슬러리 작업일지의 생산 LOT 목록, LOT 선택 시 설계 고형분과 안정화 후 점도
 */
import type { Dispatch, SetStateAction } from 'react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { getMaterialLots } from '../../../../api/material';
import { getSheetWorklog, getSheetWorklogs } from '../../../../api/project/worklogSheet';
import { slotId, type SheetCell, type SlotValues } from './formModel';

const FOIL_TYPES = ['Al Foil', 'Cu Foil'];
const FOIL_TYPE = slotId('materialType', 0);
const FOIL_LOT = slotId('materialLot', 0);
const SLURRY_LOT = slotId('materialLot2', 0);

const splitLots = (value: unknown) =>
  String(value ?? '')
    .split(',')
    .map(v => v.trim())
    .filter(Boolean);

type Options = Record<string, string[]>;

interface RendererOptions {
  selectFields: Options;
  multiSelectFields: Options;
  comboFields: Options;
}

export function useCoatingAutoFill(
  { processCode, projectId }: { processCode: string; projectId: number },
  cells: SheetCell[],
  values: SlotValues,
  setValues: Dispatch<SetStateAction<SlotValues>>,
) {
  const enabled = processCode === 'coating';
  // 양식에 인쇄된 'Al foil'처럼 대소문자가 달라도 같은 구분으로 본다.
  const currentType = String(values[FOIL_TYPE] ?? '');
  const foilType = FOIL_TYPES.find(t => t.toLowerCase() === currentType.trim().toLowerCase());

  const foilLots = useQuery({
    queryKey: ['worklogSheet', 'foilLots', foilType],
    queryFn: () => getMaterialLots({ type: foilType }),
    enabled: enabled && !!foilType,
  });
  const slurryWorklogs = useQuery({
    queryKey: ['worklogSheet', 'slurryLots', projectId],
    queryFn: () => getSheetWorklogs(projectId, 'slurry'),
    enabled,
    staleTime: 0,
  });

  const applyOptions = <T extends RendererOptions>(options: T): T => {
    if (!enabled) return options;
    const selectFields = { ...options.selectFields };
    const multiSelectFields = { ...options.multiSelectFields };
    const comboFields = { ...options.comboFields };

    for (const { range, slot } of cells) {
      if (slot.id === FOIL_TYPE) {
        selectFields[range] = FOIL_TYPES.map(t => (t === foilType ? currentType : t));
      } else if (slot.id === FOIL_LOT || slot.id === SLURRY_LOT) {
        const lots =
          slot.id === FOIL_LOT
            ? (foilLots.data?.map(l => l.lot) ?? [])
            : (slurryWorklogs.data?.map(w => w.productionLot).filter((lot): lot is string => !!lot) ?? []);
        delete comboFields[range];
        // LOT가 없으면 직접 입력한다.
        if (lots.length > 0) multiSelectFields[range] = [...new Set([...splitLots(values[slot.id]), ...lots])];
      }
    }
    return { ...options, selectFields, multiSelectFields, comboFields };
  };

  /** 첫 번째로 선택한 슬러리 LOT의 값을 채운다. */
  const fillFromSlurry = async (lot: string) => {
    const matched = slurryWorklogs.data?.filter(w => w.productionLot === lot) ?? [];
    if (matched.length === 0) return;
    try {
      const { values: slurry } = await getSheetWorklog(Math.max(...matched.map(w => w.id)));
      setValues(prev =>
        // 응답이 오기 전에 다른 LOT를 선택했으면 반영하지 않는다.
        splitLots(prev[SLURRY_LOT])[0] !== lot
          ? prev
          : {
              ...prev,
              [slotId('solidContent', 0)]: slurry.solidContentDesign ?? '',
              [slotId('viscosity', 0)]: String(slurry.viscosityStable ?? ''),
            },
      );
    } catch {
      toast.error('슬러리 작업일지를 불러오지 못했습니다.');
    }
  };

  /** 칸 값이 바뀔 때 함께 바뀌는 값을 반영한다. */
  const handleChange = (id: string, value: unknown) => {
    if (!enabled) return;
    if (id === FOIL_TYPE && value !== values[FOIL_TYPE]) {
      setValues(prev => ({ ...prev, [FOIL_LOT]: '', [slotId('manufacturer', 0)]: '', [slotId('spec', 0)]: '' }));
    } else if (id === FOIL_LOT) {
      const lot = foilLots.data?.find(l => l.lot === splitLots(value)[0]);
      if (!lot) return;
      setValues(prev => ({
        ...prev,
        [slotId('manufacturer', 0)]: lot.manufacturer ?? '',
        [slotId('spec', 0)]: lot.spec ?? '',
      }));
    } else if (id === SLURRY_LOT) {
      const first = splitLots(value)[0];
      if (first && first !== splitLots(values[SLURRY_LOT])[0]) void fillFromSlurry(first);
    }
  };

  return { applyOptions, handleChange };
}
