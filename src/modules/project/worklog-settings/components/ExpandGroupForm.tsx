import { useState, type FormEvent } from 'react';
import styles from '../../../../styles/project/worklog-settings/WorklogSettings.module.css';
import type { WorklogFieldGroup } from '../worklogSettingsTypes';

interface ExpandGroupFormProps {
  groups: WorklogFieldGroup[];
  disabled: boolean;
  onExpand: (groupKey: string, repeatCount: number, rowOffset: number) => void;
}

export default function ExpandGroupForm({ groups, disabled, onExpand }: ExpandGroupFormProps) {
  const [groupKey, setGroupKey] = useState(groups[0].key);
  /** 빈 값이면 최대 반복 횟수 */
  const [repeatCount, setRepeatCount] = useState('');
  const [rowOffset, setRowOffset] = useState('1');
  const group = groups.find(g => g.key === groupKey) ?? groups[0];

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onExpand(group.key, Number(repeatCount || group.maxCount), Number(rowOffset));
  };

  return (
    <form className={styles.expandForm} onSubmit={handleSubmit}>
      <strong>반복 확장</strong>
      <label className={styles.formRow}>
        블록
        <select
          value={group.key}
          onChange={e => {
            setGroupKey(e.target.value);
            setRepeatCount('');
          }}
        >
          {groups.map(g => (
            <option key={g.key} value={g.key}>
              {g.label}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.formRow}>
        횟수
        <input
          type='number'
          min={1}
          max={group.maxCount}
          value={repeatCount}
          placeholder={String(group.maxCount)}
          onChange={e => setRepeatCount(e.target.value)}
        />
      </label>
      <label className={styles.formRow}>
        행 간격
        <input type='number' min={1} max={1000} required value={rowOffset} onChange={e => setRowOffset(e.target.value)} />
      </label>
      <button type='submit' className={styles.button} disabled={disabled}>
        반복 확장
      </button>
    </form>
  );
}
