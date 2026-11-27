import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { saveAs } from 'file-saver';
import styles from '../../../../styles/project/worklog/WorklogList.module.css';
import TooltipButton from '../../../../components/TooltipButton';
import { deleteSheetWorklog, exportSheetWorklogs } from '../../../../api/project/worklogSheet';
import { getErrorMessage } from '../../../../api/errorHandler';
import { sheetKeys, useSheetWorklogs } from './queries';
import type { ProjectProcess, SheetWorklogSummary } from './sheetTypes';

/** 같은 작업일 안에서 등록 순서대로 회차를 매긴다. */
function withRound(worklogs: SheetWorklogSummary[]) {
  return worklogs.map(worklog => ({
    ...worklog,
    round: worklogs.filter(w => w.manufactureDate === worklog.manufactureDate && w.id <= worklog.id).length,
  }));
}

export default function SheetList({ projectId, process }: { projectId: number; process: ProjectProcess }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useSheetWorklogs(projectId, process.code);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [downloading, setDownloading] = useState(false);
  const base = `/project/log/${projectId}/sheet/${process.code}`;

  const handleDelete = async (worklogId: number) => {
    if (!confirm('작업일지를 삭제하시겠습니까?')) return;
    try {
      await deleteSheetWorklog(worklogId);
      alert('작업일지가 삭제되었습니다.');
      await queryClient.invalidateQueries({ queryKey: sheetKeys.list(projectId, process.code) });
    } catch (err) {
      alert(getErrorMessage(err, '삭제에 실패했습니다.'));
    }
  };

  const openModal = () => {
    setSelectedIds([]);
    setIsModalOpen(true);
  };

  const toggleSelect = (id: number) => setSelectedIds(prev => (prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]));

  const handleDownload = async () => {
    if (selectedIds.length === 0) return;
    setDownloading(true);
    try {
      const { blob, filename } = await exportSheetWorklogs(selectedIds);
      saveAs(blob, filename);
      setIsModalOpen(false);
    } catch (err) {
      alert(getErrorMessage(err, '다운로드에 실패했습니다.'));
    } finally {
      setDownloading(false);
    }
  };

  if (isLoading) return <p>작업일지를 불러오는 중...</p>;
  if (error) return <p style={{ textAlign: 'center', padding: '40px', color: '#ef4444' }}>{getErrorMessage(error)}</p>;

  const worklogs = withRound(data ?? []);
  const toggleSelectAll = () => setSelectedIds(selectedIds.length === worklogs.length ? [] : worklogs.map(w => w.id));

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
              <th>작업일</th>
              <th>회차</th>
              <th>작성자</th>
              <th>관리</th>
            </tr>
          </thead>
          <tbody>
            {worklogs.length === 0 ? (
              <tr>
                <td colSpan={4}>등록된 작업일지가 없습니다.</td>
              </tr>
            ) : (
              worklogs.map(log => (
                <tr key={log.id}>
                  <td>{log.manufactureDate}</td>
                  <td>{log.round}</td>
                  <td>{log.writer}</td>
                  <td>
                    <div className={styles.actionButtons}>
                      <TooltipButton label='조회' variant='view' onClick={() => navigate(`${base}/view/${log.id}`)} />
                      <TooltipButton label='수정' variant='edit' onClick={() => navigate(`${base}/edit/${log.id}`)} />
                      <TooltipButton label='삭제' variant='delete' onClick={() => handleDelete(log.id)} />
                    </div>
                  </td>
                </tr>
              ))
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
              {worklogs.length === 0 ? (
                <p className={styles.emptyMessage}>다운로드할 작업일지가 없습니다.</p>
              ) : (
                <>
                  <div className={styles.selectAllRow}>
                    <label>
                      <input type='checkbox' checked={selectedIds.length === worklogs.length} onChange={toggleSelectAll} />
                      전체 선택 ({selectedIds.length}/{worklogs.length})
                    </label>
                  </div>
                  <div className={styles.worklogCheckList}>
                    {worklogs.map(log => (
                      <label key={log.id} className={styles.checkItem}>
                        <input type='checkbox' checked={selectedIds.includes(log.id)} onChange={() => toggleSelect(log.id)} />
                        <span className={styles.checkItemDate}>{log.manufactureDate}</span>
                        <span className={styles.checkItemRound}>{log.round}회차</span>
                        <span className={styles.checkItemWriter}>{log.writer}</span>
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
                disabled={selectedIds.length === 0 || downloading}
              >
                {downloading ? '다운로드 중...' : `다운로드 (${selectedIds.length}건)`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
