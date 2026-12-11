import { useQuery } from '@tanstack/react-query';
import { getProjectProcesses, getSheetWorklog, getSheetWorklogs, getWorklogForm } from '../../../../api/project/worklogSheet';
import { downloadTemplate, getMappings } from '../../../../api/project/worklogSettings';
import {
  deleteBinderWorklog,
  deleteCoatingWorklog,
  deletePressWorklog,
  deleteSlurryWorklog,
  getBinderWorklogs,
  getCoatingWorklogs,
  getPressWorklogs,
  getSlurryWorklogs,
} from '../../../../api/project/worklog';
import { getEquipments, getLineEquipments } from '../../../../api/plant/EquipmentService';
import { LABEL_CATEGORY_MAP, type CategoryLabel } from '../shared/processCategories';
import { prepareWorkbook } from './excelModel';

export const sheetKeys = {
  list: (projectId: number, processCode: string) => ['worklogSheet', 'list', projectId, processCode] as const,
};

export const useProjectProcesses = (projectId: number) =>
  useQuery({
    queryKey: ['worklogSheet', 'processes', projectId],
    queryFn: () => getProjectProcesses(projectId),
    // 설정 페이지나 생산계획에서 바꾼 내용이 바로 반영되게 한다.
    staleTime: 0,
  });

/** 새 작업일지 목록에 함께 보여주는 기존 양식 작업일지 */
export type LegacyWorklog = { id: number; workDate: string; round: number; writer: string; electrodeType?: string | null };

const LEGACY_WORKLOG_API: Record<
  string,
  { list: (projectId: number) => Promise<LegacyWorklog[]>; remove: (projectId: number, worklogId: number) => Promise<void> }
> = {
  Binder: { list: getBinderWorklogs, remove: deleteBinderWorklog },
  Slurry: { list: getSlurryWorklogs, remove: deleteSlurryWorklog },
  Coating: { list: getCoatingWorklogs, remove: deleteCoatingWorklog },
  Press: { list: getPressWorklogs, remove: deletePressWorklog },
};

export const legacyKeys = {
  list: (projectId: number, legacyId: string) => ['worklogSheet', 'legacy', projectId, legacyId] as const,
};

export const useLegacyWorklogs = (projectId: number, legacyId: string | undefined) =>
  useQuery({
    queryKey: legacyKeys.list(projectId, legacyId ?? ''),
    queryFn: () => LEGACY_WORKLOG_API[legacyId!].list(projectId),
    enabled: !!legacyId && legacyId in LEGACY_WORKLOG_API,
    staleTime: 0,
  });

export const deleteLegacyWorklog = (projectId: number, legacyId: string, worklogId: number) =>
  LEGACY_WORKLOG_API[legacyId].remove(projectId, worklogId);

export const useSheetWorklogs = (projectId: number, processCode: string) =>
  useQuery({
    queryKey: sheetKeys.list(projectId, processCode),
    queryFn: () => getSheetWorklogs(projectId, processCode),
    staleTime: 0,
  });

/** 라인 설비(사용 설비명)와 생산 설비 */
async function getSheetEquipments() {
  const lines = await Promise.all(
    (Object.keys(LABEL_CATEGORY_MAP) as CategoryLabel[]).map(async line => {
      const equipments = await getLineEquipments(LABEL_CATEGORY_MAP[line]);
      return equipments.map(({ id, name }) => ({ id, name, line }));
    }),
  );
  const production = (await getEquipments('생산')).map(({ id, name }) => ({ id, name }));
  const line = lines.flat();
  return { line, production, all: [...line, ...production] };
}

async function getWorklogDocument(projectId: number, processCode: string, worklogId: number | null) {
  const worklog = worklogId ? await getSheetWorklog(worklogId) : null;
  // 주소의 프로젝트와 작업일지의 프로젝트가 다르면 열지 않는다.
  if (worklog && worklog.projectId !== projectId) throw new Error('이 프로젝트의 작업일지가 아닙니다.');

  const form = await getWorklogForm(worklogId ? { worklogId } : { projectId, processCode });
  const [file, mappings, equipments, { default: ExcelJS }] = await Promise.all([
    downloadTemplate(form.templateId),
    getMappings(form.templateId),
    getSheetEquipments(),
    import('exceljs'),
  ]);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await file.arrayBuffer());
  prepareWorkbook(workbook, mappings);
  return { worklog, form, mappings, equipments, workbook };
}

export type WorklogDocument = Awaited<ReturnType<typeof getWorklogDocument>>;

/** 화면에 필요한 폼, 양식 파일, 매칭, 값. 입력 중에 바뀌지 않도록 화면에 들어올 때만 조회한다. */
export const useWorklogDocument = (projectId: number, processCode: string, worklogId: number | null) =>
  useQuery({
    queryKey: ['worklogSheet', 'document', projectId, processCode, worklogId],
    queryFn: () => getWorklogDocument(projectId, processCode, worklogId),
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
