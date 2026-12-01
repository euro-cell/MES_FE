import { useNavigate, useParams } from 'react-router-dom';
import ExcelRenderer from '../shared/ExcelRenderer';
import styles from '../../../../styles/project/worklog/common.module.css';
import { getErrorMessage } from '../../../../api/errorHandler';
import { buildCells, fromStored, slotId, toNamedRanges } from './formModel';
import { buildFormulaCells } from './formula';
import { useProjectProcesses, useWorklogDocument } from './queries';
import { getSheetListPath } from './processMenu';

/** 조회 화면: 작성 당시 버전의 양식에 값을 채워 읽기 전용으로 보여준다. */
export default function SheetViewPage() {
  const params = useParams<{ projectId: string; processCode: string; worklogId: string }>();
  const projectId = Number(params.projectId);
  const processCode = params.processCode!;
  const worklogId = Number(params.worklogId);
  const navigate = useNavigate();

  const processes = useProjectProcesses(projectId);
  const { data, isFetching, error } = useWorklogDocument(projectId, processCode, worklogId);
  const listPath = getSheetListPath(projectId, processCode);
  const processName = processes.data?.processes.find(p => p.code === processCode)?.name ?? processCode;

  if (isFetching) {
    return (
      <div className={styles.container}>
        <p>작업일지를 불러오는 중...</p>
      </div>
    );
  }
  if (error || !data?.worklog) {
    return (
      <div className={styles.container}>
        <p className={styles.error}>{getErrorMessage(error, error?.message ?? '작업일지를 불러올 수 없습니다.')}</p>
        <button className={styles.backButton} onClick={() => navigate(listPath)}>
          목록
        </button>
      </div>
    );
  }

  const cells = buildCells(data.form, data.mappings);
  const values = {
    ...fromStored(cells, data.worklog.values, data.equipments.all),
    [slotId('projectNo', 0)]: data.form.projectName,
  };
  // 값이 없는 칸은 내보내기와 같이 양식의 문구를 보여준다.
  const cellValues = Object.fromEntries(
    cells.filter(c => values[c.slot.id] !== undefined).map(c => [c.range, values[c.slot.id]]),
  );
  const timeFields = cells.filter(c => c.slot.field.type === 'time').map(c => c.range);
  const multilineFields = cells.filter(c => c.slot.field.key === 'remark').map(c => c.range);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h2>{processName} 작업일지 조회</h2>
        <div className={styles.actions}>
          <button onClick={() => navigate(listPath)} className={styles.backButton}>
            목록
          </button>
          <button
            onClick={() => navigate(`/project/log/${projectId}/sheet/${processCode}/edit/${worklogId}`)}
            className={styles.editButton}
          >
            수정
          </button>
        </div>
      </div>

      {[...new Set(cells.map(c => c.sheet))].map(sheet => {
        const formulas = buildFormulaCells(data.workbook, sheet, cells, values);
        return (
          <div key={sheet} className={styles.excelWrapper}>
            <ExcelRenderer
              workbook={data.workbook}
              sheetName={sheet}
              editableRanges={[]}
              cellValues={{ ...cellValues, ...formulas.cellValues }}
              namedRanges={{ ...toNamedRanges(cells, sheet), ...formulas.namedRanges }}
              timeFields={timeFields}
              multilineFields={multilineFields}
            />
          </div>
        );
      })}
    </div>
  );
}
