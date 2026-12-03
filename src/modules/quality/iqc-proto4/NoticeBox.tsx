import { useState } from 'react';

interface NoticeBoxProps {
  /** 상자에 크게 보이는 이름(파일 이름 등) */
  name: string;
  /** 표시할 수 없는 이유를 줄인 말 */
  label: string;
  message: string;
  /** Excel에서 고치는 절차 */
  steps: string[];
}

/** 화면에 표시하거나 열 수 없는 개체 자리의 안내 상자. 누르면 문서에서 고치는 방법을 보여 준다. */
export default function NoticeBox({ name, label, message, steps }: NoticeBoxProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div
        title={`${name} - ${label}. 클릭하면 고치는 방법을 봅니다.`}
        role='button'
        onClick={() => setOpen((v) => !v)}
        style={{
          width: '100%',
          height: '100%',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 2,
          padding: '0 4px',
          overflow: 'hidden',
          border: '1px dashed #d48806',
          background: '#fffbe6',
          fontSize: 11,
          lineHeight: 1.3,
          textAlign: 'center',
          color: '#262626',
          cursor: 'pointer',
        }}
      >
        <span style={{ whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>{name}</span>
        <span style={{ fontWeight: 700, color: '#ad6800' }}>{label}</span>
      </div>
      {open && (
        <div
          style={{
            position: 'absolute',
            // 큰 상자 아래에 두면 화면 밖으로 밀리므로 상자 위쪽에 겹쳐 띄운다.
            top: 8,
            left: 8,
            zIndex: 10,
            width: 340,
            padding: '10px 12px',
            border: '1px solid #d48806',
            background: '#fff',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
            fontSize: 12,
            lineHeight: 1.6,
            color: '#262626',
            textAlign: 'left',
          }}
        >
          <div style={{ fontWeight: 700, wordBreak: 'break-all' }}>{name}</div>
          <div>{message}</div>
          <ol style={{ margin: '6px 0', paddingLeft: 18 }}>
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <button type='button' onClick={() => setOpen(false)}>
            닫기
          </button>
        </div>
      )}
    </>
  );
}
