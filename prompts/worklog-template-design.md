# 작업일지 템플릿 버전관리 설계 (원통형 1차)

작성일: 2026-11-27. 이 파일을 MES_BE와 MES_FE 저장소의 `docs/worklog-template-design.md`에 복사해 두고 각 단계 프롬프트에서 참조한다.

## 목표

- 작업일지 엑셀 양식을 공정별로 버전 관리한다. 작업일지는 작성 당시 템플릿 버전을 기록하고, 내보낼 때 그 버전 양식을 쓴다.
- 새 양식부터 엑셀 이름정의(Named Range)를 쓰지 않는다. 엑셀 칸과 저장 값의 연결(매칭)은 설정 페이지에서 하고 DB에 버전별로 저장한다.
- 입력은 웹 화면, 엑셀은 내보내기(출력) 전용. 입력 화면은 필드 목록으로 자동생성한다.

## 범위와 원칙

- 1차 범위: 원통형 6개 공정 (바인더, 슬러리, 코팅, 프레스, 슬리팅, 와인딩). 바인더로 전체 흐름을 먼저 검증한 뒤 나머지 공정으로 넘어간다.
- 기존 파우치 작업일지(공정별 엔티티 14개 `src/common/entities/worklog/worklog-*.entity.ts`, `src/assets/worklog/*.xlsx`, 기존 API와 FE 화면)는 수정하지 않는다. 파우치 프로젝트는 기존 화면, 원통형 프로젝트는 새 화면을 쓴다.
- 프로젝트 타입은 `project_plans.template_id` -> `process_templates.form_factor`(예: 파우치형, 원통형)로 판단한다.
- 권한은 기존 메뉴접근권한 방식(`MenuName` enum + `@RequirePermission(menu, action)` + `PermissionGuard`)을 따른다. 새 메뉴 "작업일지 설정"을 추가한다.
- DB 반영은 개발 환경 `synchronize: true`로 한다. 마이그레이션은 만들지 않는다.
- LOT 추적 기준은 생산 LOT이다.

## 테이블

모든 엔티티는 `src/common/entities/worklog-template/`에 둔다(typeorm.config.ts가 entities glob으로 자동 등록).

| 테이블 | 역할 | 주요 컬럼 |
| --- | --- | --- |
| `worklog_processes` | 공정 마스터 | code(unique, 예: binder, slurry, coating, press, slitting, winding), name, displayOrder |
| `process_template_items` (기존) | 타입별 공정 목록 | + processCodes (nullable, jsonb 배열, worklog_processes.code 참조). 생산계획의 Slurry Mixing 공정에만 여러 작업일지 공정(바인더, 슬러리)을 연결하고, 나머지 공정은 화면에서 하나만 선택한다 |
| `worklog_field_groups` | 반복 블록 (코팅 Lot 블록, 프레스 Roll 1~5 등) | processCode, key, label, maxCount, displayOrder |
| `worklog_fields` | 공정별 저장 값 목록 | processCode, key, label, type, unit, section, displayOrder, required, options(jsonb), isSystem, isHidden, groupKey(nullable) |
| `worklog_templates` | 공정별 엑셀 파일 버전 | processCode, version(int, 공정 내 증가), fileKey(RustFS), originalName, status(draft/active/retired), note, createdBy, activatedAt |
| `worklog_template_mappings` | 버전별 칸 매칭 | templateId, fieldKey, sheet, cell(예: C7), repeatIndex(nullable) |
| `worklogs` | 작업일지 본문 (공정 공용) | projectId, processCode, templateId, 공통 컬럼(WorklogBase와 동일: manufactureDate, worker, line, plant, shift, 설비/환경 항목, remark, writer/reviewer/approver, createdBy/updatedBy), productionLot(인덱스), data(jsonb), deletedAt |

- 필드 type: text, number, date, time, select, check, equipment, materialLot, prevProcessLot.
- 필드는 삭제하지 않고 isHidden으로 숨긴다. key는 생성 후 변경 불가, label만 변경 가능.
- 공정마다 active 템플릿은 하나만 존재한다.
- data 예시: `{"viscosity": 3200, "materials": [{"name": "NMP", "lot": "N-001", "actualInput": 100}]}`. 반복 블록은 groupKey 이름의 배열.
- 공통 항목(WorklogBase 컬럼)도 필드 목록에 isSystem=true로 넣어서 매칭 대상이 되게 한다. 저장은 컬럼에 한다.

## 시스템 필드

코드가 직접 읽는 값. 코드 상수로 정의하고 서버 시작 시 `worklog_fields`에 isSystem=true로 없으면 넣는다(upsert). 설정에서 숨김/삭제 불가, label만 변경 가능. 활성화 검증에서 매칭 누락이면 거부.

