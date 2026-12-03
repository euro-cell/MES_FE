import { useState } from 'react';
import type { Proto4Ole } from './types';

type OleFile = NonNullable<Proto4Ole['file']>;

function openFile(file: OleFile) {
  const bytes = Uint8Array.from(atob(file.data), (ch) => ch.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: file.mime }));
  if (file.mime === 'application/pdf') {
    window.open(url, '_blank');
  } else {
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    link.click();
  }
  // 새 탭이 주소를 읽을 시간을 준 뒤 해제한다.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** 파일을 담지 않고 연결만 한 개체. 누르면 파일을 문서에 넣는 방법을 보여 준다. */
function LinkedBox({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div
        title={`${name} - 연결 파일(문서에 미포함). 클릭하면 넣는 방법을 봅니다.`}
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
        <span style={{ fontWeight: 700, color: '#ad6800' }}>연결 파일(문서에 미포함)</span>
      </div>
      {open && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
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
          <div>이 파일은 연결만 되어 있어 여기서 열 수 없습니다. Excel에서 아래처럼 다시 넣어 주세요.</div>
          <ol style={{ margin: '6px 0', paddingLeft: 18 }}>
            <li>기존 연결 개체를 삭제합니다.</li>
            <li>[삽입] 탭 &gt; [텍스트] &gt; [개체]를 누릅니다.</li>
            <li>[파일로부터 만들기] 탭에서 [찾아보기]로 파일을 선택합니다.</li>
            <li>[파일에 연결]은 체크하지 않고, [아이콘으로 표시]를 체크합니다.</li>
            <li>[확인]을 누르고 저장한 뒤 다시 업로드합니다.</li>
          </ol>
          <button type='button' onClick={() => setOpen(false)}>
            닫기
          </button>
        </div>
      )}
    </>
  );
}

/**
 * OLE 개체. 첨부 파일이 있으면 파일 이름표를 눌러 열거나 내려받는다.
 * 그 밖에는 미리보기 그림을 브라우저가 그릴 수 있으면 그림으로, 아니면 이름표 상자로 표시한다.
 */
export default function OleBox({ ole, image }: { ole: Proto4Ole; image: string | undefined }) {
  const { file } = ole;
  if (ole.linkName && !file) return <LinkedBox name={ole.linkName} />;
  if (image && !file) {
    return <img src={image} alt={ole.progId} draggable={false} style={{ width: '100%', height: '100%' }} />;
  }
  const label = file?.name ?? ole.progId;
  const badge = file ? (file.name.split('.').pop() ?? 'FILE').toUpperCase() : 'OLE';
  return (
    <div
      title={file ? `${file.name} (클릭하면 열기)` : ole.progId}
      role={file ? 'button' : undefined}
      onClick={file ? () => openFile(file) : undefined}
      style={{
        width: '100%',
        height: '100%',
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: '0 8px',
        overflow: 'hidden',
        border: '1px solid #8c8c8c',
        background: '#f5f5f5',
        fontSize: 12,
        color: '#262626',
        cursor: file ? 'pointer' : 'default',
      }}
    >
      <span style={{ fontWeight: 700, color: file ? '#c62828' : '#595959' }}>{badge}</span>
      <span style={{ whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>{label}</span>
    </div>
  );
}
