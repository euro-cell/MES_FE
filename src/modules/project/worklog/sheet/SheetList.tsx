import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { saveAs } from 'file-saver';
import styles from '../../../../styles/project/worklog/WorklogList.module.css';
import TooltipButton from '../../../../components/TooltipButton';
import { deleteSheetWorklog, exportSheetWorklogs } from '../../../../api/project/worklogSheet';
import { exportWorklogs } from '../../../../api/project/worklog';
import { getErrorMessage } from '../../../../api/errorHandler';
import { deleteLegacyWorklog, legacyKeys, sheetKeys, useLegacyWorklogs, useSheetWorklogs, type LegacyWorklog } from './queries';
import type { ProjectProcess, SheetWorklogSummary } from './sheetTypes';

/** 목록 한 줄. 새 양식 작업일지와 기존 양식 작업일지를 함께 담는다. */
type Row = { key: string; id: number; legacy: boolean; date: string; round: number; writer: string; electrode: string; form: string };

/** 새 양식은 같은 작업일 안에서 등록 순서대로 회차를 매긴다. 기존 양식은 저장된 회차를 쓴다. */
function toRows(sheets: SheetWorklogSummary[], legacies: LegacyWorklog[]): Row[] {
  const rows: Row[] = [
    ...sheets.map(w => ({
      key: `sheet-${w.id}`,
      id: w.id,
      legacy: false,
      date: w.manufactureDate,
      round: sheets.filter(s => s.manufactureDate === w.manufactureDate && s.id <= w.id).length,
      writer: w.writer ?? '',
      electrode: w.electrodeType ?? '-',
      form: `v${w.version}`,
    })),
    ...legacies.map(w => ({
      key: `legacy-${w.id}`,
      id: w.id,
      legacy: true,
      date: w.workDate,
      round: w.round,
      writer: w.writer,
      electrode: w.electrodeType || '-',
      form: '기존',
    })),
  ];
  // 작업일 최신순. 같은 날은 새 양식이 먼저 온다(정렬이 안정적이라 위 순서를 유지한다).
  return rows.sort((a, b) => b.date.localeCompare(a.date));
}

interface SheetListProps {
  projectId: number;
  process: ProjectProcess;
  /** 같은 공정의 기존 작업일지 공정 id. 있으면 기존 양식 작업일지를 같은 목록에 보여준다. */
  legacyId?: string;
}

