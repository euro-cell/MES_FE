import { CATEGORIES } from '../processConfig';

/** 조립 공정. 그 외 공정은 전극 공정으로 분류한다. */
const ASSEMBLY_PROCESSES = ['winding', 'assembly'];

export const getSheetCategory = (processCode: string) => (ASSEMBLY_PROCESSES.includes(processCode) ? 'Assembly' : 'Electrode');

export const getSheetListPath = (projectId: number, processCode: string) =>
  `/project/log/${projectId}?category=${getSheetCategory(processCode)}&process=${processCode}`;

/** 새 작업일지 공정과 같은 기존 작업일지 공정. 기존에 쓴 작업일지를 함께 보여준다. */
export const LEGACY_PROCESS_BY_CODE: Record<string, string> = {
  binder: 'Binder',
  slurry: 'Slurry',
  coating: 'Coating',
  press: 'Press',
};

/** 작업일지 공정을 선택하지 않은 공정 템플릿 항목(공정명)에 연결할 기존 작업일지 공정 */
export const LEGACY_PROCESS_BY_ITEM: Record<string, string> = {
  'Vacuum Drying': 'VD',
  PF: 'Formation',
  MP: 'Grading',
};

export const getCategoryTitle = (id: string) => CATEGORIES.find(c => c.id === id)?.title ?? id;
