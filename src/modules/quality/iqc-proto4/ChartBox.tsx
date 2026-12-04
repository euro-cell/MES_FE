import { memo } from 'react';
import { Chart as ChartJS, registerables } from 'chart.js';
import type { ChartData, ChartOptions, Plugin, Scale } from 'chart.js';
import ChartDataLabels from 'chartjs-plugin-datalabels';
import { Chart } from 'react-chartjs-2';
import type { Proto4Axis, Proto4Chart, Proto4Series } from './types';

ChartJS.register(...registerables);

// 차트 위에 그린 도형(스펙 라인)이 눈금과 맞도록 그래프 영역 좌우 여백을 Excel 자동 배치에 가깝게 늘린다.
// OQC 샘플을 Excel 화면과 비교해 맞춘 값이다.
const EXCEL_PLOT_PADDING = { left: 16, right: 22 };

// 데이터 표 한 행의 높이. Excel 화면과 맞춰 정한 값이다. 스펙 라인 도형의 세로 위치가 여기에 좌우된다.
const DATA_TABLE_ROW_HEIGHT = 29;

// 유효숫자 15자리 기준으로 반올림한다. toFixed만 쓰면 194.54999999999998이 194.5가 된다.
const roundFixed = (value: number, decimals: number): string => {
  const [mant, exp = '0'] = String(Number(Math.abs(value).toPrecision(15))).split('e');
  const shifted = Math.round(Number(`${mant}e${Number(exp) + decimals}`));
  const rounded = Number(`${shifted}e${-decimals}`);
  return (value < 0 ? -rounded : rounded).toFixed(decimals);
};

const formatNumber = (value: number, decimals: number | null, percent = false): string => {
  const scaled = percent ? value * 100 : value;
  const text = decimals === null ? String(Number(scaled.toPrecision(10))) : roundFixed(scaled, decimals);
  return percent ? `${text}%` : text;
};

// Excel은 눈금 간격을 자동으로 정할 때 값 구간이 이 개수 이하가 되는 가장 작은 1, 2, 5 단계를 쓴다.
const AUTO_MAX_INTERVALS = 7;

function niceStep(range: number, minStep: number): number {
  const base = 10 ** Math.floor(Math.log10(range / AUTO_MAX_INTERVALS));
  for (let exp = base; ; exp *= 10) {
    for (const mult of [1, 2, 5]) {
      const step = mult * exp;
      if (step >= minStep && Math.ceil(range / step - 1e-9) <= AUTO_MAX_INTERVALS) return step;
    }
  }
}

interface DataRange {
  min: number;
  max: number;
}

/**
 * 최댓값, 눈금 간격을 지정하지 않은 세로 값 축에 Excel의 자동 범위를 적용한다.
 * 데이터 최댓값에 범위의 5%를 더한 뒤, 간격의 배수로 올린다.
 */
function applyExcelAutoRange(scale: Scale, axisMin: number | null, dataRange: DataRange) {
  // scale.max는 이전 갱신에서 고정한 값일 수 있어, 계열 값에서 구한 범위를 쓴다.
  const { min, max } = dataRange;
  if (!(max > min) || min < 0) return;
  const low = axisMin ?? (min <= (max * 5) / 6 ? 0 : min);
  const target = max + 0.05 * (max - low);
  const step = niceStep(target - low, 0);
  const niceMax = Number((Math.ceil(target / step - 1e-9) * step).toPrecision(12));
  // 눈금은 scale.options의 최솟값, 최댓값으로 만들어진다. 0.07 / 0.01이 7.000000000000001이 되어 한 칸 더 올라가는 것도 막는다.
  const options = scale.options as unknown as { min?: number; max?: number; ticks: { stepSize?: number } };
  options.ticks.stepSize = step;
  options.max = niceMax;
  scale.max = niceMax;
  if (axisMin === null && low === 0) {
    options.min = 0;
    scale.min = 0;
  }
}

