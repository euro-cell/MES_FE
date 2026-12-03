import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import ChartBox from './ChartBox';
import { frozenCounts, frozenCss } from './frozenPanes';
import NoticeBox from './NoticeBox';
import OleBox from './OleBox';
import ShapeBox from './ShapeBox';
import { useRowWindow } from './useRowWindow';
import type { Proto4Border, Proto4Cell, Proto4CellStyle, Proto4Run, Proto4Sheet } from './types';

const GRIDLINE = '1px solid #e3e3e3';
const CELL_PADDING_X = 3;

const BORDER_CSS: Record<string, string> = {
  thin: '1px solid',
  medium: '2px solid',
  thick: '3px solid',
  dashed: '1px dashed',
  dotted: '1px dotted',
  double: '3px double',
  hair: '1px dotted',
  mediumDashed: '2px dashed',
  dashDot: '1px dashed',
  mediumDashDot: '2px dashed',
  dashDotDot: '1px dashed',
  mediumDashDotDot: '2px dashed',
  slantDashDot: '2px dashed',
};

const ALIGN_CSS: Record<string, CSSProperties['textAlign']> = {
  left: 'left',
  right: 'right',
  center: 'center',
  centerContinuous: 'center',
  fill: 'left',
  justify: 'justify',
  distributed: 'justify',
};

function borderToCss(border: Proto4Border | null): string {
  if (!border) return GRIDLINE;
  return `${BORDER_CSS[border.style] ?? '1px solid'} ${border.color}`;
}

const EMPTY_CELL_CSS: CSSProperties = {
  fontSize: '11pt',
  borderTop: GRIDLINE,
  borderRight: GRIDLINE,
  borderBottom: GRIDLINE,
  borderLeft: GRIDLINE,
};

function effectiveAlign(style: Proto4CellStyle, cell: Proto4Cell): CSSProperties['textAlign'] {
  if (style.align) return ALIGN_CSS[style.align] ?? 'left';
  if (cell.k === 'n') return 'right';
  if (cell.k === 'c') return 'center';
  return 'left';
}

function cellCss(style: Proto4CellStyle, cell: Proto4Cell): CSSProperties {
  const decorations = [style.underline ? 'underline' : '', style.strike ? 'line-through' : '']
    .filter(Boolean)
    .join(' ');

  return {
    fontFamily: style.fontFamily,
    fontSize: `${style.fontSize}pt`,
    fontWeight: style.bold ? 700 : 400,
    fontStyle: style.italic ? 'italic' : 'normal',
    textDecoration: decorations || 'none',
    color: style.color,
    backgroundColor: style.fill ?? undefined,
    textAlign: effectiveAlign(style, cell),
    verticalAlign: style.vAlign === 'top' ? 'top' : style.vAlign === 'middle' ? 'middle' : 'bottom',
    whiteSpace: style.wrap ? 'pre-wrap' : 'nowrap',
    borderTop: borderToCss(style.borderTop),
    borderRight: borderToCss(style.borderRight),
    borderBottom: borderToCss(style.borderBottom),
    borderLeft: borderToCss(style.borderLeft),
  };
}

// 배경 위, 글자 아래에 겹쳐 그리는 표시. 메모는 Excel처럼 오른쪽 위의 빨간 삼각형,
// 데이터 막대는 왼쪽부터 그리며 그라데이션 막대는 오른쪽으로 옅어진다.
function decorationCss(cell: Proto4Cell | undefined): CSSProperties {
  const layers: { image: string; size: string; position: string }[] = [];
  if (cell?.note) {
    layers.push({
      image: 'linear-gradient(225deg, #d32f2f 50%, transparent 50%)',
      size: '7px 7px',
      position: 'right top',
    });
  }
  if (cell?.bar) {
    const { color, gradient, ratio } = cell.bar;
    const image = `linear-gradient(to right, ${color}, ${gradient ? `${color}26` : color})`;
    layers.push({ image, size: `${ratio * 100}% 80%`, position: 'left center' });
  }
  if (!layers.length) return {};
  return {
    backgroundImage: layers.map((l) => l.image).join(', '),
    backgroundSize: layers.map((l) => l.size).join(', '),
    backgroundPosition: layers.map((l) => l.position).join(', '),
    backgroundRepeat: 'no-repeat',
  };
}

// Excel은 첨자를 지정한 크기의 약 2/3로 그린다.
const SCRIPT_SCALE = 0.67;

