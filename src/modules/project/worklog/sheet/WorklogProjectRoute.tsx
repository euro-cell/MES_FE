import { lazy } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import SubmenuBar from '../../../../components/SubmenuBar';
import styles from '../../../../styles/project/worklog/WorklogPage.module.css';
import { useProjectProcesses } from './queries';
import {
  LEGACY_PROCESS_BY_CODE,
  LEGACY_PROCESS_BY_ITEM,
  getCategoryTitle,
  getSheetCategory,
  getSheetListPath,
} from './processMenu';
import { getProcessById } from '../processConfig';
import type { ProjectProcess } from './sheetTypes';
import SheetList from './SheetList';
import WorklogList from '../WorklogList';

const WorklogPage = lazy(() => import('../WorklogPage'));

/** 새 작업일지 구조를 사용하는 전지 형태 */
const SHEET_FORM_FACTOR = '원통형';

const emptyStyle = { textAlign: 'center', padding: '40px', color: '#64748b' } as const;

/** 공정 메뉴 한 칸. 새 작업일지 공정이거나, 작업일지 공정을 선택하지 않은 항목에 연결한 기존 작업일지 공정 */
type MenuEntry = { id: string; title: string; category: string; order: number; sheet?: ProjectProcess; legacyId?: string };

/** 프로젝트 타입에 따른 분기: 원통형이고 작업일지 공정이 있으면 새 화면, 그 외는 기존 화면 */
export default function WorklogProjectRoute() {
  const projectId = Number(useParams<{ projectId: string }>().projectId);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { data, isLoading } = useProjectProcesses(projectId);

  if (isLoading) return <p>데이터를 불러오는 중...</p>;
  // 조회에 실패해도 기존 화면을 보여준다.
  if (!data || data.formFactor !== SHEET_FORM_FACTOR || data.processes.length === 0) return <WorklogPage />;

  const entries: MenuEntry[] = data.processes.map(p => ({
    id: p.code,
    title: p.name,
    category: getSheetCategory(p.code),
    order: p.order,
    sheet: p,
    legacyId: LEGACY_PROCESS_BY_CODE[p.code],
  }));
  for (const item of data.unlinkedItems ?? []) {
    const legacy = getProcessById(LEGACY_PROCESS_BY_ITEM[item.name] ?? '');
    if (!legacy || entries.some(e => e.id === legacy.id)) continue;
    entries.push({ id: legacy.id, title: legacy.title, category: legacy.category, order: item.order, legacyId: legacy.id });
  }
  // 공정 템플릿 순서대로 메뉴를 보여준다.
  entries.sort((a, b) => a.order - b.order);

  const listPath = (entry: MenuEntry) =>
    entry.sheet ? getSheetListPath(projectId, entry.id) : `/project/log/${projectId}?category=${entry.category}&process=${entry.id}`;

  const category = searchParams.get('category');
  const processParam = searchParams.get('process');
  // 기존 작업일지 화면은 돌아올 때 process=Binder처럼 대문자 id를 쓴다.
  const entry = entries.find(e => e.id.toLowerCase() === processParam?.toLowerCase());
  if (entry && (entry.id !== processParam || entry.category !== category)) return <Navigate to={listPath(entry)} replace />;

  const categoryMenus = [...new Set(entries.map(e => e.category))].map(id => ({
    title: getCategoryTitle(id),
    path: `/project/log/${projectId}?category=${id}`,
  }));
  const processMenus = entries.filter(e => e.category === category).map(e => ({ title: e.title, path: listPath(e) }));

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
        {entry?.sheet && <SheetList key={entry.id} projectId={projectId} process={entry.sheet} legacyId={entry.legacyId} />}
        {entry && !entry.sheet && entry.legacyId && (
          <WorklogList key={`legacy-${entry.id}`} projectId={projectId} processId={entry.legacyId} processTitle={entry.title} />
        )}
        {!category && <div style={emptyStyle}>공정 카테고리를 선택하세요.</div>}
        {category && !entry && <div style={emptyStyle}>공정을 선택하면 작업일지 목록이 표시됩니다.</div>}
      </div>
    </div>
  );
}