// isValue가 false인 축(항목 축)은 눈금 값 대신 항목 이름을 그대로 쓴다.
function scale(axis: Proto4Axis, isValue: boolean, stacked: boolean, dataRange: DataRange | null = null) {
  return {
    display: !axis.hidden,
    stacked,
    reverse: axis.reverse,
    grid: { display: axis.gridlines },
    title: { display: !!axis.title, text: axis.title },
    ...(isValue && {
      type: axis.log ? ('logarithmic' as const) : ('linear' as const),
      min: axis.min ?? undefined,
      max: axis.max ?? undefined,
      ...(dataRange &&
        !axis.log &&
        axis.max === null &&
        axis.majorUnit === null && {
          afterDataLimits: (s: Scale) => applyExcelAutoRange(s, axis.min, dataRange),
        }),
      ticks: {
        stepSize: axis.majorUnit ?? undefined,
        callback: (value: string | number) => formatNumber(Number(value), axis.decimals, axis.percent),
      },
    }),
  };
}

interface MinorGridOptions {
  [axisId: string]: { unit: number | null } | undefined;
}

// Chart.js에는 보조 눈금선이 없어 직접 그린다. 간격을 모르면 Excel처럼 주 눈금 간격의 1/5로 한다.
const minorGridPlugin: Plugin<'bar', MinorGridOptions> = {
  id: 'minorGrid',
  beforeDatasetsDraw(chart, _args, options) {
    const { ctx, chartArea } = chart;
    for (const id of ['x', 'y']) {
      const config = options[id];
      const axis = chart.scales[id];
      if (!config || !axis) continue;
      const major = axis.ticks.length > 1 ? axis.ticks[1].value - axis.ticks[0].value : 0;
      const unit = config.unit ?? major / 5;
      if (!(unit > 0)) continue;

      ctx.save();
      ctx.strokeStyle = '#ececec';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let k = Math.ceil(axis.min / unit - 1e-9); k * unit <= axis.max + 1e-9; k++) {
        const value = k * unit;
        if (major && Math.abs(value / major - Math.round(value / major)) < 1e-6) continue;
        const pos = Math.round(axis.getPixelForValue(value)) + 0.5;
        if (axis.isHorizontal()) {
          ctx.moveTo(pos, chartArea.top);
          ctx.lineTo(pos, chartArea.bottom);
        } else {
          ctx.moveTo(chartArea.left, pos);
          ctx.lineTo(chartArea.right, pos);
        }
      }
      ctx.stroke();
      ctx.restore();
    }
  },
};

interface DataTableOptions {
  enabled?: boolean;
  categories?: string[];
  rows?: { name: string; color: string; bar: boolean; values: string[] }[];
  nameWidth?: number;
  rowHeight?: number;
}

