import { useState } from 'react';
import { uploadIQCProto4Xlsx } from '../../../api/quality/IQCProto4Service';
import { getErrorMessage } from '../../../api/errorHandler';
import SheetGrid from './SheetGrid';
import type { Proto4Workbook } from './types';

/**
 * Univer 없이 xlsx를 직접 파싱해 렌더링하는 실험 화면(4단계: OLE).
 * 백엔드(ExcelJS)가 셀 값/폰트/배경/테두리/숫자 서식/병합/행열 크기와 테마 폰트 매핑을
 * 처리해 JSON으로 내려주고, 이 화면은 그것을 HTML 테이블로 그린다.
 * 이미지, 차트, 도형, OLE 개체는 시트 좌표(px)로 절대 배치한다.
 * 개체 포장기로 첨부한 파일은 이름표를 눌러 열고, 그 밖의 OLE 개체는 이름표만 표시한다.
 *
 * 백엔드: POST /quality/iqc-proto4/upload (multipart, xlsx) -> { workbook, fileName }
 */
export default function IQCProto4Index() {
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [fileName, setFileName] = useState('');
  const [workbook, setWorkbook] = useState<Proto4Workbook | null>(null);
  const [activeSheet, setActiveSheet] = useState(0);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setStatus('loading');
    setErrorMsg('');

    try {
      const result = await uploadIQCProto4Xlsx(file);
      const firstVisible = result.workbook.sheets.findIndex((s) => !s.hidden);
      setWorkbook(result.workbook);
      setActiveSheet(Math.max(firstVisible, 0));
      setFileName(result.fileName);
      setStatus('ready');
    } catch (err) {
      console.error('IQC Proto4 xlsx 업로드/파싱 실패:', err);
      setErrorMsg(getErrorMessage(err, 'xlsx 파싱에 실패했습니다.'));
      setStatus('error');
    }
  };

  const visibleSheets =
    workbook?.sheets.map((sheet, index) => ({ sheet, index })).filter(({ sheet }) => !sheet.hidden) ?? [];
  const current = workbook?.sheets[activeSheet];

  return (
    <div style={{ padding: 16 }}>
      <h2>IQC 프로토타입4 (Univer 없이 직접 파싱, 4단계: OLE)</h2>
      <p style={{ color: '#666', fontSize: 13 }}>
        실제 서비스 메뉴가 아닙니다. 라이선스 의존 없이 백엔드(ExcelJS)가 xlsx를 파싱하고 브라우저가 HTML 테이블로 직접
        그립니다. 첨부 파일(OLE)은 이름표를 누르면 열립니다.
      </p>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}>
        <input type='file' accept='.xlsx' onChange={handleFileChange} disabled={status === 'loading'} />
        {fileName && status === 'ready' && (
          <span style={{ color: '#888', fontSize: 12 }}>현재 표시 중: {fileName}</span>
        )}
      </div>

      {status === 'loading' && <p>업로드 및 파싱 중...</p>}
      {status === 'error' && <p style={{ color: 'crimson' }}>오류: {errorMsg}</p>}

      {status === 'ready' && workbook && current ? (
        <div style={{ border: '1px solid #ddd' }}>
          <div style={{ display: 'flex', gap: 4, padding: 6, borderBottom: '1px solid #ddd', background: '#f7f7f7' }}>
            {visibleSheets.map(({ sheet, index }) => (
              <button
                key={index}
                type='button'
                onClick={() => setActiveSheet(index)}
                style={{
                  padding: '4px 10px',
                  border: '1px solid #ccc',
                  background: index === activeSheet ? '#fff' : '#eee',
                  fontWeight: index === activeSheet ? 700 : 400,
                  cursor: 'pointer',
                }}
              >
                {sheet.name}
              </button>
            ))}
          </div>
          <div style={{ height: '75vh', overflow: 'auto', background: '#fff' }}>
            <SheetGrid sheet={current} styles={workbook.styles} images={workbook.images} />
          </div>
        </div>
      ) : (
        status !== 'loading' && (
          <div
            style={{
              width: '100%',
              height: '60vh',
              border: '1px dashed #ddd',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#999',
            }}
          >
            xlsx 파일을 업로드하세요
          </div>
        )
      )}
    </div>
  );
}
