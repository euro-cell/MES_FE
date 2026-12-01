import { useMemo, useState, type CSSProperties } from 'react';
import styles from '../../../../styles/project/worklog-settings/WorklogSettings.module.css';
import { columnName, getMergeInfo, mappingLabel } from '../cellUtils';
import type { Mapping, PreviewCell, PreviewSheet, WorklogField } from '../worklogSettingsTypes';
import { isFieldDrag, readDraggedField, type DraggedField } from '../fieldDrag';

/** ExcelJS 기본값. 열 너비는 문자 수, 행 높이는 pt 단위 */
const DEFAULT_COL_WIDTH = 8.43;
const DEFAULT_ROW_HEIGHT = 15;

const JUSTIFY = { top: 'flex-start', middle: 'center', bottom: 'flex-end' } as const;

/** Excel 서식을 칸(td)과 내용(button) 스타일로 변환 */
function toCellStyles(cell: PreviewCell | undefined, highlighted: boolean, nextIsEmpty: boolean) {
  const style = cell?.style ?? {};
  const td: CSSProperties = {
    // 매칭, 수식 표시 색이 가려지지 않게 한다.
    backgroundColor: highlighted ? undefined : style.bg,
    borderTop: style.border?.top,
    borderRight: style.border?.right,
    borderBottom: style.border?.bottom,
    borderLeft: style.border?.left,
  };
  // 정렬 지정이 없으면 Excel처럼 숫자는 오른쪽, 세로는 아래
  const align = style.align ?? (typeof cell?.value === 'number' ? 'right' : 'left');
  // 줄 바꿈이 없는 왼쪽 정렬 글자는 Excel처럼 오른쪽 빈 칸으로 넘쳐 보인다.
  const spills = !style.wrap && align === 'left' && nextIsEmpty && !!cell?.value;
  const content: CSSProperties = {
    color: style.color,
    fontWeight: style.bold ? 700 : undefined,
    fontStyle: style.italic ? 'italic' : undefined,
    textDecoration: style.underline ? 'underline' : undefined,
    fontSize: `${style.fontSize ?? 11}pt`,
    textAlign: align,
    justifyContent: JUSTIFY[style.valign ?? 'bottom'],
    whiteSpace: style.wrap ? 'pre-wrap' : 'pre',
    overflow: spills ? 'visible' : 'hidden',
    // 옆 칸의 채우기 색에 가려지지 않게 한다.
    zIndex: spills ? 1 : undefined,
  };
  // 넘친 글자 위를 클릭하면 아래 칸이 선택되게 한다.
  const text: CSSProperties | undefined = spills ? { pointerEvents: 'none' } : undefined;
  return { td, content, text };
}

interface SheetPreviewProps {
  sheet: PreviewSheet;
  mappings: Mapping[];
  fields: WorklogField[];
  selected: string | null;
  onSelect: (address: string) => void;
  /** 없으면 필드를 끌어다 놓을 수 없다 */
  onDropField?: (address: string, field: DraggedField) => void;
}

export default function SheetPreview({ sheet, mappings, fields, selected, onSelect, onDropField }: SheetPreviewProps) {
  /** 끌고 있는 필드가 올라가 있는 칸 */
  const [dropTarget, setDropTarget] = useState<string | null>(null);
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
                  dropTarget === address ? styles.dropCell : '',
                ].join(' ');
                const title = matches
                  ? `${address}: ${matches.map(m => mappingLabel(m, fields)).join(', ')}`
                  : cell?.isFormula
                    ? `${address}: 수식 셀은 선택할 수 없습니다.`
                    : address;

                const nextCol = col + (spans.get(address)?.colSpan ?? 1);
                const nextIsEmpty = !cells.get(`${columnName(nextCol)}${row}`)?.value;
                const cellStyles = toCellStyles(cell, !!matches || !!cell?.isFormula, nextIsEmpty);

                return (
                  <td
                    key={address}
                    {...spans.get(address)}
                    className={className}
                    style={cellStyles.td}
                    title={title}
                    onDragOver={e => {
                      if (!onDropField || cell?.isFormula || !isFieldDrag(e.dataTransfer)) return;
                      e.preventDefault();
                      setDropTarget(address);
                    }}
                    onDragLeave={e => {
                      // 칸 안의 요소 사이를 옮겨 다닐 때는 유지한다.
                      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                        setDropTarget(prev => (prev === address ? null : prev));
                      }
                    }}
                    onDrop={e => {
                      e.preventDefault();
                      setDropTarget(null);
                      const field = readDraggedField(e.dataTransfer);
                      if (field && !cell?.isFormula) onDropField?.(address, field);
                    }}
                  >
                    <button
                      type='button'
                      style={cellStyles.content}
                      disabled={cell?.isFormula}
                      aria-label={title}
                      onClick={() => onSelect(address)}
                    >
                      <span style={cellStyles.text}>{String(cell?.value ?? '')}</span>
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
