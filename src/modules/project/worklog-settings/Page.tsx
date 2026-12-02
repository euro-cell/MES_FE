import { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import styles from '../../../styles/project/worklog-settings/WorklogSettings.module.css';
import { getErrorMessage } from '../../../api/errorHandler';
import { useWorklogProcesses } from './queries';
import FieldTab from './components/FieldTab';
import TemplateTab from './components/TemplateTab';
import MappingTab from './components/MappingTab';

const TABS = [
  { id: 'fields', title: '필드 관리' },
  { id: 'templates', title: '양식 버전' },
  { id: 'mapping', title: '매칭' },
];

export default function WorklogSettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: processes, isLoading, error } = useWorklogProcesses();
  const dirtyRef = useRef(false);
  const navigate = useNavigate();

  // 새로고침이나 창 닫기로 저장하지 않은 매칭이 사라지지 않게 한다.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirtyRef.current) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  if (isLoading) return <div className={styles.page}>불러오는 중...</div>;
  if (!processes?.length) {
    return <div className={styles.page}>{error ? getErrorMessage(error) : '등록된 공정이 없습니다.'}</div>;
  }

  const processCode = processes.find(p => p.code === searchParams.get('process'))?.code ?? processes[0].code;
  const tab = TABS.find(t => t.id === searchParams.get('tab'))?.id ?? TABS[0].id;
  const templateId = Number(searchParams.get('templateId')) || null;

  const confirmLeave = () => !dirtyRef.current || window.confirm('저장하지 않은 매칭이 있습니다. 이동할까요?');

  const move = (next: { process?: string; tab?: string; templateId?: number | null }) => {
    if (!confirmLeave()) return;
    dirtyRef.current = false;

    const nextProcess = next.process ?? processCode;
    const nextTemplate = next.templateId !== undefined ? next.templateId : nextProcess === processCode ? templateId : null;
    setSearchParams({
      process: nextProcess,
      tab: next.tab ?? tab,
      ...(nextTemplate ? { templateId: String(nextTemplate) } : {}),
    });
  };

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h3>작업일지 설정</h3>
        <label>
          공정{' '}
          <select value={processCode} onChange={e => move({ process: e.target.value })}>
            {processes.map(p => (
              <option key={p.code} value={p.code}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type='button'
          className={styles.backButton}
          onClick={() => confirmLeave() && navigate('/project/log')}
        >
          ← 작업 일지
        </button>
      </div>

      <div className={styles.tabs}>
        {TABS.map(t => (
          <button
            key={t.id}
            type='button'
            className={`${styles.tab} ${t.id === tab ? styles.activeTab : ''}`}
            onClick={() => t.id !== tab && move({ tab: t.id })}
          >
            {t.title}
          </button>
        ))}
      </div>

      {tab === 'fields' && <FieldTab key={processCode} processCode={processCode} />}
      {tab === 'templates' && (
        <TemplateTab key={processCode} processCode={processCode} onOpenMapping={id => move({ tab: 'mapping', templateId: id })} />
      )}
      {tab === 'mapping' && (
        <MappingTab
          key={processCode}
          processCode={processCode}
          templateId={templateId}
          onSelectTemplate={id => move({ templateId: id })}
          onDirtyChange={dirty => {
            dirtyRef.current = dirty;
          }}
        />
      )}
    </div>
  );
}
