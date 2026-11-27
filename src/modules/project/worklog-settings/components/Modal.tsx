import type { FormEvent, ReactNode } from 'react';
import styles from '../../../../styles/project/worklog-settings/WorklogSettings.module.css';

interface ModalProps {
  title: string;
  isSaving: boolean;
  onSubmit: () => void;
  onClose: () => void;
  children: ReactNode;
}

export default function Modal({ title, isSaving, onSubmit, onClose, children }: ModalProps) {
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <div className={styles.overlay}>
      <form className={styles.modal} onSubmit={handleSubmit}>
        <h4>{title}</h4>
        {children}
        <div className={styles.modalActions}>
          <button type='button' className={styles.button} onClick={onClose}>
            취소
          </button>
          <button type='submit' className={styles.primaryButton} disabled={isSaving}>
            저장
          </button>
        </div>
      </form>
    </div>
  );
}
