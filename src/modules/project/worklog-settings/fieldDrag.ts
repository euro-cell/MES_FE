/** 필드 목록에서 미리보기 칸으로 끌어다 놓을 때 주고받는 값 */
const TYPE = 'application/x-worklog-field';

export interface DraggedField {
  key: string;
  repeatIndex: number | null;
}

export function writeDraggedField(data: DataTransfer, field: DraggedField) {
  data.setData(TYPE, JSON.stringify(field));
  data.effectAllowed = 'copy';
}

/** 놓기 전(dragover)에는 값을 읽을 수 없어 종류만 확인한다. */
export const isFieldDrag = (data: DataTransfer) => data.types.includes(TYPE);

export function readDraggedField(data: DataTransfer): DraggedField | null {
  const text = data.getData(TYPE);
  return text ? JSON.parse(text) : null;
}
