import axios from '../axiosInstance';
import type {
  CreateFieldInput,
  CreateGroupInput,
  ExpandGroupInput,
  Mapping,
  PreviewSheet,
  UpdateFieldInput,
  UpdateGroupInput,
  WorklogField,
  WorklogFieldGroup,
  WorklogProcess,
  WorklogTemplate,
  WorklogTemplateSummary,
} from '../../modules/project/worklog-settings/worklogSettingsTypes';

const API_BASE = `${import.meta.env.VITE_API_BASE_URL}/worklog-settings`;
/** 엑셀 업로드와 파싱은 기본 제한(10초)보다 오래 걸릴 수 있다 */
const FILE_TIMEOUT = 60000;

const processUrl = (code: string) => `${API_BASE}/processes/${encodeURIComponent(code)}`;
const templateUrl = (id: number) => `${API_BASE}/templates/${id}`;

export const getProcesses = async (): Promise<WorklogProcess[]> => (await axios.get(`${API_BASE}/processes`)).data;

export const getFields = async (code: string): Promise<WorklogField[]> => (await axios.get(`${processUrl(code)}/fields`)).data;

export const createField = async (code: string, input: CreateFieldInput): Promise<WorklogField> =>
  (await axios.post(`${processUrl(code)}/fields`, input)).data;

export const updateField = async (code: string, key: string, input: UpdateFieldInput): Promise<WorklogField> =>
  (await axios.patch(`${processUrl(code)}/fields/${encodeURIComponent(key)}`, input)).data;

export const getFieldGroups = async (code: string): Promise<WorklogFieldGroup[]> =>
  (await axios.get(`${processUrl(code)}/field-groups`)).data;

export const createFieldGroup = async (code: string, input: CreateGroupInput): Promise<WorklogFieldGroup> =>
  (await axios.post(`${processUrl(code)}/field-groups`, input)).data;

export const updateFieldGroup = async (code: string, key: string, input: UpdateGroupInput): Promise<WorklogFieldGroup> =>
  (await axios.patch(`${processUrl(code)}/field-groups/${encodeURIComponent(key)}`, input)).data;

export const getTemplates = async (code: string): Promise<WorklogTemplateSummary[]> =>
  (await axios.get(`${processUrl(code)}/templates`)).data;

export const uploadTemplate = async (code: string, file: File, note: string): Promise<WorklogTemplate> => {
  const form = new FormData();
  form.append('file', file);
  if (note) form.append('note', note);
  return (await axios.post(`${processUrl(code)}/templates`, form, { timeout: FILE_TIMEOUT })).data;
};

export const getTemplatePreview = async (id: number): Promise<{ sheets: PreviewSheet[] }> =>
  (await axios.get(`${templateUrl(id)}/preview`, { timeout: FILE_TIMEOUT })).data;

export const downloadTemplate = async (id: number): Promise<Blob> =>
  (await axios.get(`${templateUrl(id)}/download`, { responseType: 'blob', timeout: FILE_TIMEOUT })).data;

export const getMappings = async (id: number): Promise<Mapping[]> => (await axios.get(`${templateUrl(id)}/mappings`)).data;

export const saveMappings = async (id: number, mappings: Mapping[]): Promise<Mapping[]> => {
  // 서버 응답에는 id 등이 포함되므로 DTO 속성만 보낸다.
  const body = mappings.map(({ fieldKey, sheet, cell, repeatIndex }) => ({ fieldKey, sheet, cell, repeatIndex }));
  return (await axios.put(`${templateUrl(id)}/mappings`, { mappings: body })).data;
};

export const expandGroupMappings = async (id: number, input: ExpandGroupInput): Promise<Mapping[]> =>
  (await axios.post(`${templateUrl(id)}/mappings/expand-group`, input)).data;

export const activateTemplate = async (id: number): Promise<WorklogTemplate> =>
  (await axios.post(`${templateUrl(id)}/activate`, undefined, { timeout: FILE_TIMEOUT })).data;
