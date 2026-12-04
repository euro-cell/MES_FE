import { useQuery } from '@tanstack/react-query';
import { getIQCExcelPreview } from '../../../../api/quality/IQCExcelService';
import { getErrorMessage } from '../../../../api/errorHandler';
import styles from '../../../../styles/quality/new-iqc/NewIQCPage.module.css';
import WorkbookViewer from '../../shared/xlsx-viewer/WorkbookViewer';

export default function ExcelPreview({ fileId }: { fileId: number }) {
  const preview = useQuery({
    queryKey: ['iqcExcelPreview', fileId],
    queryFn: () => getIQCExcelPreview(fileId),
    // 올린 파일은 바뀌지 않는다. 변환 결과가 커서 보지 않는 파일은 곧 버린다.
    staleTime: Infinity,
    gcTime: 60 * 1000,
    retry: false,
  });

  if (preview.isLoading) return <p>파일을 여는 중...</p>;
  if (!preview.data) {
    return <p className={styles.error}>{getErrorMessage(preview.error, '파일을 열지 못했습니다.')}</p>;
  }
  return <WorkbookViewer workbook={preview.data.workbook} />;
}
