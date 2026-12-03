import type { CSSProperties } from 'react';
import type { Proto4Sheet } from './types';

/** 고정 영역이 이보다 크면 스크롤할 공간이 남지 않아 고정하지 않는다. */
const MAX_FROZEN_HEIGHT = 400;
const MAX_FROZEN_WIDTH = 800;

const sum = (sizes: number[]) => sizes.reduce((total, size) => total + size, 0);

/**
 * 실제로 고정할 행과 열 수. 고정 칸은 그림, 차트 위에 그려지므로
 * 그 영역에 개체가 있으면 개체가 가려지지 않게 해당 방향을 고정하지 않는다.
 */
export function frozenCounts(sheet: Proto4Sheet): { rows: number; cols: number } {
  const overlays = [...sheet.images, ...sheet.charts, ...sheet.oles, ...sheet.shapes];
  const height = sum(sheet.rowHeights.slice(0, sheet.frozenRows));
  const width = sum(sheet.colWidths.slice(0, sheet.frozenCols));
  return {
    rows: height <= MAX_FROZEN_HEIGHT && !overlays.some((o) => o.y < height) ? sheet.frozenRows : 0,
    cols: width <= MAX_FROZEN_WIDTH && !overlays.some((o) => o.x < width) ? sheet.frozenCols : 0,
  };
}

/** 고정된 칸의 위치 지정. top, left는 고정하지 않는 방향이면 undefined */
export function frozenCss(top: number | undefined, left: number | undefined, fill: unknown): CSSProperties {
  if (top === undefined && left === undefined) return {};
  return {
    position: 'sticky',
    top,
    left,
    // 모서리 칸이 가장 위, 그다음 고정 행, 고정 열 순서다.
    zIndex: top !== undefined && left !== undefined ? 3 : top !== undefined ? 2 : 1,
    // 아래로 지나가는 내용이 비치지 않아야 한다.
    backgroundColor: typeof fill === 'string' ? fill : '#fff',
  };
}
