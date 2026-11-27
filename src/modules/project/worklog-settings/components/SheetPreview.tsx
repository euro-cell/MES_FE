import { useMemo } from 'react';
import styles from '../../../../styles/project/worklog-settings/WorklogSettings.module.css';
import { columnName, getMergeInfo, mappingLabel } from '../cellUtils';
import type { Mapping, PreviewSheet, WorklogField } from '../worklogSettingsTypes';

/** ExcelJS 기본값. 열 너비는 문자 수, 행 높이는 pt 단위 */
const DEFAULT_COL_WIDTH = 8.43;
const DEFAULT_ROW_HEIGHT = 15;

interface SheetPreviewProps {
  sheet: PreviewSheet;
  mappings: Mapping[];
  fields: WorklogField[];
  selected: string | null;
  onSelect: (address: string) => void;
}

export default function SheetPreview({ sheet, mappings, fields, selected, onSelect }: SheetPreviewProps) {
  const { spans, covered } = useMemo(() => getMergeInfo(sheet.merges), [sheet]);
  const cells = useMemo(() => new Map(sheet.cells.map(c => [c.address, c])), [sheet]);
  const columns = Array.from({ length: sheet.cols }, (_, i) => i + 1);
  const widths = columns.map(col => Math.round((sheet.colWidths[col - 1] ?? DEFAULT_COL_WIDTH) * 7 + 5));

  const mapped = new Map<string, Mapping[]>();
  for (const mapping of mappings) {
    if (mapping.sheet !== sheet.name) continue;
    mapped.set(mapping.cell, [...(mapped.get(mapping.cell) ?? []), mapping]);
  }

  return (
    <div className={styles.sheetScroll}>
      <table className={styles.sheet} style={{ width: 36 + widths.reduce((sum, w) => sum + w, 0) }}>
        <colgroup>
          <col style={{ width: 36 }} />
          {widths.map((width, i) => (
            <col key={i} style={{ width }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th />
            {columns.map(col => (
              <th key={col}>{columnName(col)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: sheet.rows }, (_, i) => i + 1).map(row => (
            <tr key={row} style={{ height: Math.round(((sheet.rowHeights[row - 1] ?? DEFAULT_ROW_HEIGHT) * 4) / 3) }}>
              <th>{row}</th>
              {columns.map(col => {
                const address = `${columnName(col)}${row}`;
                if (covered.has(address)) return null;

                const cell = cells.get(address);
                const matches = mapped.get(address);
                const className = [
                  cell?.isFormula ? styles.formulaCell : styles.selectableCell,
                  matches ? styles.mappedCell : '',
                  matches && (matches.length > 1 || cell?.isFormula) ? styles.problemCell : '',
                  selected === address ? styles.selectedCell : '',
                ].join(' ');
                const title = matches
                  ? `${address}: ${matches.map(m => mappingLabel(m, fields)).join(', ')}`
                  : cell?.isFormula
                    ? `${address}: 수식 셀은 선택할 수 없습니다.`
                    : address;

                return (
                  <td key={address} {...spans.get(address)} className={className} title={title}>
                    <button type='button' disabled={cell?.isFormula} aria-label={title} onClick={() => onSelect(address)}>
                      {String(cell?.value ?? '')}
                      {matches && <span className={styles.cellTag}>{matches.map(m => mappingLabel(m, fields)).join(', ')}</span>}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
