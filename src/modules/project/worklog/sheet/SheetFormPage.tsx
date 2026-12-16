import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import ExcelRenderer from '../shared/ExcelRenderer';
import styles from '../../../../styles/project/worklog/common.module.css';
import { createSheetWorklog, updateSheetWorklog } from '../../../../api/project/worklogSheet';
import { getErrorMessage } from '../../../../api/errorHandler';
import { useAuth } from '../../../../contexts/AuthContext';
import { buildCells, fromStored, fromTemplate, slotId, toNamedRanges, toStored, type SlotValues } from './formModel';
import { useProjectProcesses, useWorklogDocument, type WorklogDocument } from './queries';
import { useRendererOptions } from './useRendererOptions';
import { buildFormulaCells } from './formula';
import { useCoatingAutoFill } from './useCoatingAutoFill';
import { useAssemblyLots } from './useAssemblyLots';
import { getSheetListPath } from './processMenu';

/** 다음 작성 때 자동으로 채우는 항목 (기존 바인더 화면과 동일) */
const DEFAULT_KEYS = ['reviewer', 'approver', 'jigNumber'];
/** 이전 내용 불러오기에서 제외하는 항목 */
const EXCLUDED_KEYS = ['projectNo', 'manufactureDate', 'writer'];

const defaultsKey = (processCode: string) => `worklog_sheet_defaults_${processCode}`;
const previousKey = (processCode: string) => `worklog_sheet_previous_${processCode}`;

function loadSaved(key: string): SlotValues {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '{}');
  } catch {
    return {};
  }
}

const today = () => {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
};

interface SheetFormProps {
  document: WorklogDocument;
  title: string;
  listPath: string;
}

