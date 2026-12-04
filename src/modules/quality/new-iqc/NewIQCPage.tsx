import { useRef } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { deleteIQCExcelFile, getIQCExcelFiles, uploadIQCExcelFile } from '../../../api/quality/IQCExcelService';
import { getErrorMessage } from '../../../api/errorHandler';
import { useProjects } from '../../../hooks/useProjects';
import styles from '../../../styles/quality/new-iqc/NewIQCPage.module.css';
import type { IQCProject } from '../iqc/IQCTypes';
import ExcelPreview from './components/ExcelPreview';
import FileList from './components/FileList';
import type { IQCExcelFile } from './NewIQCTypes';

const MAX_FILE_SIZE = 50 * 1024 * 1024;

export default function NewIQCPage() {
  const projectId = Number(useParams<{ projectId: string }>().projectId);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  const projects = useProjects();
  const project = (projects.data as IQCProject[] | undefined)?.find((p) => p.id === projectId);
  const filesKey = ['iqcExcelFiles', projectId];
  const files = useQuery({ queryKey: filesKey, queryFn: () => getIQCExcelFiles(projectId) });

  // 선택한 파일이 없으면 가장 최근 파일(목록의 첫 번째)을 보여 준다.
  const requestedId = Number(searchParams.get('file'));
  const selected = files.data?.find((file) => file.id === requestedId) ?? files.data?.[0];
  const select = (fileId: number | null) => setSearchParams(fileId === null ? {} : { file: String(fileId) });

  const upload = useMutation({
    mutationFn: (file: File) => uploadIQCExcelFile(projectId, file),
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: filesKey });
      select(saved.id);
      toast.success('업로드했습니다.');
    },
    onError: (error) => toast.error(getErrorMessage(error, '업로드에 실패했습니다.')),
  });

  const remove = useMutation({
    mutationFn: (file: IQCExcelFile) => deleteIQCExcelFile(file.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: filesKey });
      select(null);
      toast.success('삭제했습니다.');
    },
    onError: (error) => toast.error(getErrorMessage(error, '삭제에 실패했습니다.')),
  });

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // 같은 파일을 다시 골라도 change 이벤트가 나도록 비운다.
    event.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      toast.error('xlsx 파일만 업로드할 수 있습니다.');
    } else if (file.size > MAX_FILE_SIZE) {
      toast.error('50MB 이하 파일만 업로드할 수 있습니다.');
    } else {
      upload.mutate(file);
    }
  };

  const handleDelete = (file: IQCExcelFile) => {
    if (window.confirm(`"${file.fileName}" 파일을 삭제할까요?`)) remove.mutate(file);
  };

  if (projects.isLoading) return <p>데이터를 불러오는 중...</p>;
  if (!project) return <p>프로젝트를 찾을 수 없습니다.</p>;

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h2>프로젝트: {project.name}</h2>
        <div className={styles.actions}>
          <button
            type='button'
            className={styles.uploadButton}
            disabled={upload.isPending}
            onClick={() => inputRef.current?.click()}
          >
            {upload.isPending ? '업로드 중...' : '엑셀 업로드'}
          </button>
          <input ref={inputRef} type='file' accept='.xlsx' hidden onChange={handleFileChange} />
          <button type='button' className={styles.backButton} onClick={() => navigate('/quality/new-iqc')}>
            ← 프로젝트 목록으로
          </button>
        </div>
      </div>

      {files.isLoading && <p>파일 목록을 불러오는 중...</p>}
      {files.isError && (
        <p className={styles.error}>{getErrorMessage(files.error, '파일 목록을 불러오지 못했습니다.')}</p>
      )}
      {files.data?.length === 0 && <p className={styles.empty}>업로드한 IQC 엑셀 파일이 없습니다.</p>}

      {!!files.data?.length && (
        <FileList
          files={files.data}
          selectedId={selected?.id}
          deleting={remove.isPending}
          onSelect={select}
          onDelete={handleDelete}
        />
      )}
      {selected && <ExcelPreview key={selected.id} fileId={selected.id} />}
    </div>
  );
}
