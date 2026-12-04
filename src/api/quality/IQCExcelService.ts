import axios from '../axiosInstance';
import type { IQCExcelFile } from '../../modules/quality/new-iqc/NewIQCTypes';
import type { XlsxViewResponse } from '../../modules/quality/shared/xlsx-viewer/types';

const API_BASE = `${import.meta.env.VITE_API_BASE_URL}/quality/iqc-excel`;
/** 큰 파일은 변환과 전송에 시간이 걸린다. */
const TIMEOUT = 120000;

export const getIQCExcelFiles = async (projectId: number): Promise<IQCExcelFile[]> => {
  const res = await axios.get<IQCExcelFile[]>(`${API_BASE}/project/${projectId}`, { withCredentials: true });
  return res.data;
};

export const uploadIQCExcelFile = async (projectId: number, file: File): Promise<IQCExcelFile> => {
  const formData = new FormData();
  formData.append('file', file);

  const res = await axios.post<IQCExcelFile>(`${API_BASE}/project/${projectId}`, formData, {
    withCredentials: true,
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: TIMEOUT,
  });
  return res.data;
};

export const getIQCExcelPreview = async (fileId: number): Promise<XlsxViewResponse> => {
  const res = await axios.get<XlsxViewResponse>(`${API_BASE}/files/${fileId}/preview`, {
    withCredentials: true,
    timeout: TIMEOUT,
  });
  return res.data;
};

export const deleteIQCExcelFile = async (fileId: number): Promise<void> => {
  await axios.delete(`${API_BASE}/files/${fileId}`, { withCredentials: true });
};
