import { useLayoutEffect, useMemo, useState } from 'react';
import type { RefObject } from 'react';
import type { Proto4Sheet } from './types';

// 화면에 보이는 행만 그리면 브라우저 찾기(Ctrl+F)가 화면 밖을 찾지 못하므로, 정말 느린 시트에만 적용한다.
/** 행이 이보다 많으면서 */
const LARGE_SHEET_ROWS = 1_000;
/** 셀 수도 이보다 많은 시트 */
const LARGE_SHEET_CELLS = 20_000;
/** 행 수와 관계없이 큰 시트로 보는 셀 수 */
const HUGE_SHEET_CELLS = 60_000;
/** 화면 위아래로 더 그려 두는 높이(px) */
const OVERSCAN_PX = 600;
/** 스크롤할 때마다 다시 그리지 않도록 범위를 이 행 수 단위로 맞춘다. */
const STEP = 20;

export interface RowWindow {
  /** 큰 시트라 일부 행만 그리는지 */
  partial: boolean;
  /** 그릴 행 [start, end) */
  start: number;
  end: number;
  /** 그리지 않는 위, 아래 행들의 높이 합(px) */
  before: number;
  after: number;
}

/**
 * 시트를 감싼 요소의 부모(스크롤 영역)를 보고 그릴 행 범위를 정한다.
 * 병합 셀이 잘리지 않도록 범위를 병합 영역 전체까지 넓힌다.
 */
export function useRowWindow(sheet: Proto4Sheet, wrapRef: RefObject<HTMLDivElement | null>): RowWindow {
  const cells = sheet.rowCount * sheet.colCount;
  const partial = cells > HUGE_SHEET_CELLS || (sheet.rowCount > LARGE_SHEET_ROWS && cells > LARGE_SHEET_CELLS);
  const [view, setView] = useState({ first: 0, last: 100 });

  /** offsets[r]는 r행 위쪽까지의 높이 합 */
  const offsets = useMemo(() => {
    const out = [0];
    for (const height of sheet.rowHeights) out.push(out[out.length - 1] + height);
    return out;
  }, [sheet]);

  useLayoutEffect(() => {
    const scroller = wrapRef.current?.parentElement;
    if (!partial || !scroller) return;

    // y(px)를 포함하는 행 번호를 이분 탐색한다.
    const rowAt = (y: number) => {
      let low = 0;
      let high = sheet.rowHeights.length;
      while (low < high) {
        const mid = (low + high) >> 1;
        if (offsets[mid + 1] <= y) low = mid + 1;
        else high = mid;
      }
      return low;
    };
    const update = () => {
      const first = Math.floor(rowAt(scroller.scrollTop - OVERSCAN_PX) / STEP) * STEP;
      const last = Math.ceil((rowAt(scroller.scrollTop + scroller.clientHeight + OVERSCAN_PX) + 1) / STEP) * STEP;
      setView((prev) => (prev.first === first && prev.last === last ? prev : { first, last }));
    };

    update();
    scroller.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      scroller.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [partial, sheet, offsets, wrapRef]);

  return useMemo(() => {
    const rows = sheet.rowHeights.length;
    if (!partial) return { partial, start: 0, end: rows, before: 0, after: 0 };

    let start = Math.min(view.first, rows);
    let end = Math.min(view.last, rows);
    // 넓힌 범위에 다른 병합이 걸칠 수 있어 더 바뀌지 않을 때까지 반복한다.
    for (let changed = true; changed;) {
      changed = false;
      for (const m of sheet.merges) {
        const mergeEnd = m.r + m.rowSpan;
        if (m.r >= end || mergeEnd <= start || (m.r >= start && mergeEnd <= end)) continue;
        start = Math.min(start, m.r);
        end = Math.max(end, Math.min(mergeEnd, rows));
        changed = true;
      }
    }
    return { partial, start, end, before: offsets[start], after: offsets[rows] - offsets[end] };
  }, [partial, sheet, offsets, view]);
}
