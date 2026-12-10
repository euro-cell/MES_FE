import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import type { InOutFormData, GroupedTableData, ProjectStatistics, StorageUsageResponse } from './types';
import InOutForm from './InOutForm';
import InOutTable from './InOutTable';
import {
  getTodayDate,
  convertKoreanToEnglish,
  hasKorean,
  buildCellInventoryPayload,
  transformStatisticsToTableData,
} from './utils';
import {
  createCellInventory,
  updateCellInventoryOut,
  updateCellInventoryRestock,
  fetchCellInventoryStatistics,
  fetchStorageUsage,
} from '../../../../api/stock/InOutService';
import { getErrorMessage } from '../../../../api/errorHandler';
import styles from '../../../../styles/stock/cell/InOut.module.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL;

export default function InOutIndex() {
  const [formData, setFormData] = useState<InOutFormData>({
    cellLotType: 'in',
    cellLotDate: getTodayDate(),
    cellLot: '',
    inPerson: '',
    outPerson: '',
    shippingStatus: '',
    projectName: '',
    model: '',
    grade: '양품',
    ncrGrade: '',
    storageLocation: '',
    projectNo: '',
    details: '',
  });

  const [statistics, setStatistics] = useState<ProjectStatistics[]>([]);
  const [storageUsage, setStorageUsage] = useState<StorageUsageResponse>({});
  const [showLotWarning, setShowLotWarning] = useState(false);
  const [projectList, setProjectList] = useState<string[]>([]);
  const [statsError, setStatsError] = useState(false);

  // 프로젝트 리스트와 통계 조회
  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const response = await fetch(`${API_BASE}/project`);
        const data = await response.json();
        const names = data.map((item: any) => item.name || item.projectName);
        setProjectList(names);
      } catch (error) {
        console.error('프로젝트 리스트 로드 실패:', error);
      }
    };

    const fetchStatistics = async () => {
      try {
        const data = await fetchCellInventoryStatistics();
        setStatistics(data);
        setStatsError(false);
      } catch (error) {
        console.error('통계 조회 실패:', error);
        setStatsError(true);
      }
    };

    const loadStorageUsage = async () => {
      try {
        const data = await fetchStorageUsage();
        setStorageUsage(data);
      } catch (error) {
        console.error('보관 위치 현황 로드 실패:', error);
      }
    };

    fetchProjects();
    fetchStatistics();
    loadStorageUsage();
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;

    if (name === 'cellLot') {
      if (hasKorean(value)) {
        setShowLotWarning(true);
      } else {
        setShowLotWarning(false);
      }
    }

    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleAddToTable = async () => {
    const convertedLot = convertKoreanToEnglish(formData.cellLot).toUpperCase();

    // 입고/재입고 시 보관 위치 용량 검증
    if ((formData.cellLotType === 'in' || formData.cellLotType === 'restock') && formData.storageLocation) {
      const locationUsage = storageUsage[formData.storageLocation]?.usage || 0;
      if (locationUsage === 100) {
        alert('❌ 선택한 보관 위치 ' + formData.storageLocation + '은(는) 가득 찼습니다.');
        return;
      }
    }

    try {
      const payload = buildCellInventoryPayload(formData, convertedLot);

      if (formData.cellLotType === 'in') {
        await createCellInventory(payload);
      } else if (formData.cellLotType === 'out') {
        await updateCellInventoryOut(payload);
      } else if (formData.cellLotType === 'restock') {
        await updateCellInventoryRestock(payload);
      }

      // 통계 데이터 새로 조회
      const data = await fetchCellInventoryStatistics();
      setStatistics(data);

      // 보관 위치 현황 새로 조회
      const usage = await fetchStorageUsage();
      setStorageUsage(usage);

      toast.success('등록되었습니다.');
    } catch (error) {
      alert(getErrorMessage(error, '알 수 없는 오류'));
    } finally {
      setFormData(prev => ({ ...prev, cellLot: '' }));
    }
  };

  const handleCellLotKeyDown = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if ((e as any).keyCode === 16 || (e as any).keyCode === 17 || (e as any).keyCode === 229) {
      e.preventDefault();
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      await handleAddToTable();
    }

    console.log('KeyDown Event:', {
      key: e.key,
      code: e.code,
      ctrlKey: e.ctrlKey,
      shiftKey: e.shiftKey,
      altKey: e.altKey,
      metaKey: e.metaKey,
      keyCode: (e as any).keyCode,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleAddToTable();
  };

  // 생산 프로젝트가 선택되었는지 확인 (Model, Project No. 입력 잠금 기준)
  const isProjectSelected = projectList.includes(formData.projectName);

  // 생산 프로젝트 + 셀 재고에 등록된 기존 프로젝트명
  const projectNameOptions = [...new Set([...projectList, ...statistics.map(s => s.projectName)])];

  // 선택한 프로젝트명의 기존 Project No.
  const projectNoOptions = [
    ...new Set(
      statistics
        .filter(s => s.projectName === formData.projectName && s.projectNo)
        .map(s => s.projectNo as string)
    ),
  ];

  // Lot 입력 활성화 조건
  const isLotInputEnabled =
    formData.inPerson.trim() !== '' && formData.outPerson.trim() !== '' && formData.projectName.trim() !== '';

  // API 통계 데이터를 테이블 형식으로 변환
  const groupedData: GroupedTableData[] = transformStatisticsToTableData(statistics);

  return (
    <div className={styles.inOutContainer}>
      <InOutForm
        formData={formData}
        projectList={projectNameOptions}
        projectNoList={projectNoOptions}
        storageUsage={storageUsage}
        showLotWarning={showLotWarning}
        isLotInputEnabled={isLotInputEnabled}
        isProjectSelected={isProjectSelected}
        onInputChange={handleInputChange}
        onCellLotKeyDown={handleCellLotKeyDown}
        onSubmit={handleSubmit}
      />

      <div className={styles.divider}></div>

      <InOutTable groupedData={groupedData} hasError={statsError} />
    </div>
  );
}