- 일반 필드와 반복 블록의 기본값은 코드(`src/modules/worklog-settings/default-fields.constant.ts`, MES_BE)에 두고 서버 시작 시 없는 key만 추가한다. 설정 화면에서 바꾼 내용은 덮어쓰지 않는다. 양식 업로드와 매칭은 환경별로 등록한다.
- 공통: manufactureDate, worker, line, plant, shift, writer, reviewer, approver, remark 등 WorklogBase 컬럼
- 공통(읽기 전용): projectNo(프로젝트 No.). worklogs에 저장하지 않고 프로젝트 이름(projects.name)을 사용한다. 입력 화면은 읽기 전용으로 표시하고 저장 값은 받지 않으며, 내보내기에서 매칭된 칸에 기입한다.
- 공정별: productionLot(생산 LOT, 필수). 한 장에 LOT를 여러 개 적는 코팅, 프레스, 슬리팅은 만들지 않고 반복 블록의 LOT 필드(coatingRecords.coatingLot, pressRecords.pressLot, slittingRecords.slittingLot)를 사용한다(5단계 LOT 추적 대상). 와인딩은 양식에 생산 LOT 칸이 없어 만들지 않으며 투입 LOT(windingRecords)만 기록한다. 조립(assembly)도 생산 LOT 칸이 없어 만들지 않으며, 세부 공정 6개((-) Tab Welding, Swaging, Beading, E/L Filling, (+) Tab Welding, Crimping & Sizing)의 Jelly Roll No와 수량을 고정 필드(예: swagingGoodQuantity)로 기록한다. 생산계획의 Ass'y_1, Ass'y_2 항목에 각각 Assembly를 지정한다. 투입 LOT, 양품/불량 수량 등 LOT 추적에 필요한 키는 해당 공정 작업 단계에서 추가한다.

## 흐름

새 양식 등록
1. 공정 선택 후 xlsx 업로드 -> RustFS 저장, draft 버전 생성.
2. 이전 active 버전이 있으면 매칭을 복사.
3. 미리보기에서 칸 클릭 -> 필드 선택. 반복 블록은 첫 블록만 매칭하고 반복 횟수와 행 간격을 지정하면 repeatIndex별 매핑이 생성된다.
4. 활성화 검증: 시스템 필드 매칭 누락, 한 셀에 중복 매칭, 수식 셀 매칭, 존재하지 않는 시트/셀.
5. 통과 시 새 버전 active, 이전 active는 retired.

입력
1. 원통형 프로젝트면 공정 템플릿의 공정 목록(processCodes에 연결된 공정, 한 항목 안에서는 공정 마스터 순서)으로 메뉴 표시.
2. 신규 작성 시 해당 공정 active 템플릿을 templateId로 고정, 그 버전에 매칭된 필드로 폼 자동생성.
3. 저장 시 공통 항목은 컬럼, 나머지는 data(jsonb). 서버에서 type/required 검증.
4. 수정 시 작성 당시 버전 기준 폼.

내보내기
1. worklog.templateId로 파일과 매칭 로드.
2. 매칭대로 값 기입(반복 블록은 repeatIndex), 수식 셀은 그대로.
3. 여러 건은 작업일지별 시트로 한 파일에 묶는다(기존 worklog.service.ts export 방식 참고). 버전이 섞여도 각 시트는 자기 버전 양식.

## API (경로는 기존 라우트와 충돌 없게 확정)

| 메서드 · 경로 | 설명 |
| --- | --- |
| GET/POST/PATCH `/worklog-settings/processes` | 공정 마스터 |
| GET/POST/PATCH `/worklog-settings/processes/:code/fields` | 필드 |
| GET/POST/PATCH `/worklog-settings/processes/:code/field-groups` | 반복 블록 |
| GET/POST `/worklog-settings/processes/:code/templates` | 버전 목록, 업로드 |
| GET `/worklog-settings/templates/:id/preview` | 시트별 셀 값, 병합, 열 너비, 행 높이, 수식 여부 JSON |
| GET `/worklog-settings/templates/:id/download` | 원본 다운로드 |
| GET/PUT `/worklog-settings/templates/:id/mappings` | 매칭 조회, 일괄 저장 (draft만 수정 가능) |
| POST `/worklog-settings/templates/:id/activate` | 검증 후 active |
| GET `/project/worklogs/form?projectId=&processCode=` 또는 `?worklogId=` | 폼 정의 |
| GET/POST/PATCH/DELETE `/project/worklogs` | 작업일지 CRUD |
| POST `/project/worklogs/export` | 엑셀 내보내기 |

설정 API 쓰기는 `@RequirePermission(MenuName.WORKLOG_SETTINGS, ...)`, 작업일지 쓰기는 기존 `MenuName.WORKLOG`.

## 화면

- 설정 페이지 (작업 일지 화면의 "작업일지 설정" 버튼으로 진입, `/project/log/settings`, 권한 메뉴명 "작업일지 설정"): 공정 선택 + 탭 3개
  - 필드 관리: 섹션별 필드 목록, 추가/수정/순서/숨김, 반복 블록 관리. 시스템 필드는 잠금 표시.
  - 양식 버전: 버전 목록(버전, 상태, 등록자, 등록일, 작성된 작업일지 수), 업로드, 다운로드.
  - 매칭: 왼쪽 엑셀 미리보기(HTML 표, 병합/열너비 반영, 시트 탭), 오른쪽 필드 목록(미매칭 우선). 칸 클릭 -> 필드 선택. 매칭된 칸 색 표시. 활성화 버튼.
