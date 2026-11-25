import axios from '../axiosInstance';
import type { Proto4UploadResponse } from '../../modules/quality/iqc-proto4/types';

const API_BASE = import.meta.env.VITE_API_BASE_URL;

/** IQC 프로토타입4: xlsx 업로드 → 백엔드가 ExcelJS로 셀 값/서식 JSON 파싱 → 브라우저에서 직접 렌더링 (Univer 미사용) */
export const uploadIQCProto4Xlsx = async (file: File): Promise<Proto4UploadResponse> => {
  const formData = new FormData();
  formData.append('file', file);

  const res = await axios.post<Proto4UploadResponse>(`${API_BASE}/quality/iqc-proto4/upload`, formData, {
    withCredentials: true,
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 120000,
  });

  return res.data;
};
