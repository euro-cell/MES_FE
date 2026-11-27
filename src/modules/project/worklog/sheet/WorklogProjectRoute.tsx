import { lazy } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import SubmenuBar from '../../../../components/SubmenuBar';
import styles from '../../../../styles/project/worklog/WorklogPage.module.css';
import { useProjectProcesses } from './queries';
import { getCategoryTitle, getSheetCategory, getSheetListPath } from './processMenu';
import SheetList from './SheetList';

const WorklogPage = lazy(() => import('../WorklogPage'));

/** 새 작업일지 구조를 사용하는 전지 형태 */
const SHEET_FORM_FACTOR = '원통형';

const emptyStyle = { textAlign: 'center', padding: '40px', color: '#64748b' } as const;

/** 프로젝트 타입에 따른 분기: 원통형이고 작업일지 공정이 있으면 새 화면, 그 외는 기존 화면 */
export default function WorklogProjectRoute() {
  const projectId = Number(useParams<{ projectId: string }>().projectId);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { data, isLoading } = useProjectProcesses(projectId);

  if (isLoading) return <p>데이터를 불러오는 중...</p>;
  // 조회에 실패해도 기존 화면을 보여준다.
  if (!data || data.formFactor !== SHEET_FORM_FACTOR || data.processes.length === 0) return <WorklogPage />;

  const category = searchParams.get('category');
  const process = data.processes.find(p => p.code === searchParams.get('process'));
  const categoryMenus = [...new Set(data.processes.map(p => getSheetCategory(p.code)))].map(id => ({
    title: getCategoryTitle(id),
    path: `/project/log/${projectId}?category=${id}`,
  }));
  const processMenus = data.processes
    .filter(p => getSheetCategory(p.code) === category)
    .map(p => ({ title: p.name, path: getSheetListPath(projectId, p.code) }));

  return (
    <div>
      <div className={styles.projectHeader}>
        <h2>프로젝트: {data.projectName}</h2>
        <button className={styles.backButton} onClick={() => navigate('/project/log')}>
          ← 프로젝트 목록으로
        </button>
      </div>

      <SubmenuBar menus={categoryMenus} />
      {category && <SubmenuBar menus={processMenus} />}

      <div style={{ marginTop: '5px' }}>
        {process && <SheetList key={process.code} projectId={projectId} process={process} />}
        {!category && <div style={emptyStyle}>공정 카테고리를 선택하세요.</div>}
        {category && !process && <div style={emptyStyle}>공정을 선택하면 작업일지 목록이 표시됩니다.</div>}
      </div>
    </div>
  );
}
