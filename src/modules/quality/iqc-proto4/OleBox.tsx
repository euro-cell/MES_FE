import NoticeBox from './NoticeBox';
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

const EMBED_STEPS = [
  '기존 연결 개체를 삭제합니다.',
  '[삽입] 탭 > [텍스트] > [개체]를 누릅니다.',
  '[파일로부터 만들기] 탭에서 [찾아보기]로 파일을 선택합니다.',
  '[파일에 연결]은 체크하지 않고, [아이콘으로 표시]를 체크합니다.',
  '[확인]을 누르고 저장한 뒤 다시 업로드합니다.',
];

/**
 * OLE 개체. 첨부 파일이 있으면 파일 이름표를 눌러 열거나 내려받는다.
 * 그 밖에는 미리보기 그림을 브라우저가 그릴 수 있으면 그림으로, 아니면 이름표 상자로 표시한다.
 */
export default function OleBox({ ole, image }: { ole: Proto4Ole; image: string | undefined }) {
  const { file } = ole;
  if (ole.linkName && !file) {
    return (
      <NoticeBox
        name={ole.linkName}
        label='연결 파일(문서에 미포함)'
        message='이 파일은 연결만 되어 있어 여기서 열 수 없습니다. Excel에서 아래처럼 다시 넣어 주세요.'
        steps={EMBED_STEPS}
      />
    );
  }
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
