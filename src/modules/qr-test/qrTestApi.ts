// QR 테스트용 임시 코드. 단건 조회 API가 없어 목록에서 ID로 찾는다.
import {
  deleteElectrodeMaterial,
  getElectrodeMaterials,
  updateElectrodeMaterial,
} from '../../api/stock/material/ElectrodeMaterialService';
import {
  deleteAssemblyMaterial,
  getAssemblyMaterials,
  updateAssemblyMaterial,
} from '../../api/stock/material/AssemblyMaterialService';

export const PROCESS_API = {
  electrode: {
    label: '전극',
    list: () => getElectrodeMaterials(true),
    update: updateElectrodeMaterial,
    remove: (id: number) => deleteElectrodeMaterial(id, false),
  },
  assembly: {
    label: '조립',
    list: () => getAssemblyMaterials(true),
    update: updateAssemblyMaterial,
    remove: (id: number) => deleteAssemblyMaterial(id, false),
  },
};

export type QrProcess = keyof typeof PROCESS_API;

/** 전극/조립은 같은 테이블이라 ID가 겹치지 않는다. 두 목록에서 찾아 공정을 판별한다. */
export const findMaterialById = async (id: number) => {
  const keys = Object.keys(PROCESS_API) as QrProcess[];
  const lists = await Promise.all(keys.map(key => PROCESS_API[key].list()));
  for (const [index, key] of keys.entries()) {
    const material = lists[index].find(m => m.id === id);
    if (material) return { process: key, material };
  }
  return null;
};
