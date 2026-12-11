import { useNavigate, useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import styles from '../../../styles/project/plan/PlanRegister.module.css';
import { getProjectPlan, updateProjectPlan } from '../../../api/project/plan';
import type { PlanPayload, ProcessTemplate } from './PlanTypes';
import { getTemplates } from './template/templateApi';
import DateInput from '../../../components/DateInput';
import { getErrorMessage } from '../../../api/errorHandler';

interface ProcessRow {
  group: string;
  name: string;
  type: string | null;
  key: string;
  hasElectrode: boolean;
}

/** 템플릿의 공정 리스트를 테이블 행으로 변환. key는 저장되는 일정의 키다 */
const toRows = (template: ProcessTemplate): ProcessRow[] =>
  template.items
    .slice()
    .sort((a, b) => a.order - b.order)
    .flatMap((item): ProcessRow[] => {
      if (item.types.length === 0) {
        return [
          { group: item.group, name: item.name, type: null, key: `${item.group}_${item.name}`, hasElectrode: false },
        ];
      }
      return item.types.map(
        (type): ProcessRow => ({
          group: item.group,
          name: item.name,
          type,
          key: `${item.group}_${item.name}_${type}`,
          hasElectrode: true,
        }),
      );
    });

export default function PlanEdit() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const projectId = id ? Number(id) : null;
  const [projectName, setProjectName] = useState('');

  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [weekInfo, setWeekInfo] = useState('');
  const [processPlans, setProcessPlans] = useState<Record<string, { start: string; end: string }>>({});
  const [templates, setTemplates] = useState<ProcessTemplate[]>([]);
  const [templateId, setTemplateId] = useState<number | null>(null);

  useEffect(() => {
    getTemplates().then(setTemplates);
  }, []);

  /** 📅 주차 계산 */
  const getWeekOfMonth = (date: Date): number => {
    const firstDay = new Date(date.getFullYear(), date.getMonth(), 1);
    const firstDayOfWeek = firstDay.getDay();
    const dayOfMonth = date.getDate();
    return Math.ceil((dayOfMonth + firstDayOfWeek) / 7);
  };

  /** 🔹 기존 계획 불러오기 */
  useEffect(() => {
    if (!projectId) return;

    const fetchPlan = async () => {
      try {
        const res = await getProjectPlan(projectId);
        const data = Array.isArray(res) ? res[0] : res;

        if (data.production?.name) setProjectName(data.production.name);
        setStartDate(data.startDate.split('T')[0]);
        setEndDate(data.endDate.split('T')[0]);

        if (data.templateId) setTemplateId(data.templateId);

        const converted: Record<string, { start: string; end: string }> = {};
        Object.entries(data.planData || {}).forEach(([key, value]) => {
          if (typeof value !== 'string' || !value) return;
          if (value.includes('~')) {
            const [s, e] = value.split('~').map(v => v.trim());
            converted[key] = { start: s, end: e };
          } else {
            converted[key] = { start: value, end: '' };
          }
        });

        setProcessPlans(converted);

        const sDate = new Date(data.startDate);
        const eDate = new Date(data.endDate);
        const startMonth = sDate.getMonth() + 1;
        const endMonth = eDate.getMonth() + 1;
        const startWeek = getWeekOfMonth(sDate);
        const endWeek = getWeekOfMonth(eDate);
        setWeekInfo(`${startMonth}월 ${startWeek}주차 ~ ${endMonth}월 ${endWeek}주차`);
      } catch (err: any) {
        console.error('❌ 계획 데이터 불러오기 실패:', err);
        alert(getErrorMessage(err, '계획 데이터를 불러오지 못했습니다.'));
      } finally {
        setLoading(false);
      }
    };

    fetchPlan();
  }, [projectId]);

  /** 날짜 변경 */
  const handleChange = (field: 'start' | 'end', value: string) => {
    if (field === 'start') setStartDate(value);
    else setEndDate(value);

    const s = field === 'start' ? value : startDate;
    const e = field === 'end' ? value : endDate;

    if (s && e) {
      const sDate = new Date(s);
      const eDate = new Date(e);
      const startMonth = sDate.getMonth() + 1;
      const endMonth = eDate.getMonth() + 1;
      const startWeek = getWeekOfMonth(sDate);
      const endWeek = getWeekOfMonth(eDate);
      const text = `${startMonth}월 ${startWeek}주차 ~ ${endMonth}월 ${endWeek}주차`;
      setWeekInfo(text);
    }
  };

  /** 공정별 일정 입력 */
  const handleProcessChange = (key: string, field: 'start' | 'end', value: string) => {
    setProcessPlans(prev => ({
      ...prev,
      [key]: { ...prev[key], [field]: value },
    }));
  };

  /** 수정 저장 */
  const handleSave = async () => {
    if (!startDate || !endDate) {
      alert('시작일과 종료일을 입력해주세요.');
      return;
    }

    const payload: PlanPayload = {
      startDate,
      endDate,
      weekInfo,
      processPlans,
      ...(templateId ? { templateId } : {}),
    };

    try {
      await updateProjectPlan(projectId!, payload); // ✅ 수정용 PATCH
      alert('✅ 수정 완료!');
      navigate('/project/plan');
    } catch (err: any) {
      console.error(err);
      alert(getErrorMessage(err, '❌ 수정 실패'));
    }
  };

  /** 템플릿 변경. 새 템플릿에 같은 공정(그룹, 공정명, 구분)이 있는 일정만 유지한다 */
  const handleTemplateChange = (value: string) => {
    const next = templates.find(t => t.id === Number(value));
    if (!next) return;

    const nextKeys = new Set(toRows(next).map(row => row.key));
    const dropped = Object.entries(processPlans).filter(
      ([key, plan]) => !nextKeys.has(key) && (plan.start || plan.end),
    );
    if (
      dropped.length > 0 &&
      !window.confirm(`새 템플릿에 없는 공정 ${dropped.length}개의 일정은 삭제됩니다. 템플릿을 변경할까요?`)
    ) {
      return;
    }

    setTemplateId(next.id);
    setProcessPlans(prev => Object.fromEntries(Object.entries(prev).filter(([key]) => nextKeys.has(key))));
  };

  const template = templates.find(t => t.id === templateId) ?? null;
  const tableData = template ? toRows(template) : [];

  /** rowspan 계산 */
  const getRowSpans = () => {
    const spans: Record<number, { groupSpan: number; nameSpan: number }> = {};
    let i = 0;
    while (i < tableData.length) {
      const group = tableData[i].group;
      const sameGroup = tableData.filter(r => r.group === group);
      const groupCount = sameGroup.length;
      let j = 0;
      while (j < sameGroup.length) {
        const name = sameGroup[j].name;
        const sameName = sameGroup.filter(r => r.name === name);
        const nameCount = sameName.length;
        const startIndex = tableData.findIndex(
          r => r.group === group && r.name === name && r.type === sameName[0].type,
        );
        spans[startIndex] = { groupSpan: 0, nameSpan: nameCount };
        if (j === 0) spans[startIndex].groupSpan = groupCount;
        j += nameCount;
      }
      i += groupCount;
    }
    return spans;
  };

  const spans = getRowSpans();

  if (loading) return <div className={styles.planRegisterPage}>⏳ 불러오는 중...</div>;

  return (
    <div className={styles.planRegisterPage}>
      <div className={styles.header}>
        <h3>✏️ 생산계획 수정 - {projectName}</h3>
        <button className={styles.backBtn} onClick={() => navigate(-1)}>
          ← 돌아가기
        </button>
      </div>

      <div className={styles.dateInputs}>
        <label>
          시작일:
          <DateInput value={startDate} onChange={value => handleChange('start', value)} />
        </label>
        <label>
          종료일:
          <DateInput value={endDate} onChange={value => handleChange('end', value)} />
        </label>
        <label>
          공정 템플릿:
          <select value={templateId ?? ''} onChange={e => handleTemplateChange(e.target.value)}>
            {!template && <option value=''>선택</option>}
            {templates.map(t => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {weekInfo && (
        <>
          <div className={styles.weekResult}>
            <strong>🗓 {weekInfo}</strong>
          </div>

          <div className={styles.processTable}>
            <h4>공정별 일정 수정</h4>
            {!template ? (
              <p>공정 템플릿을 선택해주세요.</p>
            ) : (
              <table className={styles.planProcessTable}>
                <thead>
                  <tr>
                    <th colSpan={3}>Process</th>
                    <th>일정 (시작 ~ 종료)</th>
                  </tr>
                </thead>
                <tbody>
                  {tableData.map((row, index) => {
                    const span = spans[index] || { groupSpan: 0, nameSpan: 0 };
                    return (
                      <tr key={row.key}>
                        {span.groupSpan > 0 && <td rowSpan={span.groupSpan}>{row.group}</td>}
                        {row.hasElectrode ? (
                          span.nameSpan > 0 && <td rowSpan={span.nameSpan}>{row.name}</td>
                        ) : (
                          <td colSpan={2}>{row.name}</td>
                        )}
                        {row.hasElectrode && <td>{row.type}</td>}
                        <td>
                          <DateInput
                            value={processPlans[row.key]?.start || ''}
                            onChange={value => handleProcessChange(row.key, 'start', value)}
                          />
                          {' ~ '}
                          <DateInput
                            value={processPlans[row.key]?.end || ''}
                            onChange={value => handleProcessChange(row.key, 'end', value)}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            <div className={styles.saveArea}>
              <button onClick={handleSave} className={styles.saveBtn}>
                💾 수정 저장
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
