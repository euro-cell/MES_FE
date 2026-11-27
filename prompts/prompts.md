# 작업일지 템플릿 버전관리 단계별 프롬프트

사용법
- 시작 전에 `worklog-template-design.md`를 MES_BE와 MES_FE 각각 `docs/worklog-template-design.md`로 복사한다.
- 원통형 엑셀 양식(작업 일지 양식_원통형전지_신규.xlsx)은 공정별로 시트를 나눠 파일 6개로 저장해 둔다(예: binder.xlsx). 설정 페이지 업로드 테스트에 쓴다.
- 단계마다 새 세션에서 프롬프트를 그대로 붙여넣는다. 각 단계가 끝나면 커밋하고 다음 단계로 간다.
- 1~4단계는 바인더만으로 끝까지 검증하고, 5단계에서 나머지 공정을 붙인다.

---

## 1단계. BE 기반: 테이블, 설정 API, 권한 (MES_BE)

```
docs/worklog-template-design.md와 CLAUDE.md를 먼저 읽어줘. 작업일지 템플릿 버전관리의 백엔드 기반을 만들 거야. 코드를 쓰기 전에 계획을 먼저 보여주고 내 확인을 받아줘.

범위
1. 엔티티: src/common/entities/worklog-template/ 아래에 WorklogProcess, WorklogFieldGroup, WorklogField, WorklogTemplate, WorklogTemplateMapping, Worklog(공용 작업일지)를 설계 문서 테이블대로 만든다. Worklog의 공통 컬럼은 기존 src/common/entities/worklog/worklog-00-base.entity.ts와 같은 이름과 타입으로 하고, productionLot(인덱스), templateId, processCode, data(jsonb), @DeleteDateColumn을 추가한다. 기존 WorklogBase를 상속하지 말고 필요한 컬럼을 직접 선언해서 기존 엔티티에 영향이 없게 해줘.
2. 기존 ProcessTemplateItem 엔티티에 processCode(nullable) 컬럼만 추가한다. 기존 process-template DTO와 서비스에 선택 입력으로 반영한다.
3. 메뉴 권한: MenuName enum에 WORKLOG_SETTINGS = '작업일지 설정'을 추가한다. MenuSeedService는 메뉴가 하나라도 있으면 시드를 건너뛰므로, 이 메뉴가 없을 때만 넣는 로직을 별도로 추가해줘(생산 관리 하위, path는 /project/worklog-settings). 메뉴접근관리 화면에서 권한을 줄 수 있는지 기존 menu-access 모듈 흐름을 확인해줘.
4. 시드: 서버 시작 시 worklog_processes에 binder, slurry, coating, press, slitting, winding이 없으면 넣는다. 시스템 필드(공통 WorklogBase 항목 + 공정별 productionLot)를 코드 상수로 정의하고 없으면 isSystem=true로 넣는다.
5. 새 모듈 src/modules/worklog-settings/: 설계 문서의 /worklog-settings API 전부.
   - 업로드: 기존 multer 설정(memoryStorage)과 RustFsService.uploadFile 사용. 버전 번호는 공정별 최대값+1. 이전 active 버전이 있으면 매칭 복사.
   - preview: ExcelJS로 읽어서 시트별 { name, rows, cols, cells: [{address, value, isFormula}], merges, colWidths, rowHeights } JSON 반환.
   - mappings PUT: draft 상태만 수정 가능, 전체 교체 방식.
   - activate: 시스템 필드 매칭 누락, 한 셀 중복, 수식 셀 매칭, 없는 시트/셀을 검사하고, 실패 시 사유 목록을 한국어로 반환. 성공 시 기존 active를 retired로, 트랜잭션으로 처리.
   - 필드: key는 생성 후 수정 불가, 시스템 필드는 숨김/삭제 불가. 삭제 API는 만들지 말고 isHidden으로.
   - 쓰기 API는 @RequirePermission(MenuName.WORKLOG_SETTINGS, ...). DTO는 class-validator, Swagger 설명은 한국어.
6. 반복 블록 매칭 헬퍼: 첫 블록 매칭 목록 + 반복 횟수 + 행 간격을 받아 repeatIndex별 매핑을 생성하는 서비스 함수와 API(POST /worklog-settings/templates/:id/mappings/expand-group).

하지 말 것
- 기존 src/modules/project/worklog/, src/common/entities/worklog/, src/assets/worklog/ 수정 금지.
- 마이그레이션 파일 생성 금지 (synchronize 사용 중).

검증
- 버전 증가, 매칭 복사, activate 검증(성공/실패 각 사유), 반복 블록 확장에 대해 jest 단위 테스트를 작성하고 실행해줘.
- npm run build, npm run lint 통과.
- 끝나면 바뀐 파일 목록과 API 목록을 요약해줘.
```

