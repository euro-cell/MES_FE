import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { QRCodeSVG } from 'qrcode.react';
import toast from 'react-hot-toast';
import type { ElectrodeMaterial } from '../stock/material/electrode/types';
import { PROCESS_API, type QrProcess } from './qrTestApi';
import styles from '../../styles/qr-test/qrTest.module.css';

export default function LabelPage() {
  const [process, setProcess] = useState<QrProcess>('electrode');
  const [materials, setMaterials] = useState<ElectrodeMaterial[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [baseUrl, setBaseUrl] = useState(window.location.origin);

  useEffect(() => {
    let ignore = false;
    PROCESS_API[process]
      .list()
      .then(data => !ignore && setMaterials(data))
      .catch(() => toast.error('자재 목록 조회에 실패했습니다.'));
    return () => {
      ignore = true;
    };
  }, [process]);

  const changeProcess = (next: QrProcess) => {
    setProcess(next);
    setMaterials([]);
    setSelected([]);
  };

  const toggle = (id: number) =>
    setSelected(prev => (prev.includes(id) ? prev.filter(v => v !== id) : [...prev, id]));

  const labels = materials.filter(m => selected.includes(m.id));
  const urlOf = (id: number) => `${baseUrl.replace(/\/+$/, '')}/barcode/${id}`;
  const isLocalOnly = /\/\/(localhost|127\.0\.0\.1)/.test(baseUrl);

  const sheet = (
    <div className={styles.sheet}>
      {labels.map(m => (
        <div key={m.id} className={styles.label}>
          <QRCodeSVG value={urlOf(m.id)} size={112} level='M' marginSize={2} />
          <div>
            <strong>{m.name}</strong>
            <div>{m.type}</div>
            <div>Lot {m.lotNo || '-'}</div>
            <div>
              {PROCESS_API[process].label} #{m.id}
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className={styles.page}>
      <div>
        <h2>자재 QR 라벨 (테스트)</h2>
        <label className={styles.field}>
          QR에 넣을 MES 주소
          <input value={baseUrl} onChange={e => setBaseUrl(e.target.value)} />
        </label>
        {isLocalOnly && (
          <p className={styles.warning}>
            localhost 주소는 휴대폰에서 열 수 없습니다. 이 PC의 사내망 IP 주소로 바꿔 주세요.
          </p>
        )}
        <div className={styles.buttons}>
          {(Object.keys(PROCESS_API) as QrProcess[]).map(key => (
            <button key={key} className={key === process ? styles.active : ''} onClick={() => changeProcess(key)}>
              {PROCESS_API[key].label}
            </button>
          ))}
          <button disabled={labels.length === 0} onClick={() => window.print()}>
            선택 라벨 인쇄 ({labels.length})
          </button>
        </div>
        <ul className={styles.list}>
          {materials.map(m => (
            <li key={m.id}>
              <label>
                <input type='checkbox' checked={selected.includes(m.id)} onChange={() => toggle(m.id)} />
                {m.name} / {m.type} / Lot {m.lotNo || '-'}
              </label>
            </li>
          ))}
        </ul>
      </div>

      {sheet}
      {/* 레이아웃의 높이/스크롤 제한을 받지 않도록 인쇄용 사본은 body에 직접 렌더링한다 */}
      {createPortal(<div className={styles.printArea}>{sheet}</div>, document.body)}
    </div>
  );
}
