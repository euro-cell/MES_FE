import type { CSSProperties } from 'react';
import type { Proto4Shape } from './types';

// 선 두께의 배수로 표현한 점선 모양
const DASH_PATTERN: Record<string, number[]> = {
  dot: [1, 3],
  sysDot: [1, 1],
  dash: [4, 3],
  sysDash: [3, 1],
  lgDash: [8, 3],
  dashDot: [4, 3, 1, 3],
  sysDashDot: [3, 1, 1, 1],
  lgDashDot: [8, 3, 1, 3],
};

const JUSTIFY: Record<Proto4Shape['vAlign'], CSSProperties['justifyContent']> = {
  top: 'flex-start',
  middle: 'center',
  bottom: 'flex-end',
};

function arrowPoints(x: number, y: number, fromX: number, fromY: number, size: number): string {
  const angle = Math.atan2(y - fromY, x - fromX);
  const corner = (offset: number) => `${x - size * Math.cos(angle + offset)},${y - size * Math.sin(angle + offset)}`;
  return `${x},${y} ${corner(0.45)} ${corner(-0.45)}`;
}

function LineShape({ shape, height }: { shape: Proto4Shape; height: number }) {
  const { line, w } = shape;
  if (!line) return null;
  const [x1, x2] = shape.flipH ? [w, 0] : [0, w];
  const [y1, y2] = shape.flipV ? [height, 0] : [0, height];
  const arrowSize = 6 + line.width * 2;

  return (
    <svg width={Math.max(w, 1)} height={Math.max(height, 1)} style={{ display: 'block', overflow: 'visible' }}>
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={line.color}
        strokeWidth={line.width}
        strokeDasharray={DASH_PATTERN[line.dash]?.map((n) => n * line.width).join(' ')}
      />
      {shape.headArrow && <polygon points={arrowPoints(x1, y1, x2, y2, arrowSize)} fill={line.color} />}
      {shape.tailArrow && <polygon points={arrowPoints(x2, y2, x1, y1, arrowSize)} fill={line.color} />}
    </svg>
  );
}

export default function ShapeBox({ shape, height }: { shape: Proto4Shape; height: number }) {
  if (shape.kind === 'line') return <LineShape shape={shape} height={height} />;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: JUSTIFY[shape.vAlign],
        background: shape.fill ?? undefined,
        border: shape.line ? `${shape.line.width}px solid ${shape.line.color}` : undefined,
        borderRadius: shape.ellipse ? '50%' : undefined,
        lineHeight: 1.2,
      }}
    >
      {shape.paragraphs.map((p, i) => (
        <div key={i} style={{ textAlign: p.align, whiteSpace: shape.wrap ? 'pre-wrap' : 'pre' }}>
          {p.runs.map((run, j) => (
            <span
              key={j}
              style={{
                color: run.color,
                fontSize: `${run.size}pt`,
                fontWeight: run.b ? 700 : 400,
                fontStyle: run.i ? 'italic' : 'normal',
                textDecoration: run.u ? 'underline' : undefined,
              }}
            >
              {run.t}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
