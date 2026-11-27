import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import styles from '../../../../styles/project/worklog-settings/WorklogSettings.module.css';
import { createFieldGroup, updateFieldGroup } from '../../../../api/project/worklogSettings';
import { getErrorMessage } from '../../../../api/errorHandler';
import { worklogSettingsKeys } from '../queries';
import type { WorklogFieldGroup } from '../worklogSettingsTypes';
import Modal from './Modal';

interface GroupFormModalProps {
  processCode: string;
  group: WorklogFieldGroup | null;
  onClose: () => void;
}

function GroupFormModal({ processCode, group, onClose }: GroupFormModalProps) {
  const queryClient = useQueryClient();
  const [key, setKey] = useState(group?.key ?? '');
  const [label, setLabel] = useState(group?.label ?? '');
  const [maxCount, setMaxCount] = useState(String(group?.maxCount ?? 5));

  const mutation = useMutation({
    mutationFn: () => {
      const attributes = { label: label.trim(), maxCount: Number(maxCount) };
      return group
        ? updateFieldGroup(processCode, group.key, attributes)
        : createFieldGroup(processCode, { ...attributes, key: key.trim() });
    },
    onSuccess: () => {
      toast.success('반복 블록을 저장했습니다.');
      queryClient.invalidateQueries({ queryKey: worklogSettingsKeys.groups(processCode) });
      onClose();
    },
    onError: error => toast.error(getErrorMessage(error, '반복 블록 저장에 실패했습니다.')),
  });

  return (
    <Modal
      title={group ? '반복 블록 수정' : '반복 블록 추가'}
      isSaving={mutation.isPending}
      onSubmit={() => mutation.mutate()}
      onClose={onClose}
    >
      <label className={styles.formRow}>
        key
        <input
          value={key}
          onChange={e => setKey(e.target.value)}
          readOnly={!!group}
          required
          maxLength={50}
          pattern='[a-zA-Z][a-zA-Z0-9_]*'
          title='영문으로 시작하고 영문, 숫자, _만 사용할 수 있습니다.'
        />
      </label>
      <label className={styles.formRow}>
        이름
        <input value={label} onChange={e => setLabel(e.target.value)} required maxLength={100} />
      </label>
      <label className={styles.formRow}>
        최대 반복
        <input type='number' value={maxCount} onChange={e => setMaxCount(e.target.value)} required min={1} max={100} />
      </label>
    </Modal>
  );
}

export default function GroupSection({ processCode, groups }: { processCode: string; groups: WorklogFieldGroup[] }) {
  /** undefined: 닫힘, null: 추가 */
  const [editing, setEditing] = useState<WorklogFieldGroup | null | undefined>(undefined);

  return (
    <section className={styles.section}>
      <div className={styles.sectionHeader}>
        <h4>반복 블록</h4>
        <button type='button' className={styles.button} onClick={() => setEditing(null)}>
          + 반복 블록
        </button>
      </div>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>이름</th>
            <th>key</th>
            <th>최대 반복</th>
            <th>관리</th>
          </tr>
        </thead>
        <tbody>
          {groups.length === 0 && (
            <tr>
              <td colSpan={4}>등록된 반복 블록이 없습니다.</td>
            </tr>
          )}
          {groups.map(group => (
            <tr key={group.key}>
              <td>{group.label}</td>
              <td>{group.key}</td>
              <td>{group.maxCount}</td>
              <td>
                <button type='button' className={styles.button} onClick={() => setEditing(group)}>
                  수정
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {editing !== undefined && <GroupFormModal processCode={processCode} group={editing} onClose={() => setEditing(undefined)} />}
    </section>
  );
}
