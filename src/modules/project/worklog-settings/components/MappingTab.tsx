import { useState } from 'react';
import { useWorklogTemplates } from '../queries';
import { getErrorMessage } from '../../../../api/errorHandler';
import styles from '../../../../styles/project/worklog-settings/WorklogSettings.module.css';
import MappingEditor from './MappingEditor';

interface MappingTabProps {
  processCode: string;
  templateId: number | null;
  onSelectTemplate: (templateId: number) => void;
  onDirtyChange: (dirty: boolean) => void;
}

export default function MappingTab({ processCode, templateId, onSelectTemplate, onDirtyChange }: MappingTabProps) {
  const { data: templates, isLoading, error } = useWorklogTemplates(processCode);
  /** 처음 고른 버전을 유지해, 목록이 다시 조회돼도 편집 중인 버전이 바뀌지 않게 한다 */
  const [pinnedId, setPinnedId] = useState<number | null>(null);

  if (isLoading) return <p>불러오는 중...</p>;
  if (!templates?.length) {
    return <p>{error ? getErrorMessage(error) : '양식 버전 탭에서 먼저 양식을 업로드해주세요.'}</p>;
  }

  // 지정이 없으면 작성 중인 버전, 그다음 최신 버전
  const template =
    templates.find(t => t.id === (templateId ?? pinnedId)) ?? templates.find(t => t.status === 'draft') ?? templates[0];
  if (template.id !== pinnedId) setPinnedId(template.id);

  return (
    <div>
      <div className={styles.toolbar}>
        <label>
          버전{' '}
          <select value={template.id} onChange={e => onSelectTemplate(Number(e.target.value))}>
            {templates.map(t => (
              <option key={t.id} value={t.id}>
                v{t.version} ({t.status}) {t.originalName}
              </option>
            ))}
          </select>
        </label>
      </div>
      <MappingEditor key={template.id} processCode={processCode} template={template} onDirtyChange={onDirtyChange} />
    </div>
  );
}