---

## 2단계. FE 설정 페이지 (MES_FE)

```
docs/worklog-template-design.md와 CLAUDE.md를 먼저 읽어줘. 백엔드에 /worklog-settings API가 준비되어 있어(MES_BE의 src/modules/worklog-settings 컨트롤러와 DTO를 기준으로 타입을 맞춰줘. 백엔드 코드를 볼 수 없으면 나한테 Swagger(/docs) 응답 예시를 요청해줘). 작업일지 설정 페이지를 만들 거야. 계획을 먼저 보여주고 확인받아줘.

범위
1. 라우트와 메뉴: src/modules/menuConfig.ts와 project 모듈 라우트에 /project/worklog-settings 추가. 메뉴명 "작업일지 설정". 기존 메뉴 권한 처리 방식을 그대로 따른다.
2. API: src/api/project/worklogSettings.ts (기존 src/api/project/*.ts 패턴, axios withCredentials). React Query 훅은 기존 모듈 패턴대로.
3. 페이지 구성: 상단 공정 선택 + 탭 3개 (필드 관리 / 양식 버전 / 매칭). 서브 상태는 기존처럼 쿼리 파라미터.
   - 필드 관리: 섹션별 필드 목록, 추가/수정/순서 변경/숨김, 반복 블록 관리. 시스템 필드는 잠금 표시하고 숨김 불가. key는 생성 후 읽기 전용.
   - 양식 버전: 버전 목록(버전, 상태, 등록자, 등록일), xlsx 업로드, 원본 다운로드.
   - 매칭: preview API 응답으로 HTML table을 그린다(병합셀 rowSpan/colSpan, 열 너비, 시트 탭). 칸 클릭 -> 오른쪽 필드 목록에서 선택(미매칭 필드 우선, 검색 가능). 매칭된 칸은 색 + 필드 label 툴팁, 수식 셀은 회색으로 선택 불가. 반복 블록은 첫 블록 매칭 후 "반복 확장"(횟수, 행 간격) 버튼. 저장, 활성화 버튼. 활성화 실패 사유는 목록으로 표시. draft가 아닌 버전은 읽기 전용.
4. 스타일은 CSS Modules(src/styles/project/), 알림은 react-hot-toast.

하지 말 것
- 기존 src/modules/project/worklog/ 화면 수정 금지.

검증
- npm run build, npm run lint 통과.
- 로컬에서 바인더 양식 업로드 -> 매칭 -> 활성화까지 직접 해볼 수 있게 확인 절차를 정리해줘.
```

---

## 3단계. 바인더 매칭 실사용 확인 (사람이 직접)

- 설정 페이지에서 바인더 필드를 등록한다 (자재 투입 행은 반복 블록 materials, 점도/고형분 등).
- 바인더 양식을 업로드하고 모든 칸을 매칭한 뒤 활성화한다.
- 불편한 점, 누락된 필드 타입, 미리보기 표시 오류를 메모해서 4단계 프롬프트 끝에 붙인다.

---

## 4단계. 작업일지 입력과 내보내기, 바인더로 끝까지 (MES_BE + MES_FE)

MES_BE 세션:
```
docs/worklog-template-design.md와 CLAUDE.md를 먼저 읽어줘. 설정 모듈(src/modules/worklog-settings)이 준비되어 있고, 이제 공용 작업일지 API를 만들 거야. 계획을 먼저 보여주고 확인받아줘.

범위
1. src/modules/project/ 아래에 새 하위 모듈(예: worklog-v2, 이름은 기존 라우트와 충돌 없게 제안해줘)을 만들고 기존 RouterModule /project 프리픽스 방식으로 등록한다.
2. GET /project/worklogs/form: projectId+processCode면 해당 공정 active 템플릿 기준, worklogId면 그 작업일지의 templateId 기준으로 { templateId, version, sections: [{ name, fields, groups }] } 반환. 매칭된 필드만 포함하고 isHidden 필드는 제외(단, 기존 작업일지에 값이 있는 숨김 필드는 수정 화면에서 읽기 전용으로 포함).
3. CRUD: 생성 시 templateId는 서버가 active로 고정(클라이언트 값 무시). 공통 항목은 컬럼, 나머지는 data jsonb. 필드 type/required 서버 검증, 에러 메시지 한국어. productionLot은 컬럼으로도 저장. 목록 조회는 projectId, processCode, 기간 필터. soft delete.
4. 프로젝트 타입 조회: 프로젝트의 plan.template(formFactor, items 중 processCode 있는 것)으로 사용 공정 목록을 반환하는 API.
5. POST /project/worklogs/export: worklogId 목록을 받아 각 작업일지의 템플릿 파일(RustFS)과 매칭으로 값을 기입. 반복 블록은 repeatIndex, 수식 셀은 건드리지 않음. 여러 건은 기존 src/modules/project/worklog/worklog.service.ts의 export(시트 복사해 한 파일로 묶는 방식)를 참고하되 그 파일은 수정하지 말고 필요한 부분은 새 서비스에 구현.
6. 권한: 쓰기 API는 기존 @RequirePermission(MenuName.WORKLOG, ...).

검증
- jest: 폼 정의(버전 고정), 저장 검증, 내보내기 셀 기입(반복 블록 포함), 버전이 다른 두 작업일지를 한 파일로 내보내기.
- npm run build, npm run lint 통과.
```

