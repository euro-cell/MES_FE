import type ExcelJS from 'exceljs';
import { parseAddress } from '../../worklog-settings/cellUtils';
import type { Mapping } from '../../worklog-settings/worklogSettingsTypes';

/**
 * 기존 ExcelRenderer에 맞게 양식을 다듬는다.
 * 표시 범위는 테두리가 있거나 매칭된 칸까지이며, 범위 밖의 안내 문구는 숨긴다.
 * ExcelRenderer는 값이 있는 행과 열의 개수만큼만 그리므로 범위 안의 빈 칸은 빈 문자열로 채운다.
 */
export function prepareWorkbook(workbook: ExcelJS.Workbook, mappings: Mapping[]) {
  for (const sheet of workbook.worksheets) {
    let lastRow = 0;
    let lastCol = 0;
    const include = (row: number, col: number) => {
      lastRow = Math.max(lastRow, row);
      lastCol = Math.max(lastCol, col);
    };

    sheet.eachRow({ includeEmpty: true }, (row, rowNumber) => {
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        if (Object.values(cell.border ?? {}).some(side => (side as { style?: string })?.style)) include(rowNumber, colNumber);
      });
    });
    for (const mapping of mappings.filter(m => m.sheet === sheet.name)) {
      const { row, col } = parseAddress(mapping.cell);
      include(row, col);
    }
    if (lastRow === 0) continue;

    sheet.eachRow({ includeEmpty: true }, (row, rowNumber) => {
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        const outside = rowNumber > lastRow || colNumber > lastCol;
        if (outside && !cell.isMerged && cell.value !== null) cell.value = null;
      });
    });
    for (let r = 1; r <= lastRow; r++) {
      for (let c = 1; c <= lastCol; c++) {
        const cell = sheet.getCell(r, c);
        // 병합 영역의 하위 칸에 값을 넣으면 첫 칸의 값이 바뀐다.
        if (!cell.isMerged && (cell.value === null || cell.value === undefined)) cell.value = '';
      }
    }
  }
}

/** 칸의 원래 문구 (수식과 날짜 등은 제외) */
export function getPrintedValue(workbook: ExcelJS.Workbook, sheetName: string, address: string): string | number | undefined {
  const value = workbook.getWorksheet(sheetName)?.getCell(address).value;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return value || undefined;
  if (value && typeof value === 'object' && 'richText' in value) return value.richText.map(part => part.text).join('');
  return undefined;
}