// 차트 아래에 항목별 값을 표로 그린다. 첫 행은 항목 이름이고, 왼쪽 열에는 계열 이름과 범례 표시를 둔다.
const dataTablePlugin: Plugin<'bar', DataTableOptions> = {
  id: 'dataTable',
  afterDraw(chart, _args, options) {
    const { categories, rows, nameWidth = 0, rowHeight = DATA_TABLE_ROW_HEIGHT } = options;
    if (!options.enabled || !categories?.length || !rows) return;
    const { ctx, chartArea } = chart;
    const colWidth = chartArea.width / categories.length;
    const left = chartArea.left - nameWidth;
    const top = chartArea.bottom;
    const bottom = top + rowHeight * (rows.length + 1);

    ctx.save();
    ctx.strokeStyle = '#bfbfbf';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#404040';
    ctx.font = '11px sans-serif';
    ctx.textBaseline = 'middle';
    ctx.beginPath();
    for (let r = 0; r <= rows.length + 1; r++) {
      const y = Math.round(top + r * rowHeight) + 0.5;
      ctx.moveTo(left, y);
      ctx.lineTo(chartArea.right, y);
    }
    ctx.moveTo(left + 0.5, top);
    ctx.lineTo(left + 0.5, bottom);
    for (let c = 0; c <= categories.length; c++) {
      const x = Math.round(chartArea.left + c * colWidth) + 0.5;
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
    }
    ctx.stroke();

    ctx.textAlign = 'center';
    categories.forEach((label, c) => ctx.fillText(label, chartArea.left + (c + 0.5) * colWidth, top + rowHeight / 2));
    rows.forEach((row, r) => {
      const midY = top + (r + 1.5) * rowHeight;
      row.values.forEach((text, c) => ctx.fillText(text, chartArea.left + (c + 0.5) * colWidth, midY));

      ctx.textAlign = 'left';
      ctx.fillStyle = row.color;
      ctx.strokeStyle = row.color;
      if (row.bar) {
        ctx.fillRect(left + 6, midY - 4, 12, 8);
      } else {
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(left + 4, midY);
        ctx.lineTo(left + 20, midY);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(left + 12, midY, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#404040';
      ctx.fillText(row.name, left + 24, midY);
      ctx.textAlign = 'center';
    });
    ctx.restore();
  },
};

// 한글 같은 전각 문자는 넓게, 그 밖은 좁게 계산해 텍스트 폭을 어림한다.
const estimateWidth = (text: string): number =>
  [...text].reduce((sum, ch) => sum + (ch.charCodeAt(0) >= 0x2e80 ? 11 : 6.5), 0);

function dataset(series: Proto4Series, horizontal: boolean) {
  const isPie = series.type === 'pie' || series.type === 'doughnut';
  const isBar = series.type === 'bar';
  const isScatter = series.type === 'scatter';
  return {
    type: series.type === 'area' ? ('line' as const) : series.type,
    label: series.name,
    data: isScatter ? series.values.map((y, i) => ({ x: series.xValues?.[i] ?? null, y })) : series.values,
    backgroundColor: series.pointColors ?? series.color,
    borderColor: isPie ? '#ffffff' : series.color,
    borderWidth: isBar ? 0 : isPie ? 1 : 2,
    // 범례 표시 모양. 막대는 네모, 표식이 있는 계열은 점, 선만 있는 계열은 선으로 보인다.
    pointStyle: isBar ? ('rect' as const) : series.showMarker ? ('circle' as const) : ('line' as const),
    showLine: series.showLine,
    pointRadius: series.showMarker ? 3 : 0,
    tension: series.smooth ? 0.3 : 0,
    fill: series.type === 'area',
    ...(!isPie && {
      // 가로 막대는 값 축이 x(보조 축은 y2), 항목 축이 y다.
      xAxisID: horizontal && series.secondary ? 'y2' : 'x',
      yAxisID: !horizontal && series.secondary ? 'y2' : 'y',
    }),
    datalabels: {
      display: series.showValues,
      formatter: (value: number | { y: number | null } | null) => {
        const n = typeof value === 'number' ? value : value?.y;
        return n === null || n === undefined ? '' : formatNumber(n, series.decimals);
      },
    },
  };
}

function ChartBox({ chart }: { chart: Proto4Chart }) {
  const first = chart.series[0];
  const boxStyle = { width: '100%', height: '100%', background: '#fff', border: '1px solid #d9d9d9' };
  if (!first) return <div style={{ ...boxStyle, color: '#999', fontSize: 12 }}>지원하지 않는 차트입니다.</div>;

  const isPie = first.type === 'pie' || first.type === 'doughnut';
  const isScatter = first.type === 'scatter';
  const categories = chart.series.find((s) => s.categories.length)?.categories;
  const length = Math.max(...chart.series.map((s) => s.values.length));
  // 항목 이름이 있는 차트에서 이름이 모자라거나 빈 칸은 Excel처럼 비워 둔다. 이름이 아예 없으면 번호를 쓴다.
  const labels = Array.from({ length }, (_, i) => (categories ? (categories[i] ?? '') : String(i + 1)));

  const showTable = chart.dataTable && !isPie && !chart.horizontal && !isScatter;
  // 세로 값 축(누적 제외)에는 Excel의 자동 범위를 적용한다. 값이 전부 0이거나 없으면 Excel도 기본 범위(0~1)를 쓴다.
  const primaryValues = chart.series
    .filter((s) => !s.secondary)
    .flatMap((s) => s.values)
    .filter((v): v is number => v !== null);
  const dataRange =
    chart.horizontal || chart.stacked || !primaryValues.some((v) => v !== 0)
      ? null
      : { min: Math.min(...primaryValues), max: Math.max(...primaryValues) };
  const valueScale = scale(chart.yAxis, true, chart.stacked, dataRange);
  const categoryScale = scale(chart.xAxis, isScatter, chart.stacked);
  const scales = isPie
    ? undefined
    : {
        x: {
          ...(chart.horizontal ? valueScale : categoryScale),
          position: 'bottom' as const,
          // 데이터 표의 첫 행이 항목 이름을 대신한다.
          ...(showTable && { ticks: { display: false } }),
        },
        y: {
          ...(chart.horizontal ? categoryScale : valueScale),
          position: 'left' as const,
          // Excel의 가로 막대는 첫 항목이 아래에 있고, Chart.js는 위에 있다.
          ...(chart.horizontal && { reverse: !chart.xAxis.reverse }),
        },
        ...(chart.y2Axis && {
          y2: {
            ...scale(chart.y2Axis, true, chart.stacked),
            axis: chart.horizontal ? ('x' as const) : ('y' as const),
            position: chart.horizontal ? ('top' as const) : ('right' as const),
            grid: { display: false },
          },
        }),
      };

  const table: DataTableOptions = showTable
    ? {
        enabled: true,
        categories: labels,
        rows: chart.series.map((s) => ({
          name: s.name,
          color: s.color,
          bar: s.type === 'bar',
          values: s.values.map((v) => (v === null ? '' : formatNumber(v, s.decimals))),
        })),
        nameWidth: Math.max(...chart.series.map((s) => estimateWidth(s.name))) + 34,
      }
    : {};
  const minorGrid: MinorGridOptions = {};
  if (!isPie) {
    const [xConfig, yConfig] = chart.horizontal ? [chart.yAxis, chart.xAxis] : [chart.xAxis, chart.yAxis];
    if (xConfig.minorGridlines) minorGrid.x = { unit: xConfig.minorUnit };
    if (yConfig.minorGridlines) minorGrid.y = { unit: yConfig.minorUnit };
  }
  const padding = isPie
    ? 0
    : {
        ...EXCEL_PLOT_PADDING,
        // 데이터 표의 계열 이름 열이 세로축 눈금 왼쪽에 들어갈 자리를 만든다.
        left: showTable ? Math.max(EXCEL_PLOT_PADDING.left, (table.nameWidth ?? 0) - 36) : EXCEL_PLOT_PADDING.left,
        bottom: showTable ? DATA_TABLE_ROW_HEIGHT * (chart.series.length + 1) : 0,
      };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    indexAxis: chart.horizontal ? 'y' : 'x',
    scales,
    layout: { padding },
    plugins: {
      minorGrid,
      dataTable: table,
      // Excel은 제목과 그래프 영역 사이가 더 넓다. 스펙 라인 도형의 세로 위치에 영향을 준다.
      title: { display: !!chart.title, text: chart.title.split('\n'), padding: { top: 10, bottom: 25 } },
      legend: {
        display: !!chart.legend,
        position: chart.legend ?? 'right',
        // Chart.js는 좌우 범례 너비를 좁게 제한해 긴 이름의 끝이 잘린다. 차트 너비의 절반까지 허용한다.
        ...((chart.legend === 'left' || chart.legend === 'right') && { maxWidth: chart.w / 2 }),
        labels: { usePointStyle: !isPie, boxHeight: 8 },
      },
      datalabels: {
        anchor: isPie ? 'center' : 'end',
        align: isPie ? 'center' : 'end',
        color: isPie ? '#ffffff' : '#404040',
        offset: 0,
        clamp: true,
        font: { size: 10 },
      },
    },
  } as ChartOptions;

  const data = {
    labels: isScatter ? undefined : labels,
    datasets: chart.series.map((s) => dataset(s, chart.horizontal)),
  } as ChartData;

  return (
    <div style={boxStyle}>
      <Chart
        type={first.type === 'area' ? 'line' : first.type}
        data={data}
        options={options}
        plugins={[ChartDataLabels, minorGridPlugin as Plugin, dataTablePlugin as Plugin]}
      />
    </div>
  );
}

export default memo(ChartBox);
