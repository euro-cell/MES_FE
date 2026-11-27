import { isAxiosError } from 'axios';
import axios from '../axiosInstance';
import type {
  ProjectProcesses,
  SheetValues,
  SheetWorklog,
  SheetWorklogSummary,
  WorklogForm,
} from '../../modules/project/worklog/sheet/sheetTypes';

const API_BASE = `${import.meta.env.VITE_API_BASE_URL}/project/worklogs`;

export const getProjectProcesses = async (projectId: number): Promise<ProjectProcesses> =>
  (await axios.get(`${API_BASE}/processes`, { params: { projectId } })).data;

/** worklogId가 있으면 작성 당시 버전, 없으면 active 버전의 폼 */
export const getWorklogForm = async (
  params: { projectId: number; processCode: string } | { worklogId: number },
): Promise<WorklogForm> => (await axios.get(`${API_BASE}/form`, { params })).data;

export const getSheetWorklogs = async (projectId: number, processCode?: string): Promise<SheetWorklogSummary[]> =>
  (await axios.get(API_BASE, { params: { projectId, processCode } })).data;

export const getSheetWorklog = async (id: number): Promise<SheetWorklog> => (await axios.get(`${API_BASE}/${id}`)).data;

export const createSheetWorklog = async (projectId: number, processCode: string, values: SheetValues): Promise<SheetWorklog> =>
  (await axios.post(API_BASE, { projectId, processCode, values })).data;

export const updateSheetWorklog = async (id: number, values: SheetValues): Promise<SheetWorklog> =>
  (await axios.patch(`${API_BASE}/${id}`, { values })).data;

export const deleteSheetWorklog = async (id: number): Promise<void> => {
  await axios.delete(`${API_BASE}/${id}`);
};

export const exportSheetWorklogs = async (worklogIds: number[]): Promise<{ blob: Blob; filename: string }> => {
  try {
    const res = await axios.post(`${API_BASE}/export`, { worklogIds }, { responseType: 'blob', timeout: 60000 });
    const encoded = /filename="([^"]+)"/.exec(res.headers['content-disposition'] ?? '')?.[1];
    return { blob: res.data, filename: encoded ? decodeURIComponent(encoded) : '작업일지.xlsx' };
  } catch (error) {
    // blob 요청은 오류 본문도 blob이라 서버 메시지를 읽을 수 있게 변환한다.
    if (isAxiosError(error) && error.response?.data instanceof Blob) {
      const text = await error.response.data.text();
      try {
        error.response.data = JSON.parse(text);
      } catch {
        error.response.data = undefined;
      }
    }
    throw error;
  }
};
