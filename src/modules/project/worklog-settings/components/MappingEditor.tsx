import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import toast from 'react-hot-toast';
import styles from '../../../../styles/project/worklog-settings/WorklogSettings.module.css';
import { activateTemplate, expandGroupMappings, saveMappings } from '../../../../api/project/worklogSettings';
import { getErrorMessage } from '../../../../api/errorHandler';
import {
  useTemplateMappings,
  useTemplatePreview,
  useWorklogFieldGroups,
  useWorklogFields,
  worklogSettingsKeys,
} from '../queries';
import { getMappingProblem, mappingLabel } from '../cellUtils';
import type { Mapping, WorklogField, WorklogTemplate } from '../worklogSettingsTypes';
import SheetPreview from './SheetPreview';
import FieldPicker from './FieldPicker';
import ExpandGroupForm from './ExpandGroupForm';
import type { DraggedField } from '../fieldDrag';

interface MappingEditorProps {
  processCode: string;
  template: WorklogTemplate;
  onDirtyChange: (dirty: boolean) => void;
}

export default function MappingEditor({ processCode, template, onDirtyChange }: MappingEditorProps) {
  const queryClient = useQueryClient();
  const preview = useTemplatePreview(template.id);
  const saved = useTemplateMappings(template.id);
  const fieldsQuery = useWorklogFields(processCode);
  const groupsQuery = useWorklogFieldGroups(processCode);

  /** null이면 저장된 상태 그대로 */
  const [edited, setEdited] = useState<Mapping[] | null>(null);
  const [sheetName, setSheetName] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const readOnly = template.status !== 'draft';

  const change = (next: Mapping[] | null) => {
    setEdited(next);
    setErrors([]);
    onDirtyChange(next !== null);
  };

  const applySaved = (mappings: Mapping[]) => {
    queryClient.setQueryData(worklogSettingsKeys.mappings(template.id), mappings);
    change(null);
  };

  const saveIfEdited = async () => {
    if (edited) applySaved(await saveMappings(template.id, edited));
  };

  const action = useMutation({
    mutationFn: (run: () => Promise<void>) => run(),
    onError: error => {
      const reasons = isAxiosError(error) ? error.response?.data?.errors : undefined;
      if (Array.isArray(reasons)) setErrors(reasons);
      toast.error(getErrorMessage(error, '요청에 실패했습니다.'));
    },
  });

  const queries = [preview, saved, fieldsQuery, groupsQuery];
  if (queries.some(q => q.isLoading)) return <p>불러오는 중...</p>;
  const loadError = queries.find(q => q.error)?.error;
  if (loadError || !preview.data || !saved.data || !fieldsQuery.data || !groupsQuery.data) {
    return <p>{getErrorMessage(loadError, '양식을 불러오지 못했습니다.')}</p>;
  }

  const { sheets } = preview.data;
  const fields = fieldsQuery.data;
  const groups = groupsQuery.data;
  const mappings = edited ?? saved.data;
  const sheet = sheets.find(s => s.name === sheetName) ?? sheets[0];
  const selectedMappings = mappings.filter(m => m.sheet === sheet.name && m.cell === selected);
  const problems = mappings
    .map(mapping => ({ mapping, reason: getMappingProblem(mapping, sheets, fields, groups) }))
    .filter(p => p.reason !== null);

  /** 한 칸에는 필드 하나, 필드(와 반복 순번) 하나는 칸 하나에만 연결한다. */
  const assign = (cell: string, fieldKey: string, repeatIndex: number | null) => {
    const others = mappings.filter(
      m => !(m.sheet === sheet.name && m.cell === cell) && !(m.fieldKey === fieldKey && m.repeatIndex === repeatIndex),
    );
    change([...others, { fieldKey, sheet: sheet.name, cell, repeatIndex }]);
  };

  const handlePick = (field: WorklogField, repeatIndex: number | null) => {
    if (selected) assign(selected, field.key, repeatIndex);
  };

  const handleDropField = (cell: string, { key, repeatIndex }: DraggedField) => {
    assign(cell, key, repeatIndex);
    setSelected(cell);
  };

  const remove = (target: Mapping) => change(mappings.filter(m => m !== target));

  const handleSave = () =>
    action.mutate(async () => {
      await saveIfEdited();
      toast.success('매칭을 저장했습니다.');
    });

  const handleExpand = (groupKey: string, repeatCount: number, rowOffset: number) => {
    const groupKeys = fields.filter(f => f.groupKey === groupKey).map(f => f.key);
    const firstBlock = mappings
      .filter(m => m.repeatIndex === 0 && groupKeys.includes(m.fieldKey))
      .map(({ fieldKey, sheet, cell }) => ({ fieldKey, sheet, cell }));
    if (firstBlock.length === 0) {
      toast.error('1번 블록을 먼저 매칭해주세요.');
      return;
    }
    if (!window.confirm('이 반복 블록의 기존 매칭을 대체하고 바로 저장합니다. 진행할까요?')) return;

    action.mutate(async () => {
      await saveIfEdited();
      applySaved(await expandGroupMappings(template.id, { groupKey, mappings: firstBlock, repeatCount, rowOffset }));
      toast.success('반복 확장을 저장했습니다.');
    });
  };

  const handleActivate = () => {
    if (!window.confirm(`v${template.version} 버전을 활성화할까요? 활성화 후에는 매칭을 수정할 수 없습니다.`)) return;

    action.mutate(async () => {
      setErrors([]);
      await saveIfEdited();
      await activateTemplate(template.id);
      toast.success(`v${template.version} 버전을 활성화했습니다.`);
      await queryClient.invalidateQueries({ queryKey: worklogSettingsKeys.templates(processCode) });
    });
  };

  return (
    <div>
      <div className={styles.toolbar}>
        {readOnly ? (
          <span className={styles.hint}>작성 중(draft)인 버전만 수정할 수 있습니다. 읽기 전용입니다.</span>
        ) : (
          <>
            <button type='button' className={styles.button} disabled={!edited || action.isPending} onClick={handleSave}>
              저장
            </button>
            <button type='button' className={styles.button} disabled={!edited || action.isPending} onClick={() => change(null)}>
              되돌리기
            </button>
            <button type='button' className={styles.primaryButton} disabled={action.isPending} onClick={handleActivate}>
              활성화
            </button>
            {edited && <span className={styles.hint}>저장하지 않은 변경이 있습니다.</span>}
          </>
        )}
      </div>

      {errors.length > 0 && (
        <div className={styles.errorBox} role='alert'>
          <strong>활성화할 수 없습니다.</strong>
          <ul>
            {errors.map(message => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </div>
      )}

      {problems.length > 0 && (
        <div className={styles.errorBox}>
          <strong>이 양식에서 사용할 수 없는 매칭</strong>
          <ul>
            {problems.map(({ mapping, reason }) => (
              <li key={`${mapping.fieldKey}-${mapping.repeatIndex}-${mapping.sheet}-${mapping.cell}`}>
                {mappingLabel(mapping, fields)}: {mapping.sheet}!{mapping.cell} ({reason})
                {!readOnly && (
                  <button type='button' className={styles.button} disabled={action.isPending} onClick={() => remove(mapping)}>
                    해제
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className={styles.mappingLayout}>
        <div className={styles.previewPane}>
          <div className={styles.tabs}>
            {sheets.map(s => (
              <button
                key={s.name}
                type='button'
                className={`${styles.tab} ${s.name === sheet.name ? styles.activeTab : ''}`}
                onClick={() => {
                  setSheetName(s.name);
                  setSelected(null);
                }}
              >
                {s.name}
              </button>
            ))}
          </div>
          <SheetPreview
            sheet={sheet}
            mappings={mappings}
            fields={fields}
            selected={selected}
            onSelect={setSelected}
            onDropField={readOnly || action.isPending ? undefined : handleDropField}
          />
        </div>

        <aside className={styles.sidePane}>
          <div className={styles.selection}>
            <strong>{selected ? `선택한 칸: ${selected}` : '칸을 선택하거나 필드를 칸으로 끌어다 놓으세요.'}</strong>
            {selectedMappings.map(m => (
              <div key={`${m.fieldKey}-${m.repeatIndex}`}>
                {mappingLabel(m, fields)}
                {!readOnly && (
                  <button type='button' className={styles.button} disabled={action.isPending} onClick={() => remove(m)}>
                    해제
                  </button>
                )}
              </div>
            ))}
          </div>
          <FieldPicker
            fields={fields}
            groups={groups}
            mappings={mappings}
            disabled={readOnly || action.isPending}
            hasSelection={!!selected}
            onPick={handlePick}
          />
          {!readOnly && groups.length > 0 && (
            <ExpandGroupForm groups={groups} disabled={action.isPending} onExpand={handleExpand} />
          )}
        </aside>
      </div>
    </div>
  );
}