export default function SheetList({ projectId, process, legacyId }: SheetListProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useSheetWorklogs(projectId, process.code);
  const legacyQuery = useLegacyWorklogs(projectId, legacyId);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [downloading, setDownloading] = useState(false);
  const base = `/project/log/${projectId}/sheet/${process.code}`;
  const legacyBase = `/project/log/${projectId}/${legacyId?.toLowerCase()}`;
  // 전극 공정(바인더~슬리팅)은 음/양극 구분이 있다.
  const showElectrode = !!legacyId || process.code === 'slitting';

  const handleDelete = async (row: Row) => {
    if (!confirm('작업일지를 삭제하시겠습니까?')) return;
    try {
      if (row.legacy && legacyId) {
        await deleteLegacyWorklog(projectId, legacyId, row.id);
        await queryClient.invalidateQueries({ queryKey: legacyKeys.list(projectId, legacyId) });
      } else {
        await deleteSheetWorklog(row.id);
        await queryClient.invalidateQueries({ queryKey: sheetKeys.list(projectId, process.code) });
      }
      alert('작업일지가 삭제되었습니다.');
    } catch (err) {
      alert(getErrorMessage(err, '삭제에 실패했습니다.'));
    }
  };

  const openModal = () => {
    setSelectedKeys([]);
    setIsModalOpen(true);
  };

  const toggleSelect = (key: string) => setSelectedKeys(prev => (prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]));

  /** 새 양식과 기존 양식은 내보내는 API가 달라 파일을 따로 받는다. */
  const handleDownload = async () => {
    if (selectedKeys.length === 0) return;
    const selected = rows.filter(r => selectedKeys.includes(r.key));
    const sheetIds = selected.filter(r => !r.legacy).map(r => r.id);
    const legacyIds = selected.filter(r => r.legacy).map(r => r.id);
    setDownloading(true);
    try {
      if (sheetIds.length > 0) {
        const { blob, filename } = await exportSheetWorklogs(sheetIds);
        saveAs(blob, filename);
      }
      if (legacyIds.length > 0 && legacyId) {
        const { blob, filename } = await exportWorklogs(projectId, legacyId, legacyIds);
        saveAs(blob, filename);
      }
      setIsModalOpen(false);
    } catch (err) {
      alert(getErrorMessage(err, '다운로드에 실패했습니다.'));
    } finally {
      setDownloading(false);
    }
  };

  const rows = toRows(data ?? [], legacyQuery.data ?? []);

  if (isLoading || legacyQuery.isLoading) return <p>작업일지를 불러오는 중...</p>;
  const loadError = error ?? legacyQuery.error;
  if (loadError) return <p style={{ textAlign: 'center', padding: '40px', color: '#ef4444' }}>{getErrorMessage(loadError)}</p>;

  const toggleSelectAll = () => setSelectedKeys(selectedKeys.length === rows.length ? [] : rows.map(r => r.key));
  const columnCount = showElectrode ? 6 : 5;

  return (
    <div className={styles.worklogListContainer}>
      <div className={styles.header}>
        <h3>{process.name} 작업일지</h3>
        <div className={styles.headerButtons}>
          <button className={styles.downloadBtn} onClick={openModal}>
            📥 엑셀 다운로드
          </button>
          <TooltipButton
            label='등록'
            variant='register'
            solid
            onClick={() => {
              if (!process.hasActiveTemplate) {
                alert('활성화된 양식이 없습니다. 작업일지 설정에서 양식을 활성화해주세요.');
                return;
              }
              navigate(`${base}/register`);
            }}
          />
        </div>
      </div>

      <div className={styles.tableWrapper}>
        <table className={styles.worklogTable}>
          <thead>
            <tr>
              {showElectrode && <th>음/양극</th>}
              <th>작업일</th>
              <th>회차</th>
              <th>작성자</th>
              <th>양식</th>
              <th>관리</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columnCount}>등록된 작업일지가 없습니다.</td>
              </tr>
            ) : (
              rows.map(row => {
                const path = row.legacy ? legacyBase : base;
                return (
                  <tr key={row.key}>
                    {showElectrode && <td>{row.electrode}</td>}
                    <td>{row.date}</td>
                    <td>{row.round}</td>
                    <td>{row.writer}</td>
                    <td>{row.form}</td>
                    <td>
                      <div className={styles.actionButtons}>
                        <TooltipButton label='조회' variant='view' onClick={() => navigate(`${path}/view/${row.id}`)} />
                        <TooltipButton label='수정' variant='edit' onClick={() => navigate(`${path}/edit/${row.id}`)} />
                        <TooltipButton label='삭제' variant='delete' onClick={() => handleDelete(row)} />
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {isModalOpen && (
        <div className={styles.modalOverlay} onClick={() => setIsModalOpen(false)}>
          <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>작업일지 선택</h3>
              <button className={styles.modalCloseBtn} onClick={() => setIsModalOpen(false)}>
                &times;
              </button>
            </div>
            <div className={styles.modalBody}>
              {rows.length === 0 ? (
                <p className={styles.emptyMessage}>다운로드할 작업일지가 없습니다.</p>
              ) : (
                <>
                  <div className={styles.selectAllRow}>
                    <label>
                      <input type='checkbox' checked={selectedKeys.length === rows.length} onChange={toggleSelectAll} />
                      전체 선택 ({selectedKeys.length}/{rows.length})
                    </label>
                  </div>
                  <div className={styles.worklogCheckList}>
                    {rows.map(row => (
                      <label key={row.key} className={styles.checkItem}>
                        <input type='checkbox' checked={selectedKeys.includes(row.key)} onChange={() => toggleSelect(row.key)} />
                        {showElectrode && <span>{row.electrode}</span>}
                        <span className={styles.checkItemDate}>{row.date}</span>
                        <span className={styles.checkItemRound}>{row.round}회차</span>
                        <span className={styles.checkItemWriter}>{row.writer}</span>
                        <span>{row.form}</span>
                      </label>
                    ))}
                  </div>
                </>
              )}
            </div>
            <div className={styles.modalFooter}>
              <button className={styles.modalCancelBtn} onClick={() => setIsModalOpen(false)}>
                취소
              </button>
              <button
                className={styles.modalDownloadBtn}
                onClick={handleDownload}
                disabled={selectedKeys.length === 0 || downloading}
              >
                {downloading ? '다운로드 중...' : `다운로드 (${selectedKeys.length}건)`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
