import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import styles from '../../../../styles/project/worklog-settings/WorklogSettings.module.css';
import { updateField } from '../../../../api/project/worklogSettings';
import { getErrorMessage } from '../../../../api/errorHandler';
import { useWorklogFieldGroups, useWorklogFields, worklogSettingsKeys } from '../queries';
import { FIELD_TYPE_LABELS, type WorklogField } from '../worklogSettingsTypes';
import FieldFormModal from './FieldFormModal';
import GroupSection from './GroupSection';

const NO_SECTION = '섹션 없음';

export default function FieldTab({ processCode }: { processCode: string }) {
  const queryClient = useQueryClient();
  const fieldsQuery = useWorklogFields(processCode);
  const groupsQuery = useWorklogFieldGroups(processCode);
  /** undefined: 닫힘, null: 추가 */
  const [editing, setEditing] = useState<WorklogField | null | undefined>(undefined);

  const refresh = () => queryClient.invalidateQueries({ queryKey: worklogSettingsKeys.fields(processCode) });

  const patch = useMutation({
    mutationFn: async (changes: { key: string; isHidden?: boolean; displayOrder?: number }[]) => {
      for (const { key, ...input } of changes) await updateField(processCode, key, input);
    },
    onError: error => toast.error(getErrorMessage(error, '필드 변경에 실패했습니다.')),
    onSettled: refresh,
  });

  if (fieldsQuery.isLoading || groupsQuery.isLoading) return <p>불러오는 중...</p>;
  const error = fieldsQuery.error ?? groupsQuery.error;
  if (error) return <p>{getErrorMessage(error)}</p>;

  const fields = fieldsQuery.data ?? [];
  const groups = groupsQuery.data ?? [];
  // 서버가 displayOrder 순으로 주므로 섹션도 첫 필드 순서를 따른다.
  const sections = [...new Set(fields.map(f => f.section || NO_SECTION))];

  /** 시스템 필드는 순서를 바꿀 수 없어 같은 섹션의 일반 필드끼리만 자리를 바꾼다. */
  const handleMove = (movable: WorklogField[], index: number, direction: -1 | 1) => {
    const reordered = [...movable];
    [reordered[index], reordered[index + direction]] = [reordered[index + direction], reordered[index]];

    // 기존 순서 값을 재사용하되, 값이 겹치면 뒤로 밀어 순서를 확정한다.
    let previous = -Infinity;
    const changes = movable
      .map(f => f.displayOrder)
      .map((order, i) => {
        previous = Math.max(order, previous + 1);
        return { key: reordered[i].key, displayOrder: previous, before: reordered[i].displayOrder };
      })
      .filter(c => c.displayOrder !== c.before)
      .map(({ key, displayOrder }) => ({ key, displayOrder }));

    patch.mutate(changes);
  };

  return (
    <div>
      <div className={styles.toolbar}>
        <button type='button' className={styles.primaryButton} onClick={() => setEditing(null)}>
          + 필드 추가
        </button>
      </div>

      {sections.map(section => {
        const sectionFields = fields.filter(f => (f.section || NO_SECTION) === section);
        const movable = sectionFields.filter(f => !f.isSystem);

        return (
          <section key={section} className={styles.section}>
            <div className={styles.sectionHeader}>
              <h4>{section}</h4>
            </div>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th style={{ width: '22%' }}>이름</th>
                  <th style={{ width: '18%' }}>key</th>
                  <th style={{ width: '11%' }}>타입</th>
                  <th style={{ width: '8%' }}>단위</th>
                  <th style={{ width: '7%' }}>필수</th>
                  <th style={{ width: '13%' }}>반복 블록</th>
                  <th style={{ width: '9%' }}>순서</th>
                  <th style={{ width: '12%' }}>관리</th>
                </tr>
              </thead>
              <tbody>
                {sectionFields.map(field => {
                  const index = movable.indexOf(field);
                  return (
                    <tr key={field.key} className={field.isHidden ? styles.hiddenRow : undefined}>
                      <td>
                        {field.label}
                        {field.isSystem && <span className={styles.badge}>🔒 시스템</span>}
                        {field.isHidden && <span className={styles.badge}>숨김</span>}
                      </td>
                      <td>{field.key}</td>
                      <td>{FIELD_TYPE_LABELS[field.type] ?? field.type}</td>
                      <td>{field.unit ?? '-'}</td>
                      <td>{field.required ? '필수' : '-'}</td>
                      <td>{groups.find(g => g.key === field.groupKey)?.label ?? '-'}</td>
                      <td>
                        {!field.isSystem && (
                          <>
                            <button
                              type='button'
                              className={styles.button}
                              aria-label={`${field.label} 위로`}
                              disabled={index === 0 || patch.isPending}
                              onClick={() => handleMove(movable, index, -1)}
                            >
                              ↑
                            </button>
                            <button
                              type='button'
                              className={styles.button}
                              aria-label={`${field.label} 아래로`}
                              disabled={index === movable.length - 1 || patch.isPending}
                              onClick={() => handleMove(movable, index, 1)}
                            >
                              ↓
                            </button>
                          </>
                        )}
                      </td>
                      <td>
                        <button type='button' className={styles.button} onClick={() => setEditing(field)}>
                          수정
                        </button>
                        {!field.isSystem && (
                          <button
                            type='button'
                            className={styles.button}
                            disabled={patch.isPending}
                            onClick={() => patch.mutate([{ key: field.key, isHidden: !field.isHidden }])}
                          >
                            {field.isHidden ? '표시' : '숨김'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        );
      })}

      <GroupSection processCode={processCode} groups={groups} />

      {editing !== undefined && (
        <FieldFormModal
          processCode={processCode}
          field={editing}
          groups={groups}
          sections={sections.filter(s => s !== NO_SECTION)}
          onSaved={() => {
            refresh();
            setEditing(undefined);
          }}
          onClose={() => setEditing(undefined)}
        />
      )}
    </div>
  );
}
