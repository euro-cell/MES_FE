/** MES_BE src/modules/project/worklog-v2 응답 기준 타입 */
import type { FieldType } from '../../worklog-settings/worklogSettingsTypes';

export interface ProjectProcess {
  code: string;
  name: string;
  /** 공정 템플릿에서의 순서. 메뉴 정렬에 쓴다. */
  order: number;
  types: string[];
  hasActiveTemplate: boolean;
}

export interface ProjectProcesses {
  projectId: number;
  projectName: string;
  formFactor: string | null;
  processes: ProjectProcess[];
  /** 작업일지 공정을 선택하지 않은 공정 템플릿 항목 */
  unlinkedItems: { group: string; name: string; order: number }[];
}

export interface FormField {
  key: string;
  label: string;
  type: FieldType;
  unit: string | null;
  required: boolean;
  options: string[] | null;
  isSystem: boolean;
  readonly: boolean;
}

export interface FormGroupField extends FormField {
  /** 엑셀 칸이 있는 행 번호(0부터) */
  repeatIndexes: number[];
}

export interface FormGroup {
  key: string;
  label: string;
  maxCount: number;
  fields: FormGroupField[];
}

export interface FormSection {
  name: string;
  fields: FormField[];
  groups: FormGroup[];
}

export interface WorklogForm {
  templateId: number;
  version: number;
  processCode: string;
  projectId: number;
  projectName: string;
  sections: FormSection[];
}

export type SheetValues = Record<string, unknown>;

export interface SheetWorklogSummary {
  id: number;
  processCode: string;
  manufactureDate: string;
  /** 단일 생산 LOT가 없는 공정(코팅)은 null */
  productionLot: string | null;
  /** LOT 번호로 판단한 음/양극. 판단할 수 없으면 null */
  electrodeType: '양극' | '음극' | null;
  worker: string;
  writer: string | null;
  version: number;
}

export interface SheetWorklog {
  id: number;
  projectId: number;
  processCode: string;
  version: number;
  values: SheetValues;
}