- 작업일지 작성/조회/수정/목록: 기존 파우치 화면과 같은 방식. 작성 당시 버전의 양식 파일을 `ExcelRenderer`로 그리고, DB 매칭을 이름정의 형식으로 바꿔 매칭된 칸에 직접 입력한다. 섹션 카드 폼이나 반복 블록 행 추가 표는 만들지 않는다.
  - 같은 반복 블록에 `materialName` 필드와 materialLot 타입 필드가 있으면 자재 분류 선택 + LOT 다중 선택을 적용한다.
  - 코팅은 호일 구분별 LOT 선택 시 제조사와 Spec., 슬러리 LOT 선택 시 설계 고형분과 안정화 후 점도를 자동 입력한다.

## 5단계 계획 (보류: 작업일지 완료 후 진행)

작성일: 2026-12-02. 작업일지 입력이 끝나지 않아 기록만 해 둔다. 새로 만들 필드는 없고, 기존 LOT 필드를 추적 규칙으로 연결한다.

### LOT 연결 규칙 (코드 상수 한 곳에 둔다)

| 공정 | 출력 LOT | 입력 LOT (이전 공정) | 수량 |
| --- | --- | --- | --- |
| Binder | productionLot | 없음 | 없음 |
| Slurry Mixing | productionLot | materials[].materialLot 중 Binder LOT | 자재 투입량(실제) 합계 (안) |
| Coating | coatingRecords[].coatingLot | materialLot2 (슬러리 LOT) | productionQuantity (m) |
| Press | pressRecords[].pressLot | pressRecords[].coatingLot | pressQuantity (m) |
| Slitting | slittingRecords[].slittingLot | slittingRecords[].inputLot | goodQuantity, defectQuantity (m) |
| Winding | 없음 | windingRecords[].cathodeInputLot, anodeInputLot | goodQuantity (EA) |
| Assembly | 없음 | 세부 공정별 {공정}JrNo (Jelly Roll No) | 세부 공정별 {공정}GoodQuantity, DefectQuantity (EA) |

- 와인딩은 생산 LOT이 없어 계보의 끝은 와인딩 작업일지 한 건으로 표시한다.
- 와인딩 양식에 Jelly Roll 번호 칸이 없어 와인딩과 조립은 아직 연결할 수 없다. 와인딩 양식에 Jelly Roll 번호를 추가할지, 조립의 JR No를 어떻게 적을지(같은 번호 반복 또는 공정별 범위) 5단계 시작 전에 정한다.
- 입력 LOT을 못 찾으면 끊긴 연결로 표시하고 오류로 처리하지 않는다.

### BE

- 새 모듈 `src/modules/project/cylinder-lot/`. 기존 파우치 LOT 서비스는 수정하지 않는다.
- LOT 테이블에 복사하지 않고 조회 시 `worklogs`에서 계산한다(갱신 버튼 없음).
- API: 공정별 LOT 목록(`GET /:projectId/cylinder-lot/:processCode`), 계보 조회(`GET /cylinder-lot/trace?lot=`, 상위와 하위 양방향). 권한은 기존 "Lot 관리", "Lot 검색" 메뉴.
- 생산 현황: `getElectrodeStatus`에서 원통형일 때만 새 서비스 호출. 작업일 기준 일별 합계. Mixing은 슬러리 기준, Coating은 productionQuantity, Press는 pressQuantity, Slitting은 goodQuantity와 불량으로 수율(`04-slitting.service.ts` TODO를 채운다), Notching은 빈 값.

### FE

- LOT 관리, LOT 검색, 생산 현황에서 `formFactor === '원통형'`이면 새 API와 새 공정 메뉴(Binder, Slurry Mixing, Coating, Press, Slitting, Winding)를 쓴다.
- LOT 관리는 공정별 목록과 LOT 선택 시 계보 표시, LOT 검색은 계보 트리, 생산 현황은 기존 월별 표 구조를 재사용한다.

### 작업 순서

1. BE LOT 연결 상수와 계보 조회
2. BE 생산 현황 집계
3. FE LOT 관리와 검색 분기
4. FE 생산 현황 분기

### 시작 전에 정할 것

1. 슬러리의 Binder 입력 LOT 연결 방식 (안: materialLot 값이 Binder 작업일지의 생산 LOT과 일치하면 연결)
2. Slurry Mixing 월별 생산량 기준 (안: 슬러리 자재 투입량(실제) 합계)
3. 양극과 음극 구분 방법 (파우치는 LOT 5번째 글자 C 또는 A. 원통형 LOT 번호 규칙 확인 필요)
4. 계산해서 보여주는 방식(안)과 파우치처럼 갱신 버튼으로 복사해 두는 방식 중 선택

### 검증

- BE 테스트(jest)가 제거되어 있어 작업일지 데이터를 직접 만들어 확인하는 시나리오로 대체한다. `npm run build`와 변경 파일 lint는 BE, FE 각각 돌린다.