MES_FE 세션:
```
docs/worklog-template-design.md와 CLAUDE.md를 먼저 읽어줘. 백엔드에 /project/worklogs API가 준비되어 있어(MES_BE 컨트롤러와 DTO 기준으로 타입을 맞춰줘). 원통형 프로젝트용 작업일지 입력 화면을 만들 거야. 계획을 먼저 보여주고 확인받아줘.

범위
1. 작업일지 메뉴(src/modules/project/worklog/)에서 프로젝트를 고르면, 프로젝트 타입이 원통형(새 구조 공정이 있는 템플릿)일 때만 새 화면으로 분기한다. 파우치 프로젝트는 기존 화면 그대로. 분기 지점 외에 기존 공정 화면 코드는 수정하지 않는다.
2. 자동생성 폼 컴포넌트: form API의 sections 순서로 카드, 필드 type별 입력(text, number+단위, date, time, select, check, equipment는 기존 설비 선택 컴포넌트 재사용, materialLot/prevProcessLot은 기존 자재/LOT 조회 API 재사용 가능 여부 확인 후 제안). 반복 블록은 표 + 행 추가/삭제(maxCount까지). required 표시와 클라이언트 검증.
3. 목록 화면: 공정별 작업일지 목록(제조일자, 생산 LOT, 작업자, 템플릿 버전), 작성/수정/삭제, 선택 내보내기.
4. 수정 화면은 작업일지의 버전 기준 폼으로 연다.

검증
- npm run build, npm run lint 통과.
- 바인더로 작성 -> 수정 -> 엑셀 내보내기 확인 절차를 정리해줘.
```

바인더 검증 체크리스트 (사람이 직접)
- [ ] 작성한 값이 엑셀 내보내기에서 맞는 칸에 들어간다
- [ ] 바인더 양식을 v2로 다시 올리고 칸을 하나 옮긴 뒤 활성화해도, v1으로 쓴 작업일지는 v1 양식으로 나온다
- [ ] v2에서 새로 작성한 작업일지는 v2 양식으로 나온다
- [ ] 파우치 프로젝트 작업일지 화면, 조회, 내보내기가 전과 같다

---

## 5단계. 나머지 공정과 LOT 추적 (MES_BE + MES_FE)

```
docs/worklog-template-design.md와 CLAUDE.md를 먼저 읽어줘. 바인더로 작업일지 템플릿 버전관리 전체 흐름을 검증했어. 이제 슬러리, 코팅, 프레스, 슬리팅, 와인딩을 붙이고 생산 LOT 기준 추적을 연결할 거야. 계획을 먼저 보여주고 확인받아줘.

범위
1. 공정별 시스템 필드 추가: 각 공정의 productionLot 외에 LOT 추적에 필요한 투입 LOT(이전 공정 생산 LOT), 생산량/양품/불량 수량 키를 제안해줘. 확정 후 시스템 필드 상수와 시드에 추가.
2. 원통형 LOT 추적 서비스: 기존 src/modules/project/lot/ 서비스 구조를 참고해서, 새 worklogs 테이블의 productionLot과 투입 LOT으로 바인더 -> 슬러리 -> 코팅 -> 프레스 -> 슬리팅 -> 와인딩 계보를 조회. 기존 파우치 LOT 서비스는 수정하지 않는다.
3. 생산 현황: src/modules/project/status/processes/ 구조를 참고해 원통형 공정 월별 생산량 집계. 04-slitting.service.ts의 TODO는 새 worklogs 기반으로 채울지 제안해줘.
4. FE: LOT 추적, 생산 현황 화면에서 원통형 프로젝트일 때 새 API를 쓰도록 분기.

검증
- jest: 계보 조회, 월별 집계.
- npm run build, npm run lint 통과 (BE, FE 각각).
```

(5단계 작업 전에 각 공정 양식을 설정 페이지에서 등록하고 매칭해 둔다.)
