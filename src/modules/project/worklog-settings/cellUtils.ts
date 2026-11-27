import type { Mapping, PreviewSheet, WorklogField, WorklogFieldGroup } from './worklogSettingsTypes';

export interface CellPosition {
  row: number;
  col: number;
}

export function parseAddress(address: string): CellPosition {
  const [, letters, digits] = /^([A-Z]+)(\d+)$/.exec(address.toUpperCase())!;
  const col = [...letters].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0);
  return { row: Number(digits), col };
}

export function columnName(col: number): string {
  let name = '';
  for (let n = col; n > 0; n = Math.floor((n - 1) / 26)) {
    name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  }
  return name;
}

/** 병합 영역: 첫 칸의 span과 가려지는 칸 목록 */
export function getMergeInfo(merges: string[]) {
  const spans = new Map<string, { rowSpan: number; colSpan: number }>();
  const covered = new Set<string>();

  for (const range of merges) {
    const [first, last] = range.split(':');
    const start = parseAddress(first);
    const end = parseAddress(last);
    spans.set(first, { rowSpan: end.row - start.row + 1, colSpan: end.col - start.col + 1 });

    for (let row = start.row; row <= end.row; row++) {
      for (let col = start.col; col <= end.col; col++) {
        const address = `${columnName(col)}${row}`;
        if (address !== first) covered.add(address);
      }
    }
  }
  return { spans, covered };
}

/** 미리보기에서 선택하거나 저장할 수 없는 매칭이면 사유를 반환 */
export function getMappingProblem(
  mapping: Mapping,
  sheets: PreviewSheet[],
  fields: WorklogField[],
  groups: WorklogFieldGroup[],
): string | null {
  const field = fields.find(f => f.key === mapping.fieldKey);
  if (!field) return '없는 필드';
  if (field.groupKey) {
    const group = groups.find(g => g.key === field.groupKey);
    if (mapping.repeatIndex === null || !group || mapping.repeatIndex >= group.maxCount) return '반복 순번 오류';
  }

  const sheet = sheets.find(s => s.name === mapping.sheet);
  if (!sheet) return '없는 시트';
  const { row, col } = parseAddress(mapping.cell);
  if (row > sheet.rows || col > sheet.cols) return '사용 범위 밖';
  if (getMergeInfo(sheet.merges).covered.has(mapping.cell)) return '병합 영역의 첫 칸이 아님';
  if (sheet.cells.some(c => c.address === mapping.cell && c.isFormula)) return '수식 셀';
  return null;
}

export const mappingLabel = (mapping: Mapping, fields: WorklogField[]) => {
  const label = fields.find(f => f.key === mapping.fieldKey)?.label ?? mapping.fieldKey;
  return mapping.repeatIndex === null ? label : `${label} [${mapping.repeatIndex + 1}]`;
};