function runCss(run: Proto4Run): CSSProperties {
  const decorations = [run.u ? 'underline' : '', run.st ? 'line-through' : ''].filter(Boolean).join(' ');
  return {
    fontWeight: run.b ? 700 : undefined,
    fontStyle: run.i ? 'italic' : undefined,
    textDecoration: decorations || undefined,
    color: run.color,
    fontSize: run.size ? `${run.va ? run.size * SCRIPT_SCALE : run.size}pt` : run.va ? `${SCRIPT_SCALE}em` : undefined,
    verticalAlign: run.va,
    // 첨자 때문에 행이 높아지지 않게 한다.
    lineHeight: run.va ? 0 : undefined,
  };
}

let measureContext: CanvasRenderingContext2D | null | undefined;

function textWidth(text: string, style: Proto4CellStyle): number {
  measureContext ??= document.createElement('canvas').getContext('2d');
  if (!measureContext) return 0;
  measureContext.font = `${style.italic ? 'italic' : 'normal'} ${style.bold ? 700 : 400} ${style.fontSize}pt ${style.fontFamily}`;
  return measureContext.measureText(text).width;
}

interface SheetGridProps {
  sheet: Proto4Sheet;
  styles: Proto4CellStyle[];
  images: string[];
}

const NO_CROP = { l: 0, t: 0, r: 0, b: 0 };
const REPASTE_STEPS = [
  'Excel에서 이 위치의 그림을 선택하고 잘라냅니다(Ctrl+X).',
  '[홈] 탭 > [붙여넣기] 아래 화살표 > [선택하여 붙여넣기]를 누릅니다.',
  '[그림(PNG)]을 선택하고 [확인]을 누릅니다.',
  '위치와 크기를 맞추고 저장한 뒤 다시 업로드합니다.',
];

/** 그리지 않는 행들의 높이를 대신 차지하는 행 */
function SpacerRow({ height, colSpan }: { height: number; colSpan: number }) {
  return (
    <tr style={{ height }}>
      <td colSpan={colSpan} style={{ padding: 0 }} />
    </tr>
  );
}

