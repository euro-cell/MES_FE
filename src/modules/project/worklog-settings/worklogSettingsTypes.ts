/** MES_BE src/modules/worklog-settings 응답과 DTO 기준 타입 */

export const FIELD_TYPE_LABELS = {
  text: '텍스트',
  number: '숫자',
  date: '날짜',
  time: '시간',
  select: '선택',
  check: '체크',
  equipment: '설비',
  materialLot: '자재 LOT',
  prevProcessLot: '이전 공정 LOT',
} as const;

export type FieldType = keyof typeof FIELD_TYPE_LABELS;

export type TemplateStatus = 'draft' | 'active' | 'retired';

export interface WorklogProcess {
  id: number;
  code: string;
  name: string;
  displayOrder: number;
}

export interface WorklogField {
  id: number;
  processCode: string;
  key: string;
  label: string;
  type: FieldType;
  unit: string | null;
  section: string | null;
  displayOrder: number;
  required: boolean;
  options: string[] | null;
  isSystem: boolean;
  isHidden: boolean;
  groupKey: string | null;
}

export interface WorklogFieldGroup {
  id: number;
  processCode: string;
  key: string;
  label: string;
  maxCount: number;
  displayOrder: number;
}

export type UpdateFieldInput = Partial<
  Pick<WorklogField, 'label' | 'type' | 'unit' | 'section' | 'displayOrder' | 'required' | 'options' | 'isHidden'>
>;

export type CreateFieldInput = UpdateFieldInput & Pick<WorklogField, 'key' | 'label' | 'type' | 'groupKey'>;

export interface CreateGroupInput {
  key: string;
  label: string;
  maxCount: number;
  displayOrder?: number;
}

export type UpdateGroupInput = Partial<Omit<CreateGroupInput, 'key'>>;

export interface WorklogTemplate {
  id: number;
  processCode: string;
  version: number;
  originalName: string;
  status: TemplateStatus;
  note: string | null;
  createdBy: string | null;
  activatedAt: string | null;
  createdAt: string;
}

export type WorklogTemplateSummary = WorklogTemplate & { worklogCount: number };

export interface PreviewStyle {
  bg?: string;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  /** pt */
  fontSize?: number;
  align?: 'left' | 'center' | 'right';
  valign?: 'top' | 'middle' | 'bottom';
  wrap?: boolean;
  /** CSS border 값 */
  border?: { top?: string; right?: string; bottom?: string; left?: string };
}

export interface PreviewCell {
  address: string;
  value: string | number | boolean | null;
  isFormula: boolean;
  style?: PreviewStyle;
}

export interface PreviewSheet {
  name: string;
  rows: number;
  cols: number;
  cells: PreviewCell[];
  merges: string[];
  colWidths: (number | null)[];
  rowHeights: (number | null)[];
}

export interface Mapping {
  fieldKey: string;
  sheet: string;
  cell: string;
  /** 반복 블록 순번(0부터). 반복 블록이 아니면 null */
  repeatIndex: number | null;
}

export interface ExpandGroupInput {
  groupKey: string;
  mappings: Omit<Mapping, 'repeatIndex'>[];
  repeatCount: number;
  rowOffset: number;
}
