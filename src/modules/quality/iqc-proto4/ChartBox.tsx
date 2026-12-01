import { memo } from 'react';
import { Chart as ChartJS, registerables } from 'chart.js';
import type { ChartData, ChartOptions } from 'chart.js';
import ChartDataLabels from 'chartjs-plugin-datalabels';
import { Chart } from 'react-chartjs-2';
import type { Proto4Axis, Proto4Chart, Proto4Series } from './types';

ChartJS.register(...registerables);

// 차트 위에 그린 도형(스펙 라인)이 눈금과 맞도록 그래프 영역 좌우 여백을 Excel 자동 배치에 가깝게 늘린다.
// OQC 샘플을 Excel 화면과 비교해 맞춘 값이다.
const EXCEL_PLOT_PADDING = { left: 16, right: 22 };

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

// isValue가 false인 축(항목 축)은 눈금 값 대신 항목 이름을 그대로 쓴다.
function scale(axis: Proto4Axis, isValue: boolean, stacked: boolean) {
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
      ticks: {
        stepSize: axis.majorUnit ?? undefined,
        callback: (value: string | number) => formatNumber(Number(value), axis.decimals, axis.percent),
      },
    }),
  };
}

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
    showLine: series.showLine,
    pointRadius: series.showMarker ? 3 : 0,
    tension: series.smooth ? 0.3 : 0,
    fill: series.type === 'area',
    ...(!isPie && {
      xAxisID: 'x',
      yAxisID: series.secondary ? 'y2' : 'y',
      ...(horizontal && { xAxisID: series.secondary ? 'y2' : 'y', yAxisID: 'x' }),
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
  const labels = Array.from({ length }, (_, i) => categories?.[i] ?? String(i + 1));

  const valueScale = scale(chart.yAxis, true, chart.stacked);
  const categoryScale = scale(chart.xAxis, isScatter, chart.stacked);
  const scales = isPie
    ? undefined
    : {
        x: { ...(chart.horizontal ? valueScale : categoryScale), position: 'bottom' as const },
        y: { ...(chart.horizontal ? categoryScale : valueScale), position: 'left' as const },
        ...(chart.y2Axis && {
          y2: {
            ...scale(chart.y2Axis, true, chart.stacked),
            axis: chart.horizontal ? ('x' as const) : ('y' as const),
            position: chart.horizontal ? ('top' as const) : ('right' as const),
            grid: { display: false },
          },
        }),
      };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    indexAxis: chart.horizontal ? 'y' : 'x',
    scales,
    layout: { padding: isPie ? 0 : EXCEL_PLOT_PADDING },
    plugins: {
      title: { display: !!chart.title, text: chart.title.split('\n') },
      legend: { display: !!chart.legend, position: chart.legend ?? 'right' },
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
        plugins={[ChartDataLabels]}
      />
    </div>
  );
}

export default memo(ChartBox);