export default function SheetGrid({ sheet, styles, images }: SheetGridProps) {
  const { cellMap, mergeMap, covered, overflowWidth, spilledOver } = useMemo(() => {
    const colCount = sheet.colCount;
    const cellMap = new Map<number, Proto4Cell>();
    for (const cell of sheet.cells) cellMap.set(cell.r * colCount + cell.c, cell);

    const mergeMap = new Map<number, { rowSpan: number; colSpan: number }>();
    const covered = new Set<number>();
    for (const m of sheet.merges) {
      mergeMap.set(m.r * colCount + m.c, {
        rowSpan: m.rowSpan,
        colSpan: m.colSpan,
      });
      for (let r = m.r; r < m.r + m.rowSpan; r++) {
        for (let c = m.c; c < m.c + m.colSpan; c++) {
          if (r !== m.r || c !== m.c) covered.add(r * colCount + c);
        }
      }
    }

    // Excel은 줄바꿈 없는 왼쪽 정렬 텍스트가 길면 값이 없는 오른쪽 셀 위로 넘쳐 보인다.
    // 그 셀들의 배경과 테두리는 남아야 하므로 합치지 않고, 글자가 쓸 수 있는 너비만 구한다.
    const overflowWidth = new Map<number, number>();
    // 글자가 실제로 지나가는 셀. Excel처럼 이 셀 왼쪽의 기본 눈금선을 숨긴다.
    const spilledOver = new Set<number>();
    for (const cell of sheet.cells) {
      const key = cell.r * colCount + cell.c;
      const style = styles[cell.s];
      if (cell.k !== 's' || cell.v === '' || style.wrap || mergeMap.has(key)) continue;
      if (effectiveAlign(style, cell) !== 'left') continue;

      const needed = textWidth(cell.v, style) + CELL_PADDING_X * 2;
      let width = sheet.colWidths[cell.c];
      if (needed <= width) continue;
      let previous = style;
      for (let next = cell.c + 1; next < colCount; next++) {
        const nextKey = cell.r * colCount + next;
        const neighbor = cellMap.get(nextKey);
        if (neighbor?.v || covered.has(nextKey) || mergeMap.has(nextKey)) break;
        const neighborStyle = neighbor ? styles[neighbor.s] : null;
        if (width < needed && !previous.borderRight && !neighborStyle?.borderLeft) spilledOver.add(nextKey);
        width += sheet.colWidths[next];
        previous = neighborStyle ?? { ...previous, borderRight: null };
      }
      if (width > sheet.colWidths[cell.c]) overflowWidth.set(key, width - CELL_PADDING_X * 2);
    }

    return { cellMap, mergeMap, covered, overflowWidth, spilledOver };
  }, [sheet, styles]);

  const totalWidth = sheet.colWidths.reduce((sum, w) => sum + w, 0);

  const wrapRef = useRef<HTMLDivElement>(null);
  const rowWindow = useRowWindow(sheet, wrapRef);

  // 테두리 등으로 행이 지정 높이보다 조금씩 커지므로, 실제 렌더된 행 위치로 이미지 y를 보정한다.
  // 일부 행만 그리는 큰 시트는 행 높이를 지정값에 고정하므로 보정하지 않는다.
  const bodyRef = useRef<HTMLTableSectionElement>(null);
  const [rowTops, setRowTops] = useState<number[] | null>(null);
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const body = bodyRef.current;
    if (!wrap || !body || rowWindow.partial) return;
    const base = wrap.getBoundingClientRect().top;
    const tops = Array.from(body.rows, (row) => row.getBoundingClientRect().top - base);
    tops.push(body.getBoundingClientRect().bottom - base);
    setRowTops(tops);
  }, [sheet, styles, rowWindow.partial]);

  const toActualY = (y: number): number => {
    // 시트를 바꾼 직후의 첫 렌더에는 이전 시트의 측정값이 남아 있을 수 있다.
    if (rowWindow.partial || rowTops?.length !== sheet.rowHeights.length + 1) return y;
    let cum = 0;
    for (let r = 0; r < sheet.rowHeights.length; r++) {
      const next = cum + sheet.rowHeights[r];
      if (y < next) return rowTops[r] + (y - cum);
      cum = next;
    }
    return rowTops[sheet.rowHeights.length] + (y - cum);
  };

  const frozen = frozenCounts(sheet);
  const rowOffsets: number[] = [];
  for (let r = 0, y = 0; r < frozen.rows; y += sheet.rowHeights[r], r++) rowOffsets.push(rowTops?.[r] ?? y);
  const colOffsets: number[] = [];
  for (let c = 0, x = 0; c < frozen.cols; x += sheet.colWidths[c], c++) colOffsets.push(x);

  // 고정 행은 항상 그린다. 일부 행만 그리는 시트는 고정 행과 보이는 범위 사이를 빈 행으로 채운다.
  const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);
  const frozenHeight = sheet.rowHeights.slice(0, frozen.rows).reduce((total, height) => total + height, 0);
  const gap = Math.max(0, rowWindow.before - frozenHeight);

  // 겹침 테두리(collapse)는 고정 칸을 따라 움직이지 않아 아래 내용이 비친다. 틀 고정 시트는 테두리를 분리해,
  // 이웃과 맞닿는 선을 위 칸의 아래와 왼쪽 칸의 오른쪽에만 그린다.
  const separate = frozen.rows > 0 || frozen.cols > 0;
  const styleAt = (r: number, c: number) => {
    // 마지막 열 너머의 키는 다음 행 첫 칸과 겹치므로 걸러야 한다.
    if (c >= sheet.colCount) return undefined;
    const cell = cellMap.get(r * sheet.colCount + c);
    return cell ? styles[cell.s] : undefined;
  };
  const separateBorders = (r: number, c: number, rowSpan: number, colSpan: number): CSSProperties => {
    const own = styleAt(r, c);
    const below = styleAt(r + rowSpan, c);
    const right = styleAt(r, c + colSpan);
    const spills = c + colSpan < sheet.colCount && spilledOver.has(r * sheet.colCount + c + colSpan);
    return {
      borderTop: r === 0 ? borderToCss(own?.borderTop ?? null) : 'none',
      borderLeft: c === 0 ? borderToCss(own?.borderLeft ?? null) : 'none',
      borderBottom: borderToCss(own?.borderBottom ?? below?.borderTop ?? null),
      borderRight: spills ? 'none' : borderToCss(own?.borderRight ?? right?.borderLeft ?? null),
    };
  };

  const renderRow = (r: number) => {
    const h = sheet.rowHeights[r];
    return (
      <tr key={r} style={{ height: h, display: h === 0 ? 'none' : undefined }}>
        {sheet.colWidths.map((_, c) => {
          const key = r * sheet.colCount + c;
          if (covered.has(key)) return null;

          const cell = cellMap.get(key);
          const merge = mergeMap.get(key);
          const base: CSSProperties = cell ? cellCss(styles[cell.s], cell) : EMPTY_CELL_CSS;
          const css: CSSProperties = spilledOver.has(key) ? { ...base, borderLeft: 'hidden' } : base;
          const spill = overflowWidth.get(key);
          const content = cell?.runs
            ? cell.runs.map((run, i) => (
                <span key={i} style={runCss(run)}>
                  {run.t}
                </span>
              ))
            : cell?.v;
          // 큰 시트는 내용 때문에 행이 높아지지 않게 잘라, 위치 계산이 지정 높이와 어긋나지 않게 한다.
          let maxHeight: number | undefined;
          if (rowWindow.partial) {
            const spanned = sheet.rowHeights.slice(r, r + (merge?.rowSpan ?? 1));
            maxHeight = Math.max(0, spanned.reduce((sum, height) => sum + height, 0) - 1);
          }
          const clipped = !!content && (spill !== undefined || maxHeight !== undefined);

          return (
            <td
              key={c}
              rowSpan={merge?.rowSpan}
              colSpan={merge?.colSpan}
              title={cell?.note}
              style={{
                padding: `0 ${CELL_PADDING_X}px`,
                overflow: spill ? 'visible' : 'hidden',
                textOverflow: 'clip',
                ...css,
                ...(separate && separateBorders(r, c, merge?.rowSpan ?? 1, merge?.colSpan ?? 1)),
                ...frozenCss(rowOffsets[r], colOffsets[c], css.backgroundColor),
                ...decorationCss(cell),
              }}
            >
              {clipped ? <div style={{ width: spill, maxHeight, overflow: 'hidden' }}>{content}</div> : content}
            </td>
          );
        })}
      </tr>
    );
  };

  return (
    <div ref={wrapRef} style={{ position: 'relative', width: totalWidth }}>
      <table
        style={{
          borderCollapse: separate ? 'separate' : 'collapse',
          borderSpacing: 0,
          tableLayout: 'fixed',
          width: totalWidth,
        }}
      >
        <colgroup>
          {sheet.colWidths.map((w, c) => (
            <col key={c} style={{ width: w }} />
          ))}
        </colgroup>
        <tbody ref={bodyRef}>
          {range(0, frozen.rows).map(renderRow)}
          {gap > 0 && <SpacerRow height={gap} colSpan={sheet.colCount} />}
          {range(Math.max(rowWindow.start, frozen.rows), rowWindow.end).map(renderRow)}
          {rowWindow.after > 0 && <SpacerRow height={rowWindow.after} colSpan={sheet.colCount} />}
        </tbody>
      </table>
      {sheet.images.map((im, i) => {
        const top = toActualY(im.y);
        const height = toActualY(im.y + im.h) - top;
        if (im.unsupported) {
          return (
            <div
              key={`${sheet.name}-image-${i}`}
              style={{ position: 'absolute', left: im.x, top, width: im.w, height }}
            >
              <NoticeBox
                name={`${im.unsupported} 그림`}
                label='표시할 수 없는 그림'
                message={`${im.unsupported} 형식의 그림이라 여기에 표시할 수 없습니다. 원본에는 내용이 있으니 Excel에서 확인하거나 아래처럼 바꿔 주세요.`}
                steps={REPASTE_STEPS}
              />
            </div>
          );
        }
        const { l, t, r, b } = im.crop ?? NO_CROP;
        // 남길 영역이 상자를 채우도록 그림을 키운 뒤, 잘라낸 만큼 밖으로 밀어낸다.
        const width = im.w / (1 - l - r);
        const fullHeight = height / (1 - t - b);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: im.x,
              top,
              width: im.w,
              height,
              overflow: 'hidden',
              pointerEvents: 'none',
            }}
          >
            <img
              src={images[im.img]}
              alt=''
              draggable={false}
              style={{
                position: 'absolute',
                left: -l * width,
                top: -t * fullHeight,
                width,
                height: fullHeight,
                maxWidth: 'none',
              }}
            />
          </div>
        );
      })}
      {sheet.charts.map((chart, i) => (
        <div
          key={`${sheet.name}-chart-${i}`}
          style={{
            position: 'absolute',
            left: chart.x,
            top: toActualY(chart.y),
            width: chart.w,
            height: toActualY(chart.y + chart.h) - toActualY(chart.y),
          }}
        >
          <ChartBox chart={chart} />
        </div>
      ))}
      {sheet.oles.map((ole, i) => {
        const top = toActualY(ole.y);
        const height = toActualY(ole.y + ole.h) - top;
        return (
          <div key={`${sheet.name}-ole-${i}`} style={{ position: 'absolute', left: ole.x, top, width: ole.w, height }}>
            <OleBox ole={ole} image={images[ole.preview]} />
          </div>
        );
      })}
      {sheet.shapes.map((shape, i) => {
        const top = toActualY(shape.y);
        const height = toActualY(shape.y + shape.h) - top;
        return (
          <div
            key={i}
            style={{ position: 'absolute', left: shape.x, top, width: shape.w, height, pointerEvents: 'none' }}
          >
            <ShapeBox shape={shape} height={height} />
          </div>
        );
      })}
    </div>
  );
}
