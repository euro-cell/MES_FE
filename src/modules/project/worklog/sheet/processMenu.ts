import { CATEGORIES } from '../processConfig';

/** 조립 공정. 그 외 공정은 전극 공정으로 분류한다. */
const ASSEMBLY_PROCESSES = ['winding', 'assembly'];

export const getSheetCategory = (processCode: string) => (ASSEMBLY_PROCESSES.includes(processCode) ? 'Assembly' : 'Electrode');

export const getSheetListPath = (projectId: number, processCode: string) =>
  `/project/log/${projectId}?category=${getSheetCategory(processCode)}&process=${processCode}`;

export const getCategoryTitle = (id: string) => CATEGORIES.find(c => c.id === id)?.title ?? id;
