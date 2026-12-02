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
- 공정별: productionLot(생산 LOT, 필수). 한 장에 LOT를 여러 개 적는 코팅, 프레스, 슬리팅은 만들지 않고 반복 블록의 LOT 필드(coatingRecords.coatingLot, pressRecords.pressLot, slittingRecords.slittingLot)를 사용한다(5단계 LOT 추적 대상). 와인딩은 양식에 생산 LOT 칸이 없어 만들지 않으며 투입 LOT(windingRecords)만 기록한다. 투입 LOT, 양품/불량 수량 등 LOT 추적에 필요한 키는 해당 공정 작업 단계에서 추가한다.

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
