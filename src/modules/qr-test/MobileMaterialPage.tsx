import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { isAxiosError } from 'axios';
import toast from 'react-hot-toast';
import type { ElectrodeMaterial, ElectrodeMaterialInput } from '../stock/material/electrode/types';
import { findMaterialById, PROCESS_API, type QrProcess } from './qrTestApi';
import styles from '../../styles/qr-test/qrTest.module.css';

const TEXT_FIELDS = [
  ['category', '자재 분류'],
  ['type', '자재 종류'],
  ['name', '제품명'],
  ['spec', '스펙'],
  ['lotNo', 'Lot No.'],
  ['company', '제조/공급처'],
  ['unit', '단위'],
  ['note', '비고'],
] as const;

const toForm = (m: ElectrodeMaterial): ElectrodeMaterialInput => ({
  process: m.process,
  category: m.category,
  type: m.type,
  purpose: m.purpose,
  name: m.name,
  spec: m.spec || '',
  lotNo: m.lotNo || '',
  company: m.company || '',
  origin: m.origin,
  unit: m.unit,
  price: Number(m.price || 0),
  note: m.note || '',
  stock: Number(m.stock || 0),
});

const errorMessage = (error: unknown, fallback: string) =>
  (isAxiosError(error) && error.response?.data?.message) || fallback;

export default function MobileMaterialPage() {
  const { id } = useParams();
  const materialId = Number(id);

  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [process, setProcess] = useState<QrProcess | null>(null);
  const [material, setMaterial] = useState<ElectrodeMaterial | null>(null);
  const [form, setForm] = useState<ElectrodeMaterialInput | null>(null);
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const api = process ? PROCESS_API[process] : null;

  useEffect(() => {
    let ignore = false;
    findMaterialById(materialId)
      .then(found => {
        if (ignore) return;
        setProcess(found?.process ?? null);
        setMaterial(found?.material ?? null);
        setStatus(found ? 'ready' : 'missing');
      })
      .catch(() => !ignore && setStatus('error'));
    return () => {
      ignore = true;
    };
  }, [materialId, reloadKey]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!api || !form) return;
    setSaving(true);
    try {
      await api.update(materialId, form);
      toast.success('수정했습니다.');
      setForm(null);
      setReloadKey(k => k + 1);
    } catch (error) {
      toast.error(errorMessage(error, '수정에 실패했습니다.'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!api || !material) return;
    if (!window.confirm(`${material.name} (Lot ${material.lotNo || '-'}) 자재를 삭제할까요?`)) return;
    setSaving(true);
    try {
      await api.remove(materialId);
      toast.success('삭제했습니다.');
      setStatus('missing');
    } catch (error) {
      toast.error(errorMessage(error, '삭제에 실패했습니다.'));
    } finally {
      setSaving(false);
    }
  };

  if (status === 'loading') return <div className={styles.mobile}>불러오는 중...</div>;
  if (status === 'error') return <div className={styles.mobile}>자재 조회에 실패했습니다.</div>;
  if (status === 'missing' || !material || !api) {
    return <div className={styles.mobile}>삭제되었거나 존재하지 않는 자재입니다.</div>;
  }

  return (
    <div className={styles.mobile}>
      <h2>
        {api.label} 자재 #{material.id}
      </h2>

      {form ? (
        <form onSubmit={save}>
          {TEXT_FIELDS.map(([key, label]) => (
            <label key={key} className={styles.field}>
              {label}
              <input
                value={form[key] ?? ''}
                required={['category', 'type', 'name', 'unit'].includes(key)}
                onChange={e => setForm({ ...form, [key]: e.target.value })}
              />
            </label>
          ))}
          <label className={styles.field}>
            재고
            <input
              type='number'
              step='0.01'
              inputMode='decimal'
              value={form.stock}
              onChange={e => setForm({ ...form, stock: Number(e.target.value) })}
            />
          </label>
          <div className={styles.buttons}>
            <button type='submit' disabled={saving}>
              저장
            </button>
            <button type='button' disabled={saving} onClick={() => setForm(null)}>
              취소
            </button>
          </div>
        </form>
      ) : (
        <>
          <dl className={styles.detail}>
            {[...TEXT_FIELDS, ['stock', '재고'] as const].map(([key, label]) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd>{material[key] ?? '-'}</dd>
              </div>
            ))}
          </dl>
          <div className={styles.buttons}>
            <button onClick={() => setForm(toForm(material))}>수정</button>
            <button className={styles.danger} disabled={saving} onClick={remove}>
              삭제
            </button>
          </div>
        </>
      )}
    </div>
  );
}
