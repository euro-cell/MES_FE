import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { saveAs } from 'file-saver';
import toast from 'react-hot-toast';
import styles from '../../../../styles/project/worklog-settings/WorklogSettings.module.css';
import { downloadTemplate, uploadTemplate } from '../../../../api/project/worklogSettings';
import { getErrorMessage } from '../../../../api/errorHandler';
import { useWorklogTemplates, worklogSettingsKeys } from '../queries';
import type { WorklogTemplate } from '../worklogSettingsTypes';

interface TemplateTabProps {
  processCode: string;
  onOpenMapping: (templateId: number) => void;
}

export default function TemplateTab({ processCode, onOpenMapping }: TemplateTabProps) {
  const queryClient = useQueryClient();
  const { data: templates = [], isLoading, error } = useWorklogTemplates(processCode);
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  const upload = useMutation({
    mutationFn: (target: File) => uploadTemplate(processCode, target, note.trim()),
    onSuccess: created => {
      toast.success(`v${created.version} 버전을 업로드했습니다.`);
      setFile(null);
      setNote('');
      if (fileInput.current) fileInput.current.value = '';
      queryClient.invalidateQueries({ queryKey: worklogSettingsKeys.templates(processCode) });
    },
    onError: err => toast.error(getErrorMessage(err, '업로드에 실패했습니다.')),
  });

  const handleDownload = async (template: WorklogTemplate) => {
    try {
      saveAs(await downloadTemplate(template.id), template.originalName);
    } catch (err) {
      toast.error(getErrorMessage(err, '다운로드에 실패했습니다.'));
    }
  };

  return (
    <div>
      <div className={styles.toolbar}>
        <input ref={fileInput} type='file' accept='.xlsx' aria-label='양식 파일' onChange={e => setFile(e.target.files?.[0] ?? null)} />
        <input className={styles.noteInput} value={note} onChange={e => setNote(e.target.value)} placeholder='메모 (선택)' />
        <button
          type='button'
          className={styles.primaryButton}
          disabled={!file || upload.isPending}
          onClick={() => file && upload.mutate(file)}
        >
          {upload.isPending ? '업로드 중...' : '업로드'}
        </button>
      </div>

      <table className={styles.table}>
        <thead>
          <tr>
            <th>버전</th>
            <th>상태</th>
            <th>파일명</th>
            <th>메모</th>
            <th>등록자</th>
            <th>등록일</th>
            <th>작업일지</th>
            <th>관리</th>
          </tr>
        </thead>
        <tbody>
          {templates.length === 0 && (
            <tr>
              <td colSpan={8}>
                {isLoading ? '불러오는 중...' : error ? getErrorMessage(error) : '등록된 양식이 없습니다.'}
              </td>
            </tr>
          )}
          {templates.map(template => (
            <tr key={template.id}>
              <td>v{template.version}</td>
              <td>
                <span className={`${styles.badge} ${styles[template.status]}`}>{template.status}</span>
              </td>
              <td>{template.originalName}</td>
              <td>{template.note ?? '-'}</td>
              <td>{template.createdBy ?? '-'}</td>
              <td>{new Date(template.createdAt).toLocaleDateString('ko-KR')}</td>
              <td>{template.worklogCount}</td>
              <td>
                <button type='button' className={styles.button} onClick={() => handleDownload(template)}>
                  다운로드
                </button>
                <button type='button' className={styles.button} onClick={() => onOpenMapping(template.id)}>
                  {template.status === 'draft' ? '매칭' : '매칭 보기'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
