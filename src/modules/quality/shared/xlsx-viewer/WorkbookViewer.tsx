import { useState } from 'react';
import SheetGrid from './SheetGrid';
import type { XlsxWorkbook } from './types';
import styles from '../../../../styles/quality/shared/WorkbookViewer.module.css';

/** 시트 탭과 선택한 시트. 다른 파일을 보여 줄 때는 key를 바꿔 선택 상태를 초기화한다. */
export default function WorkbookViewer({ workbook }: { workbook: XlsxWorkbook }) {
  const [activeSheet, setActiveSheet] = useState(() =>
    Math.max(
      workbook.sheets.findIndex((sheet) => !sheet.hidden),
      0,
    ),
  );
  const visibleSheets = workbook.sheets.map((sheet, index) => ({ sheet, index })).filter(({ sheet }) => !sheet.hidden);
  const current = workbook.sheets[activeSheet];

  return (
    <div className={styles.viewer}>
      <div className={styles.tabs}>
        {visibleSheets.map(({ sheet, index }) => (
          <button
            key={index}
            type='button'
            onClick={() => setActiveSheet(index)}
            className={index === activeSheet ? styles.activeTab : styles.tab}
          >
            {sheet.name}
          </button>
        ))}
      </div>
      {/* 시트마다 스크롤 위치를 새로 시작한다. */}
      <div key={activeSheet} className={styles.sheet}>
        {current && <SheetGrid sheet={current} styles={workbook.styles} images={workbook.images} />}
      </div>
    </div>
  );
}
