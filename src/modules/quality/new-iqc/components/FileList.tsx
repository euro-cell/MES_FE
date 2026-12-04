import styles from '../../../../styles/quality/new-iqc/NewIQCPage.module.css';
import type { IQCExcelFile } from '../NewIQCTypes';

interface FileListProps {
  files: IQCExcelFile[];
  selectedId: number | undefined;
  deleting: boolean;
  onSelect: (fileId: number) => void;
  onDelete: (file: IQCExcelFile) => void;
}

const formatSize = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)}MB`;

export default function FileList({ files, selectedId, deleting, onSelect, onDelete }: FileListProps) {
  return (
    <div className={styles.fileList}>
      <table className={styles.fileTable}>
        <thead>
          <tr>
            <th>파일명</th>
            <th>크기</th>
            <th>작성자</th>
            <th>작성일</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {files.map((file) => (
            <tr key={file.id} className={file.id === selectedId ? styles.selected : undefined}>
              <td>
                <button type='button' className={styles.fileName} onClick={() => onSelect(file.id)}>
                  {file.fileName}
                </button>
              </td>
              <td>{formatSize(file.fileSize)}</td>
              <td>{file.uploadedBy ?? '-'}</td>
              <td>{new Date(file.uploadedAt).toLocaleDateString('ko-KR')}</td>
              <td>
                <button
                  type='button'
                  className={styles.deleteButton}
                  disabled={deleting}
                  onClick={() => onDelete(file)}
                >
                  삭제
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