function SheetForm({ document, title, listPath }: SheetFormProps) {
  const { form, workbook, mappings, equipments, worklog } = document;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [cells] = useState(() => buildCells(form, mappings));
  const [saving, setSaving] = useState(false);

  /** 현재 양식에 있고 입력 가능한 칸의 값만 고른다. */
  const pickEditable = (source: SlotValues, accept: (key: string) => boolean) =>
    Object.fromEntries(
      cells
        .filter(c => !c.slot.field.readonly && accept(c.slot.field.key) && source[c.slot.id] !== undefined)
        .map(c => [c.slot.id, source[c.slot.id]]),
    );

  const [values, setValues] = useState<SlotValues>(() => {
    const projectNo = { [slotId('projectNo', 0)]: form.projectName };
    if (worklog) return { ...fromStored(cells, worklog.values, equipments.all), ...projectNo };

    return {
      ...fromTemplate(cells, workbook, equipments.all),
      ...pickEditable(loadSaved(defaultsKey(form.processCode)), key => DEFAULT_KEYS.includes(key)),
      [slotId('manufactureDate', 0)]: today(),
      [slotId('writer', 0)]: user?.name ?? '',
      ...projectNo,
    };
  });

  const coating = useCoatingAutoFill(form, cells, values, setValues);
  const assembly = useAssemblyLots(form, cells, values, setValues);
  const options = assembly.applyOptions(coating.applyOptions(useRendererOptions(document, cells, values)));
  const cellValues = Object.fromEntries(cells.map(c => [c.range, values[c.slot.id] ?? '']));

  const handleCellChange = (range: string, value: unknown) => {
    const cell = cells.find(c => c.range === range);
    if (!cell) return;
    setValues(prev => ({ ...prev, [cell.slot.id]: value }));
    coating.handleChange(cell.slot.id, value);
    assembly.handleChange(cell.slot.id, value);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = toStored(cells, values, equipments.all, worklog?.values ?? {});
      if (worklog) {
        await updateSheetWorklog(worklog.id, payload);
      } else {
        await createSheetWorklog(form.projectId, form.processCode, payload);
        const defaults = pickEditable(values, key => DEFAULT_KEYS.includes(key));
        localStorage.setItem(defaultsKey(form.processCode), JSON.stringify(defaults));
        const previous = pickEditable(values, key => !EXCLUDED_KEYS.includes(key));
        localStorage.setItem(previousKey(form.processCode), JSON.stringify(previous));
      }
      alert(worklog ? '작업일지가 수정되었습니다.' : '작업일지가 등록되었습니다.');
      queryClient.invalidateQueries({ queryKey: ['worklogSheet', 'list'] });
      navigate(listPath);
    } catch (err) {
      alert(getErrorMessage(err, worklog ? '수정에 실패했습니다.' : '저장에 실패했습니다.'));
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    const message = worklog ? '수정한 내용이 사라집니다. 취소하시겠습니까?' : '입력한 내용이 사라집니다. 취소하시겠습니까?';
    if (confirm(message)) navigate(listPath);
  };

  const handleLoadPrevious = () => {
    const previous = pickEditable(loadSaved(previousKey(form.processCode)), key => !EXCLUDED_KEYS.includes(key));
    if (Object.keys(previous).length === 0) {
      toast.error('저장된 이전 내용이 없습니다.');
      return;
    }
    setValues(prev => ({ ...prev, ...previous }));
    toast.success('이전 등록 내용을 불러왔습니다.');
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <div>
            <h2>{title}</h2>
            <p className={styles.projectName}>프로젝트: {form.projectName}</p>
            <p className={styles.hint}>파란색: 입력 / 연두색: 선택 / 노란색: 자동입력</p>
          </div>
          {!worklog && (
            <button
              onClick={handleLoadPrevious}
              className={styles.loadPreviousButton}
              disabled={saving}
              title='마지막으로 저장한 작업일지 내용을 불러옵니다 (프로젝트명, 날짜, 작성자 제외)'
            >
              이전 내용 불러오기
            </button>
          )}
        </div>
        <div className={styles.actions}>
          <button onClick={handleCancel} className={styles.cancelButton} disabled={saving}>
            취소
          </button>
          <button onClick={handleSave} className={styles.saveButton} disabled={saving}>
            {saving ? '저장 중...' : '저장'}
          </button>
        </div>
      </div>

      {/* 매칭이 있는 시트를 차례로 표시한다. */}
      {[...new Set(cells.map(c => c.sheet))].map(sheet => {
        const namedRanges = toNamedRanges(cells, sheet);
        const formulas = buildFormulaCells(workbook, sheet, cells, values);
        return (
          <div key={sheet} className={styles.excelWrapper}>
            <ExcelRenderer
              workbook={workbook}
              sheetName={sheet}
              editableRanges={Object.keys(namedRanges).filter(range => !options.readOnlyFields.includes(range))}
              cellValues={{ ...cellValues, ...formulas.cellValues }}
              namedRanges={{ ...namedRanges, ...formulas.namedRanges }}
              onCellChange={handleCellChange}
              {...options}
              readOnlyFields={[...options.readOnlyFields, ...formulas.names]}
            />
          </div>
        );
      })}
    </div>
  );
}

/** 작성(:processCode/register)과 수정(:processCode/edit/:worklogId) 화면 */
export default function SheetFormPage() {
  const params = useParams<{ projectId: string; processCode: string; worklogId: string }>();
  const projectId = Number(params.projectId);
  const processCode = params.processCode!;
  const worklogId = params.worklogId ? Number(params.worklogId) : null;
  const navigate = useNavigate();

  const processes = useProjectProcesses(projectId);
  const { data, isFetching, error } = useWorklogDocument(projectId, processCode, worklogId);
  const listPath = getSheetListPath(projectId, processCode);
  const processName = processes.data?.processes.find(p => p.code === processCode)?.name ?? processCode;

  if (error) {
    return (
      <div className={styles.container}>
        <p className={styles.error}>{getErrorMessage(error, error.message)}</p>
        <button className={styles.backButton} onClick={() => navigate(listPath)}>
          목록
        </button>
      </div>
    );
  }
  if (isFetching || !data) {
    return (
      <div className={styles.container}>
        <p>작업일지를 불러오는 중...</p>
      </div>
    );
  }

  return (
    <SheetForm
      key={worklogId ?? processCode}
      document={data}
      title={`${processName} 작업일지 ${worklogId ? '수정' : '등록'}`}
      listPath={listPath}
    />
  );
}
