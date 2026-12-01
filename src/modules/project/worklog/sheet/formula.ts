/**
 * 양식의 수식 칸을 화면에서 계산한다. (내보낸 파일은 Excel이 다시 계산한다.)
 * 지원: 숫자, 같은 시트의 칸 참조, + - * /, 괄호, SUM, AVERAGE
 * 참조한 칸이 비어 있거나 지원하지 않는 수식이면 계산하지 않는다.
 */
import type ExcelJS from 'exceljs';
import type { NamedRangeInfo } from '../shared/excelUtils';
import { columnName, parseAddress } from '../../worklog-settings/cellUtils';
import type { SheetCell, SlotValues } from './formModel';

/** 참조한 칸의 숫자. 비어 있거나 숫자가 아니면 undefined */
type Resolve = (address: string) => number | undefined;

const TOKEN = /\s*(SUM|AVERAGE|\$?[A-Z]+\$?\d+|\d+(?:\.\d+)?|[-+*/(),:])/iy;

export function evaluateFormula(formula: string, resolve: Resolve): number | undefined {
  const tokens: string[] = [];
  TOKEN.lastIndex = 0;
  const source = formula.trim();
  while (TOKEN.lastIndex < source.length) {
    const match = TOKEN.exec(source);
    if (!match) return undefined;
    tokens.push(match[1].toUpperCase().replaceAll('$', ''));
  }

  let position = 0;
  const next = () => tokens[position++];
  const peek = () => tokens[position];
  const isAddress = (token?: string) => !!token && /^[A-Z]+\d+$/.test(token);
  const fail = (): never => {
    throw new Error('계산할 수 없는 수식');
  };
  const expect = (token: string) => (next() === token ? undefined : fail());

  const sum = (): number => {
    let value = product();
    while (peek() === '+' || peek() === '-') value = next() === '+' ? value + product() : value - product();
    return value;
  };
  const product = (): number => {
    let value = unary();
    while (peek() === '*' || peek() === '/') value = next() === '*' ? value * unary() : value / unary();
    return value;
  };
  const unary = (): number => {
    const token = next();
    if (token === '-') return -unary();
    if (token === '+') return unary();
    if (token === '(') {
      const value = sum();
      expect(')');
      return value;
    }
    if (token === 'SUM' || token === 'AVERAGE') return aggregate(token);
    if (isAddress(token)) return resolve(token) ?? fail();
    return /^\d/.test(token ?? '') ? Number(token) : fail();
  };
  /** 함수 안의 빈 칸은 Excel처럼 제외한다. */
  const aggregate = (name: string): number => {
    const numbers: number[] = [];
    expect('(');
    do {
      if (isAddress(peek()) && tokens[position + 1] === ':') {
        const start = parseAddress(next());
        next();
        const end = isAddress(peek()) ? parseAddress(next()) : fail();
        for (let row = start.row; row <= end.row; row++) {
          for (let col = start.col; col <= end.col; col++) {
            const value = resolve(`${columnName(col)}${row}`);
            if (value !== undefined) numbers.push(value);
          }
        }
      } else if (isAddress(peek())) {
        const value = resolve(next());
        if (value !== undefined) numbers.push(value);
      } else {
        numbers.push(sum());
      }
    } while (peek() === ',' && next());
    expect(')');
    if (numbers.length === 0) return fail();
    const total = numbers.reduce((a, b) => a + b, 0);
    return name === 'SUM' ? total : total / numbers.length;
  };

  try {
    const result = sum();
    return position === tokens.length && Number.isFinite(result) ? result : undefined;
  } catch {
    return undefined;
  }
}

const toNumber = (value: unknown) => {
  if (typeof value === 'number') return value;
  return typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value)) ? Number(value) : undefined;
};

/** 시트의 수식 칸을 ExcelRenderer에 넘길 읽기 전용 칸(이름정의, 값)으로 만든다. */
export function buildFormulaCells(workbook: ExcelJS.Workbook, sheetName: string, cells: SheetCell[], values: SlotValues) {
  const namedRanges: Record<string, NamedRangeInfo> = {};
  const cellValues: Record<string, string | number> = {};
  const sheet = workbook.getWorksheet(sheetName);
  const inputs = new Map(cells.filter(c => c.sheet === sheetName).map(c => [c.address, values[c.slot.id]]));
  const visiting = new Set<string>();

  // 입력 값이 없는 칸은 내보내기처럼 양식의 값을 쓴다.
  const resolve: Resolve = address => {
    const input = inputs.get(address);
    if (input !== undefined && input !== '') return toNumber(input);
    const cell = sheet?.getCell(address);
    if (!cell?.formula) return toNumber(cell?.value);
    if (visiting.has(address)) return undefined;
    visiting.add(address);
    const result = evaluateFormula(cell.formula, resolve);
    visiting.delete(address);
    return result;
  };

  sheet?.eachRow(row => {
    row.eachCell(cell => {
      if (!cell.formula || (cell.isMerged && cell.master.address !== cell.address) || inputs.has(cell.address)) return;
      const name = `formula|${cell.address}`;
      const position = parseAddress(cell.address);
      namedRanges[name] = { name, sheetName, cellAddress: cell.address, ...position, value: undefined };
      cellValues[name] = resolve(cell.address) ?? '';
    });
  });

  return { namedRanges, cellValues, names: Object.keys(namedRanges) };
}
