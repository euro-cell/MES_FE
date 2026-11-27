import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import styles from '../../../../styles/project/worklog-settings/WorklogSettings.module.css';
import { createField, updateField } from '../../../../api/project/worklogSettings';
import { getErrorMessage } from '../../../../api/errorHandler';
import { FIELD_TYPE_LABELS, type FieldType, type WorklogField, type WorklogFieldGroup } from '../worklogSettingsTypes';
import Modal from './Modal';

interface FieldFormModalProps {
  processCode: string;
  /** null이면 추가 */
  field: WorklogField | null;
  groups: WorklogFieldGroup[];
  sections: string[];
  onSaved: () => void;
  onClose: () => void;
}

export default function FieldFormModal({ processCode, field, groups, sections, onSaved, onClose }: FieldFormModalProps) {
  const [key, setKey] = useState(field?.key ?? '');
  const [label, setLabel] = useState(field?.label ?? '');
  const [type, setType] = useState<FieldType>(field?.type ?? 'text');
  const [unit, setUnit] = useState(field?.unit ?? '');
  const [section, setSection] = useState(field?.section ?? '');
  const [required, setRequired] = useState(field?.required ?? false);
  const [options, setOptions] = useState(field?.options?.join('\n') ?? '');
  const [groupKey, setGroupKey] = useState(field?.groupKey ?? '');
  const isSystem = field?.isSystem ?? false;

  const mutation = useMutation({
    mutationFn: () => {
      if (isSystem) return updateField(processCode, field!.key, { label: label.trim() });

      const attributes = {
        label: label.trim(),
        type,
        unit: unit.trim() || null,
        section: section.trim() || null,
        required,
        options:
          type === 'select'
            ? options
                .split('\n')
                .map(o => o.trim())
                .filter(Boolean)
            : null,
      };
      return field
        ? updateField(processCode, field.key, attributes)
        : createField(processCode, { ...attributes, key: key.trim(), groupKey: groupKey || null });
    },
    onSuccess: () => {
      toast.success('필드를 저장했습니다.');
      onSaved();
    },
    onError: error => toast.error(getErrorMessage(error, '필드 저장에 실패했습니다.')),
  });

  return (
    <Modal title={field ? '필드 수정' : '필드 추가'} isSaving={mutation.isPending} onSubmit={() => mutation.mutate()} onClose={onClose}>
      {isSystem && <p className={styles.hint}>시스템 필드는 이름만 변경할 수 있습니다.</p>}
      <label className={styles.formRow}>
        key
        <input
          value={key}
          onChange={e => setKey(e.target.value)}
          readOnly={!!field}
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
        타입
        <select value={type} onChange={e => setType(e.target.value as FieldType)} disabled={isSystem}>
          {Object.entries(FIELD_TYPE_LABELS).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      </label>
      {type === 'select' && !isSystem && (
        <label className={styles.formRow}>
          선택 항목
          <textarea value={options} onChange={e => setOptions(e.target.value)} rows={4} placeholder='한 줄에 하나씩' required />
        </label>
      )}
      <label className={styles.formRow}>
        단위
        <input value={unit} onChange={e => setUnit(e.target.value)} maxLength={20} disabled={isSystem} />
      </label>
      <label className={styles.formRow}>
        섹션
        <input value={section} onChange={e => setSection(e.target.value)} maxLength={100} disabled={isSystem} list='worklog-sections' />
        <datalist id='worklog-sections'>
          {sections.map(s => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </label>
      <label className={styles.formRow}>
        반복 블록
        <select value={groupKey} onChange={e => setGroupKey(e.target.value)} disabled={!!field}>
          <option value=''>없음</option>
          {groups.map(g => (
            <option key={g.key} value={g.key}>
              {g.label} ({g.key})
            </option>
          ))}
        </select>
      </label>
      <label className={styles.checkRow}>
        <input type='checkbox' checked={required} onChange={e => setRequired(e.target.checked)} disabled={isSystem} />
        필수 입력
      </label>
    </Modal>
  );
}
