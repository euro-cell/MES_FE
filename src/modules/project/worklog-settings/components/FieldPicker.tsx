import { useState } from 'react';
import styles from '../../../../styles/project/worklog-settings/WorklogSettings.module.css';
import type { Mapping, WorklogField, WorklogFieldGroup } from '../worklogSettingsTypes';
import { writeDraggedField } from '../fieldDrag';

interface FieldPickerProps {
  fields: WorklogField[];
  groups: WorklogFieldGroup[];
  mappings: Mapping[];
  /** 읽기 전용이거나 저장 중이면 매칭할 수 없다 */
  disabled: boolean;
  /** 선택한 칸이 있어야 클릭으로 매칭할 수 있다. 끌어다 놓기는 선택 없이 가능하다. */
  hasSelection: boolean;
  onPick: (field: WorklogField, repeatIndex: number | null) => void;
}

export default function FieldPicker({ fields, groups, mappings, disabled, hasSelection, onPick }: FieldPickerProps) {
  const [keyword, setKeyword] = useState('');
  /** 반복 블록별로 지금 매칭 중인 순번(0부터) */
  const [repeatByGroup, setRepeatByGroup] = useState<Record<string, number>>({});

  const repeatOf = (field: WorklogField) => {
    if (!field.groupKey) return null;
    const max = groups.find(g => g.key === field.groupKey)?.maxCount ?? 1;
    return Math.min(repeatByGroup[field.groupKey] ?? 0, max - 1);
  };
  const cellsOf = (field: WorklogField) =>
    mappings.filter(m => m.fieldKey === field.key && m.repeatIndex === repeatOf(field));

  const search = keyword.trim().toLowerCase();
  const visible = fields
    // 숨김 필드는 이미 매칭된 경우에만 보여준다.
    .filter(f => !f.isHidden || mappings.some(m => m.fieldKey === f.key))
    .filter(f => !search || `${f.label} ${f.key}`.toLowerCase().includes(search))
    .map(field => ({ field, cells: cellsOf(field) }))
    // 미매칭 필드 우선
    .sort((a, b) => Number(a.cells.length > 0) - Number(b.cells.length > 0));

  return (
    <div className={styles.picker}>
      <input
        className={styles.search}
        value={keyword}
        onChange={e => setKeyword(e.target.value)}
        placeholder='필드 이름 또는 key 검색'
      />
      {groups.map(group => (
        <label key={group.key} className={styles.formRow}>
          {group.label}
          <select
            value={repeatByGroup[group.key] ?? 0}
            onChange={e => setRepeatByGroup(prev => ({ ...prev, [group.key]: Number(e.target.value) }))}
          >
            {Array.from({ length: group.maxCount }, (_, i) => (
              <option key={i} value={i}>
                {i + 1}번 블록
              </option>
            ))}
          </select>
        </label>
      ))}
      <ul className={styles.fieldList}>
        {visible.map(({ field, cells }) => (
          <li key={field.key}>
            <button
              type='button'
              disabled={disabled}
              draggable={!disabled}
              onDragStart={e => writeDraggedField(e.dataTransfer, { key: field.key, repeatIndex: repeatOf(field) })}
              aria-disabled={disabled || !hasSelection}
              onClick={() => hasSelection && onPick(field, repeatOf(field))}
            >
              <span>
                {field.label}
                {field.isSystem && <span className={styles.badge}>시스템</span>}
                {field.groupKey && <span className={styles.badge}>{(repeatOf(field) ?? 0) + 1}번</span>}
              </span>
              <span className={cells.length ? styles.cellName : styles.unmapped}>
                {cells.length ? cells.map(c => c.cell).join(', ') : '미매칭'}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
