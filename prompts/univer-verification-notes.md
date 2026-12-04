# Univer 검증 노트 (IQC Proto2 / Proto3)

> IQC 검사 엑셀(xlsx, 이미지·차트 포함)을 브라우저에서 열람하는 화면을 만들기 위해
> Univer 패키지를 검증한 기록. 결론과 근거를 남겨 다음 판단에 참고한다.

## 구조 요약 (2026-09-04 기준, Proto/Proto2 삭제 후 번호 재배치됨)

| 화면 | 방식 | 상태 |
|---|---|---|
| IQC Proto2 (옛 Proto3) | 백엔드가 Univer CLI **daemon**에 xlsx를 import하고, daemon이 서빙하는 뷰어를 iframe으로 임베드 | 기능적으로 완성, 라이선스 워터마크도 해결됨. 다만 신버전 SDK 채택 이후 적극 사용은 보류 |
| IQC Proto3 (옛 Proto4) | 신버전 SDK(`@univerjs/preset-sheets-advanced@1.0.0-beta.2`)로 메인 앱 npm 트리에서 브라우저 단독 렌더링(iframe/pnpm 격리 없음) | **현재 채택된 방향**, 실사용 전환 완료 |

> 2026-12-03 추가: Univer 없이 직접 구현한 IQC Proto4와 비교 결과는 문서 끝의
> "자체 구현(IQC Proto4)과 Proto3 비교" 섹션 참조.

> 삭제됨: 최초 프로토타입 `IQC Proto`(오픈소스 SDK, 차트 미지원)와 DB 워크북
> 방식이던 옛 `IQC Proto2`, IQC 검사 화면의 원본 엑셀 첨부(`WorkbookAttachment`)
> 기능. 전부 구버전 SDK(`0.25.1`)를 썼던 코드라, 신버전으로 npm 트리를 통일하며
> 함께 제거함 — 자세한 경위는 "신버전 SDK 실제 채택" 섹션 참조.

## 왜 daemon iframe(Proto3)으로 갔는가

- 오픈소스 SDK(Proto/Proto2 경로)에는 차트 기능이 없다. 차트를 쓰려면 `@univerjs-pro/*` 계열
  패키지(`preset-sheets-advanced` 등)가 필요한데, 여기에는 상용 라이선스 워터마크
  ("Univer Pro License Required")가 뜬다. `latest`(0.25.1), `insiders`(1.0.0-insiders) 태그
  둘 다 동일하게 워터마크가 확인됨.
- 반면 Univer CLI의 `daemon` 모드(`univer daemon start`, 로컬 게이트웨이 기본 포트 9123)가
  서빙하는 뷰어는 **동일한 차트 데이터를 워터마크 없이** 렌더링한다. Univer 측(Discord DM,
  Stan)에 문의한 결과, 브라우저 SDK가 아니라 **CLI 자체가 "무료 상업적 이용" 대상**이라는
  것이 핵심이었다.
- CLI daemon 뷰어를 `<iframe>`으로 다른 오리진 페이지에 임베드해도 `X-Frame-Options`/CSP
  `frame-ancestors` 제약이 없어 정상 렌더링됨을 직접 확인(Chrome DevTools로 크로스 오리진
  iframe 테스트).
- daemon 뷰어는 기본적으로 **읽기 전용**이다(사람이 직접 셀 편집 시도 시 "해당 범위는
  보호되어 있어 편집 권한이 없습니다" 경고). IQC 열람 화면은 편집이 필요 없으므로 문제가
  되지 않는다 — 오히려 딱 맞는 제약.

## 라이선스 방향 (Univer 측 Discord 답변 요약)

- Univer Pro는 상용 제품으로서는 더 이상 판매/유지되지 않음. 예전 Pro 기능(차트, 피벗 등)은
  이제 **Univer CLI**를 통해 제공되고, 처음엔 상업적 이용 포함 무료.
- 향후 유료화하더라도 차트/피벗/뷰어 같은 "기능 단위 게이팅"이 아니라 **"동시 협업 규모"
  기준**이 될 가능성이 높다고 안내받음. 우리는 동시 편집자가 많지 않은 시나리오(단일 사용자
  조회 위주)라 이 기준으로도 안전한 축.
- 브라우저 SDK(`@univerjs-pro/*`)는 별개로, CLI의 "무료 상업적 이용" 발표와 무관하게 여전히
  라이선스 게이트가 걸려 있음(워터마크로 실측 확인).
- (2026-08-11 기준) Univer가 "Univer Office Harness for Agents"라는 이름으로 CLI를 정식
  제품으로 런칭. 핵심은 (1) 스프레드시트/문서/슬라이드/캔버스 등을 한 런타임에 통합,
  (2) 오피스 파일을 에이전트가 이해·조작 가능한 구조화 코드로 변환, (3) worktree 기반
  멀티 에이전트 협업. 브라우저 SDK는 "아직 활발히 작업 중"이며 출시일 미정 — 대신 지금은
  CLI를 계속 쓰라고 공식 권장. 우리가 이미 하고 있는 daemon iframe 방식이 이 권장과 일치함.

## 검증된 재현 정확도

- 표/셀 서식/병합/색상: 정상 재현.
- 이미지(PNG/JPEG, 셀 앵커 포함): 정상 재현. 실제 IQC 파일(FE-SEM 그래프, PSD 그래프,
  Al-Tab 모식도면 등)로 확인.
- **EMF 이미지**: (2026-08-24 당시) 재현되지 않는 것으로 확인했었으나, **(2026-08-31
  재확인, 신버전 SDK) 실제로는 렌더링된다** — 다만 아래 "이미지 스케일 버그"에서
  설명하는 크기 문제가 있음. 예전 판단이 부정확했던 것으로 정정.
- **PDF 첨부(OLE 임베디드 객체, 예: "패키저 셸 개체"로 삽입된 문서, 수식은
  `=EMBED("Packager Shell Object","")`)**: 여전히 재현되지 않음(아이콘조차 안 뜸).
  (2026-08-31) 순수 Univer daemon 뷰어(우리 코드 전혀 안 거침, `univer open`으로
  받은 URL을 직접 염)에서도 동일하게 재현됨을 확인 — Proto3(신버전 SDK)만의 문제가
  아니라 CLI/daemon 공통 한계로 보임. Stan에게 리포트 완료, 재현용 redacted 샘플
  파일도 전달.
- **이미지 스케일 버그** (2026-08-31 발견, 신버전 SDK): 실제 IQC 파일(`IQC Data
  Sheet_양식_V1(rev.1)_250926.xlsx`, 음극재 시트)에서 이미지가 원본보다 훨씬 작게
  렌더링되어 앵커 영역 안에 여백이 크게 남는 현상 확인. 원인 분석: 해당 도형들이
  `twoCellAnchor editAs="oneCell"`(위치만 셀 범위로 앵커, 실제 렌더 크기는
  `xfrm/ext`의 고정 EMU 값을 따라야 함)로 저장되어 있는데, CLI import가 이
  `editAs` 속성을 무시하고 앵커 셀 범위 전체를 렌더 프레임으로 취급하는 것으로
  보임(이 파일에 이렇게 앵커된 도형 45개, 전부 동일 증상). Stan에게 리포트 완료,
  redacted 샘플 파일 전달.
- 차트:
  - Column(막대), Pie(파이), Line(선): CLI `execute`로 Facade API(`newChart` →
    `insertChart`)를 통해 생성 시 daemon 뷰어에서 정상 렌더링.
  - Scatter(산점도): 처음엔 렌더링 실패("계열을 추가하여 데이터 시각화를 시작하세요" 빈
    상태)로 보였으나, 원인은 **우리가 `FScatterChartBuilder` 전용 메서드
    `setScatterMapping({ xIndex, yIndex })` 호출을 빠뜨린 것**이었다. 이걸 추가하니
    `execute`로 만든 산점도는 정상 렌더링됨.
  - 다만 **`univer import`로 xlsx를 가져올 때는 원본의 네이티브 산점도 차트(예:
    정규분포 곡선)가 여전히 빈 상태로 남는다** — import가 생성하는 차트 데이터의
    `context`에 `scatterMapping` 필드가 채워지지 않는 것으로 확인(`categoryIndexes: []`,
    `seriesIndexes: [0, 1]`만 있고 `scatterMapping` 없음). 이건 우리 실수가 아니라
    **CLI `import`가 엑셀 네이티브 산점도를 변환하는 로직의 공백**으로 보임. 실제 OQC
    검사 파일(`OQC Data Sheet_NAD26F2-TNP37_260806.xlsx`)의 "Standard Capacity 정규분포"
    등 다수 차트가 이 케이스에 해당해 여전히 빈 화면으로 나옴. Stan에게 공유 예정/공유함.
- 폰트: 원본 xlsx가 테마 폰트(`scheme="minor"`)로 지정한 한글 폰트(예: 맑은 고딕)가,
  CLI import 시 스크립트별 매핑(`Hang`→맑은 고딕)이 아니라 라틴 기본값(`Aptos Narrow` 등)
  으로 잘못 치환되는 버그를 발견. 브라우저 폰트 폴백에 따라 화면에 等线(중국어 기본
  산세리프)로 보이는 경우도 있었음. 급한 이슈가 아니라 리포트는 보류.
  - (2026-08-28 재확인, Proto3/신버전 SDK) 실제 OQC 파일 응답을 까봐서 실측: 워크북
    `styles`에 `_fontScheme: "minor"`인 스타일이 220개 있는데 전부 `ff: "Aptos Narrow"`로
    잘못 들어가 있고, 정확히 `ff: "맑은 고딕"`으로 저장된 건 스타일이 원본에서 폰트를
    직접(테마 아님) 지정한 62개뿐이었음. 즉 CSS 폰트 폴백으로 해결 가능한 문제가 아니라
    (셀 스타일 데이터 자체에 잘못된 폰트명이 박혀 있음) CLI import 버그가 원인이라는 게
    다시 확인됨. 신버전 SDK로 바뀌어도 이 버그는 그대로 재현됨(CLI 쪽 문제라 SDK 버전과
    무관).

## 서버 배포 (2026-08-20)

로컬 daemon 검증 이후 실제 배포 환경(Docker + nginx, blue-green)까지 daemon iframe을
연결하면서 여러 겹의 문제를 겪고 순서대로 해결함. 관련 코드는 전부
`eurocell-mes-be`의 `src/common/middleware/univer-viewer-proxy.middleware.ts`와
`src/modules/quality/shared/univer-cli.service.ts`, 프론트의 `vite.config.ts`(로컬 dev 전용)에 있음.

1. **daemon이 컨테이너 루프백에만 바인딩**: `univer daemon start`는 `127.0.0.1:9123`에만
   붙어서 nginx(별도 컨테이너)가 직접 프록시할 수 없었음(502). daemon을 별도로 노출하는
   대신, daemon과 같은 컨테이너에 있는 **백엔드가 `/univer-viewer` 요청을 받아 내부적으로
   `127.0.0.1:9123`으로 릴레이**하는 프록시 미들웨어를 추가해서 해결.
2. **`univer open`의 `file://` 스킴 버그**: 다른 CLI 명령(import/status/execute)과 달리
   `open`만 `file://` URL을 인식하지 못하고 실행 프로세스의 cwd 기준 상대경로로 잘못
   해석함. `file://` 접두사 없이 순수 OS 절대경로를 넘기도록 우회(`UniverCliService.runOpen`).
3. **daemon 뷰어 URL이 `127.0.0.1` 기준으로 나옴**: daemon이 반환하는 뷰어 URL의 origin이
   `http://127.0.0.1:9123`이라, 브라우저가 그대로 열면 사용자 자신의 PC를 가리켜버림.
   `FRONTEND_ORIGIN` 환경변수를 재사용해 `${FRONTEND_ORIGIN}/univer-viewer${경로}`로
   재조립해서 반환하도록 수정(새 환경변수 도입 없이 기존 것 재사용).
4. **NestJS 미들웨어 라우팅 함정**: `forRoutes('univer-viewer*path')` 같은 이름 붙은
   와일드카드 패턴이 실제로는 전혀 매칭되지 않아 미들웨어 자체가 호출 안 됨
   → `forRoutes('*')`로 바꾸고 미들웨어 내부에서 직접 필터링. 그 다음, `forRoutes('*')`로
   등록된 미들웨어는 내부적으로 하위 라우터에 마운트되어 `req.path`가 항상 `'/'`로 찍히는
   것도 확인 → 반드시 `req.originalUrl` 기준으로 필터링해야 함.
5. **daemon HTML의 정적 리소스가 절대경로(`/assets/...`)**: 브라우저가 `/univer-viewer`
   접두사 없이 그대로 요청해서 SPA 폴백(index.html)이 응답 → MIME 에러
   (`Expected a JavaScript-or-Wasm module script`). HTML 응답을 가로채 `src=`/`href=`의
   절대경로를 `/univer-viewer` 접두사로 재작성.
6. **daemon의 JS 번들 자체도 `/uf/...`, `/assets/...`를 문자열로 하드코딩 호출**
   (동적 import, API fetch 등): HTML 재작성만으로는 못 잡음. **nginx에서 `/assets`를
   통째로 열면 프론트 자신의 빌드 결과물(`dist/assets/*.js`)과 경로가 겹쳐 프론트 화면이
   깨지는 위험**이 있어(실제로 확인됨) 그 방식은 폐기. 대신 **HTML뿐 아니라 JS
   응답 본문까지 가로채서** 같은 방식으로 절대경로 문자열을 재작성하도록 확장. 이 방식이면
   nginx는 `/univer-viewer` location 하나만 있으면 됨 (`/assets`, `/uf` 별도 location 불필요).
7. **daemon의 immutable 캐시 헤더로 재작성 결과가 캐싱 안 됨**: daemon이 정적 자산에
   `Cache-Control: public, max-age=31536000, immutable`을 붙이는데, 이걸 그대로 브라우저에
   전달하면 배포 후에도 브라우저가 예전(재작성 안 된) 캐시를 계속 씀. 재작성 대상 응답에는
   `Cache-Control: no-store`를 강제하고 `etag`를 제거해서 해결. (디버깅하며 이 문제를
   "배포가 안 됐다"로 착각하고 한참 헤맴 — 실제로는 코드/배포 다 정상이었고 브라우저
   캐시만 문제였음. 컨테이너 안에서 `curl`로 직접 응답을 확인해서 서버 사이드는 문제
   없다는 걸 먼저 확정한 뒤에야 캐시라는 걸 알아챔.)
8. **일부 동적 import 청크가 400 Bad Request**: 브라우저가 보낸 요청 헤더
   (`req.headers`)를 통째로 daemon에 전달하면서, daemon이 거부하는 조건부/부분요청 헤더
   조합(추정: Range, If-None-Match 등)이 섞여 특정 청크 요청만 실패. 필요한 헤더만
   화이트리스트로 선별해서 전달하도록 수정.

**교훈**: daemon 프록시 디버깅은 브라우저 콘솔/네트워크 탭만 보고 판단하지 말고,
반드시 **컨테이너 안에서 `curl`/`node -e`로 nginx→백엔드→daemon 각 구간을 하나씩
직접 찔러서** 어느 레이어까지 정상인지 확정한 다음 좁혀나가는 게 훨씬 빠르다. 이번에도
브라우저 캐시 때문에 "배포가 안 됐다"고 여러 번 오판할 뻔했다가, 컨테이너 내부 curl로
서버 사이드가 이미 정상이라는 걸 먼저 확인하고 나서야 원인을 좁혔다.

이후 배포 환경에서 추가로 발견/수정한 프록시 버그 (같은 미들웨어 파일):

9. **`req.headers`를 통째로 전달하면서 값이 `undefined`인 헤더가 섞여 500 에러**:
   `Invalid value "undefined" for header "accept"` — Node의 `http.request`는 헤더 값이
   `undefined`면 예외를 던진다(브라우저가 `accept` 등을 안 보내는 요청, 특정 동적 import
   에서 발생). 값이 실제로 존재하는 헤더만 골라 담도록 수정.
10. **슬래시 없는 상대경로 재작성 시 이중 슬래시 버그**: Vite의 `__vite__mapDeps`/
    `preload-helper`는 상대경로 문자열(`"assets/xxx.js"`, 슬래시 없음)을 받아 내부적으로
    `'/' + e`로 절대경로화하는 하드코딩된 로직을 쓴다(`import.meta.url`이나 `<base>`
    태그는 전혀 참조하지 않음 — `<base href="/univer-viewer/">` 삽입 시도는 그래서 효과
    없었고 롤백함). 이 상대경로 문자열을 `/univer-viewer/assets/...`(슬래시로 시작)로
    바꾸면 최종적으로 `'/' + '/univer-viewer/...'` = `//univer-viewer/...`(슬래시 2개,
    `ERR_NAME_NOT_RESOLVED`)가 되어버림. `univer-viewer/assets/...`(슬래시 없이)로 바꿔야
    그 `'/'+` 연산 후 정확한 경로가 나온다.
11. 위 9, 10을 겪으며 `./ko-KR-xxx.js` 같은 **진짜 상대경로 동적 import**(점-슬래시로
    시작, ESM 네이티브 문법)는 건드리지 않아야 한다는 것도 확인 — 이건 그 import를
    실행하는 모듈 자신의 로드 URL을 기준으로 브라우저가 알아서 해석하므로, 메인 스크립트
    (`human-*.js`)만 `/univer-viewer/assets/...`로 정확히 로드되면 문제없이 따라온다.

## 워터마크 근본 원인 확정 (Univer 측 확인, 2026-08-20)

- 로컬(`127.0.0.1`) 직접 접속은 워터마크 없음, 배포 서버의 사설 IP(회사 공유기망,
  `192.168.x.x`)로 프록시하면 동일한 daemon·동일한 파일인데도 워터마크가 뜨는 현상을
  실측으로 확인. 브라우저 JS를 리버싱해서 `x-univer-host` 헤더가 `{ time,
  domain: location.domain }`을 서명해 매 API 호출마다 보낸다는 것까지 확인.
- Univer(Stan)에게 문의한 결과 **공식적으로 확인됨**: "자체 도메인을 쓰면 워터마크가
  뜨는 게 맞는 동작이고, 로컬에서는 뜨면 안 된다"고 확인. 이건 **CLI가 예전 Univer Pro
  SDK 코드베이스 위에 만들어져 있어서, SDK 시절부터 있던 도메인 검증 로직을 그대로
  물려받은 것**이라고 설명함. 즉 우리 쪽 프록시/설정 문제가 아니라 CLI의 의도된(그러나
  안내되지 않았던) 라이선스 동작이었음이 확정.
- **1개월짜리 임시 라이선스를 제공받기로 함** (요청 완료, 발급 대기 중). 필요시 연장
  요청 가능하다고 안내받음.
- Univer 측이 우리 사용 사례(제품/요구사항/통합 방식)에 관심을 보여 공유함: 여러 팀에
  흩어진 xlsx를 통합 관리하는 사내 시스템, 기본 읽기 전용이되 필요시 단일 사용자 편집
  가능(동시 편집 없음), 지금은 daemon+iframe이지만 정식 SDK 출시되면 전환 예정.
- (2026-08-20 기준) Univer가 "다음 주 정식 SDK 출시, 더 개발자 친화적"이라고 재확인.
  지난 예고("다음 주 SDK")가 실제로는 CLI 정식 런칭(Office Harness)으로 나왔던 전례가
  있어 이번에도 일정이 그대로 지켜질지는 불확실 — 임시 라이선스로 지금 구조를 유지하며
  기다리는 쪽으로 결정.

## 라이선스 발급 후에도 워터마크 해결 실패 (2026-08-21 ~ 08-24)

- 이메일로 `license.zip` 수신. 안에 `license.txt`(`<id>-1-<base64 JSON payload>-<서명>-
  <타임스탬프>` 형태의 긴 서명 토큰, payload를 디코딩해 `dm: ["192.168.0.164",
  "192.168.0.41"]`로 두 IP가 정확히 포함된 것 확인)와 `licenseKey.txt`(훨씬 짧은
  랜덤 문자열) 두 파일이 있었음. 어느 값을 `univer config set univerRuntime.license`에
  넣어야 하는지 CLI 문서에 안내가 없어 Stan에게 크로스체크 질문 → "license.txt 맞다"
  확인받음.
- 그런데도 `192.168.0.41`(사설 IP) 경유 접근 시 워터마크가 계속 재현됨. 다음 조합을
  전부 시도했지만 전혀 해소 안 됨:
  - `license.txt` 값 / `licenseKey.txt` 값 각각 단독으로 설정
  - CLI 0.4.3 / 0.4.4(Stan이 "워터마크 관련 fix"라며 안내한 버전) 양쪽
  - 매 시도마다 `univer daemon stop && start`로 재기동, 새 worktree로 캐시 영향 배제
  - Sheet 파일뿐 아니라 Doc 파일(`.docx`)로도 동일하게 재현 — 파일 종류는 원인이 아님
- 값 자체가 정확한지 직접 검증: `univer config get`으로 저장값이 원본과 바이트 단위로
  일치함을 확인. 0.4.4 daemon이 서빙하는 JS 번들도 직접 까봄 — 도메인 검증 로직
  (`{ time, domain: location.domain }`을 서명해 `x-univer-host` 헤더로 보내는 것)은
  0.4.3과 완전히 동일하게 남아있었고, 그 서명에 쓰는 키를 `window.__Key__`에서
  읽어오는데 daemon이 서빙하는 HTML 어디에도 그 값을 주입하는 코드가 없다는 것까지
  확인함 — 즉 서버가 설정한 라이선스가 브라우저 쪽으로 아예 전달되지 않는 것으로 보임.
  이 분석을 Stan에게 전달했으나, Stan이 직접 재현했을 때는 "no issue"라는 답변과 함께
  스크린샷(Doc 파일 열람 화면, 워터마크 없음)을 보내옴 — 포트가 9124였던 점, UI가
  Sheet가 아니라 Doc 레이아웃이었던 점을 근거로 "다른 실행 방식 아니냐"고 되물었으나,
  이후 스스로 재확인해보니 **Doc과 Sheet는 원래 UI 레이아웃이 다른 게 정상**이고
  포트도 daemon이 임의로 잡는 값이라 이 두 근거는 무효였음(성급한 추측이었고, 실제로
  우리 쪽에서도 Doc 파일로 재현해보니 이 환경에서는 Sheet와 동일하게 워터마크가 뜸).
  최종적으로는 "값 일치 확인, 재현 스크린샷(버전/설정/워터마크 한 화면)"만 사실로
  남기고 그 이상의 추측은 보내지 않는 방향으로 정리함.
- **교훈**: 벤더에 보내는 원인 분석 메시지에 "~로 보인다", "~것 같다" 수준의 추측
  (예: 포트 차이, UI 차이)을 근거로 세우면, 나중에 그 추측이 틀렸을 때 정정하는 비용이
  더 크다. 실측 사실(값 일치 여부, 버전, 재현 스크린샷)과 추측을 분리해서, 확실한 것만
  먼저 전달하는 게 더 빠르게 수렴한다.

## SDK 대기로 결정 (2026-08-24)

- Stan이 "SDK가 이번 주(1~2일 내) 출시 예정"이라고 안내하며, daemon 워터마크 버그를
  계속 팔지 SDK를 기다릴지 물어옴.
- daemon 라이선스 워터마크 원인이 여러 차례 시도에도 해소되지 않았고, 이 daemon
  iframe 구조는 애초에 "SDK 정식 출시 전까지의 임시 방편"으로 시작한 것이었으므로,
  **SDK 출시를 기다리기로 결정**. 계속 daemon 버그를 파고드는 것보다 새 SDK로 바로
  통합하는 게 더 합리적이라고 판단.
- 단, "다음 주 SDK"라는 예고가 과거에도 있었고 그때는 실제로 CLI 정식 런칭(Office
  Harness)으로 나왔던 전례가 있어, 이번 일정도 정확히 지켜질지는 불확실.

## 워터마크 진짜 원인 발견: 우리 쪽 프록시 설정 누락 (2026-08-24)

- SDK 대기로 결정한 뒤, Stan의 엔지니어가 "daemon 뷰어가 실제로 라이선스 config를 받고
  있는지 DevTools Network에서 `runtime-config` 요청의 `license` 필드를 확인해달라"고
  재요청. 이전까지는 "CLI의 의도된 도메인 검증 로직" 자체를 의심했지만, 이번엔 뷰어가
  라이선스 값을 실제로 *받고 있는지*를 짚은 것이 결정적이었다.
- 검증 순서:
  1. `127.0.0.1:9123/runtime-config`에 직접 요청 → `license` 필드 정상 포함.
  2. `192.168.0.41/univer-viewer/runtime-config`(프록시 접두사 포함 경로)로 curl →
     역시 정상.
  3. 그러나 브라우저에서 실제 daemon 뷰어를 열고 DevTools Network(XHR/fetch)를 보니,
     daemon 클라이언트 JS가 실제로 호출하는 요청은 `GET http://192.168.0.41/runtime-config`
     — **`/univer-viewer` 접두사 없이** 나가고 있었다. 다른 모든 daemon 요청(`/univer-viewer/uf/...`)
     과 달리 이 요청만 예외적으로 절대경로 루트를 호출하는 방식.
  4. 이 경로가 `univer-viewer-proxy.middleware.ts`의 `DAEMON_NATIVE_PATH_PREFIXES`
     (`['/assets/', '/uf/']`)에 없어서 프록시를 그냥 통과(`next()`)했고, 결국 프론트
     서버(Vite dev / 배포 시 프론트 컨테이너)가 자신의 SPA 폴백(`index.html`)으로
     응답하고 있었다. 실제로 이 요청의 응답을 확인해보니 `content-type: text/html`에
     유로셀 MES 앱의 `index.html`(React Refresh 스크립트, `/src/main.tsx` 등)이 그대로
     찍혀 있었다 — JSON도 아니고 daemon 응답도 아니었다.
  5. 즉 daemon과 백엔드 프록시 자체는 (curl로는) 항상 정상적으로 license를 반환했지만,
     **브라우저의 실제 클라이언트 JS는 이 요청 경로가 프록시 화이트리스트에서 빠져 있어
     license 값을 한 번도 전달받지 못하고 있었다.** 이게 몇 주간 워터마크가 계속
     재현된 진짜 원인이었다 — CLI의 "의도된 도메인 검증"이 원인이 아니라, 우리 쪽
     프록시 설정 누락이었다.
- 수정: `DAEMON_NATIVE_EXACT_PATHS = ['/runtime-config']`를
  `univer-viewer-proxy.middleware.ts`에 추가(접두사 매칭이 아니라 정확히 일치하는
  단일 전역 엔드포인트라 별도 처리), 로컬 `vite.config.ts`에도 동일하게
  `/runtime-config` 프록시 규칙 추가.
- 로컬 dev 환경에서 먼저 재검증: 백엔드/프론트 dev 서버 재기동 후 daemon 뷰어를 다시
  열어 `/runtime-config` 요청을 확인 — `content-type: application/json`,
  `x-powered-by: Express`로 daemon 자체 응답이 정상적으로 오고, 응답 본문에 실제
  `license` 값(1개월 임시 라이선스 토큰)이 포함됨을 확인. 화면에도 워터마크가 사라짐을
  확인.

### 배포 환경까지 반영 (2026-08-24)

- 배포 환경(Docker+nginx blue-green)에 `UNIVER_LICENSE` 환경변수를 설정하고 코드를
  배포했는데도 워터마크가 계속 떠서 추가로 원인을 좁혔다. 순서대로 확인:
  1. `docker exec`로 백엔드 컨테이너(`eurocell-mes-be-blue`)에 접속해 `printenv
     UNIVER_LICENSE`, `univer config get univerRuntime.license --json` 모두 정상
     값 확인 → 환경변수 주입과 config 반영 자체는 문제없었음.
  2. `univer daemon status --json`도 `running` 정상.
  3. 컨테이너 안에서 `node -e "http.get('http://127.0.0.1:9123/runtime-config', ...)"`
     로 daemon에 직접 요청 → **"Not found"**. daemon 자체가 이 엔드포인트를 모르고 있었다.
  4. `univer --version` 확인 → 배포 컨테이너는 **0.4.0**, 로컬 PC는 **0.4.4**. 원인은
     `Dockerfile`의 `RUN npm install -g univer-cli`가 버전을 고정하지 않아서, 이미지가
     처음 빌드됐을 때의 `latest`(0.4.0)가 캐시된 레이어에 그대로 굳어 있었던 것. 로컬은
     그 사이 별도로 CLI를 업그레이드해서 0.4.4였고, `runtime-config` 엔드포인트는 0.4.4
     이후에 추가된 기능이라 0.4.0에는 아예 없었다.
  5. `Dockerfile`에서 `univer-cli@0.4.4`로 버전 고정.
  6. 그런데 브라우저에서 직접 `http://192.168.0.164/runtime-config`를 열어보니 **200
     OK인데 응답이 유로셀 MES 프론트 앱의 `index.html`**이었다 — 로컬 dev에서 겪었던
     것과 동일한 증상. nginx conf를 확인해보니 **`location /univer-viewer/`만
     백엔드로 프록시하고, 그 외 전부(`location /`, `/runtime-config` 포함)는 프론트
     컨테이너로 가도록** 되어 있었다. 즉 백엔드 미들웨어 코드가 아무리 `/runtime-config`
     를 처리하도록 고쳐도, **nginx 단계에서부터 이 요청이 백엔드로 전달되지 않고
     있었던 것**이 배포 환경에서의 진짜 원인.
  7. nginx conf에 `location = /runtime-config { proxy_pass
     http://eurocell-mes-be-active:8080/runtime-config; ... }`를 `/univer-viewer/`와
     같은 프록시 헤더 설정으로 추가하고 리로드 → 브라우저에서 `/quality/iqc-proto3`
     화면을 다시 열어 워터마크 없이 정상 렌더링됨을 최종 확인.
- **정리하면 원인은 두 겹이었다**: (1) `Dockerfile`이 `univer-cli` 버전을 고정하지
  않아 배포 이미지가 `runtime-config`를 지원하지 않는 구버전(0.4.0)에 머물러 있었던
  것, (2) 설령 버전이 맞아도 nginx conf에 `/runtime-config` location이 없어서 이
  요청이 애초에 백엔드까지 도달하지 못했던 것. 로컬 dev에서 겪은 문제(Vite 프록시
  누락)와 증상은 같았지만 배포 환경에서의 실제 원인은 nginx 설정 쪽이었다.
- **결론**: 우리 쪽 인프라 설정(이미지 버전 고정 누락 + nginx 라우팅 누락) 두 가지가
  겹쳐서 라이선스가 브라우저까지 전달되지 못했던 것이 몇 주간 워터마크가 재현된 진짜
  원인이었다. CLI의 도메인 검증 로직 자체는 정상 동작이었고, Univer 측 문제가 아니었다.

## SDK Developer Preview 출시 안내 (2026-08-27)

- Stan이 SDK Developer Preview 출시를 안내(`https://office.univer.ai/llms.txt`),
  "이제 막 실험해볼 수 있는 단계이고 아직 다듬어지지 않은 부분이 있을 수 있다"는
  코멘트와 함께. 실제로 설치/실행해서 검증한 것은 아직 없음 — 직접 사용해보고
  판단 필요.
- (2026-09-04) Univer 팀이 이메일로도 동일한 소식을 정식 공지("Univer Office SDK"
  런칭, `office.univer.ai/getting-started`)로 재발송. 우리는 이미 아래 검증들을
  통해 실사용 전환까지 마친 상태라 특별한 조치 불필요, 참고만 함.

## 신버전 SDK 실제 채택: Proto2/Proto3 구조 정리 (2026-08-28)

Proto3(신버전 SDK) 심화 검증까지 문제없음을 확인한 뒤, **"SDK 대기" 결정을
번복하고 신버전 SDK를 실제로 메인 코드에 통합**하기로 했다. 다음 순서로 정리:

1. **완전 삭제**: 옛 `iqc-proto`(최초 프로토타입, 차트 미지원), 옛 `iqc-proto2`
   (DB 워크북 방식), IQC 검사 화면의 `WorkbookAttachment`(원본 엑셀 첨부·보관
   기능) — 백엔드 모듈/엔티티/컨트롤러, 프론트 화면/API 전부 삭제. DB 테이블은
   `synchronize`가 파괴적 동작(자동 DROP)을 하지 않는 것을 확인한 뒤 사용자가
   수동으로 정리하기로 함.
2. **번호 승격**: daemon iframe이던 옛 Proto3 → **Proto2**, 신버전 SDK이던 옛
   Proto4 → **Proto3**로 재배치(메뉴, 라우팅, 파일명, 클래스명 전부 변경).
3. **redi 중복 로드 충돌 재확인 및 근본 해결**: 신버전(`1.0.0-beta.2`)을 npm
   alias(`npm:@univerjs/...`)로 구버전(`0.25.1`)과 같은 트리에 설치했을 때
   `@univerjs-pro/*` 각 패키지가 `@univerjs/core`, `@wendellhu/redi`를 서로 다른
   물리 경로에 중복 설치(버전도 `redi@1.1.1` vs `1.1.2`로 달라 npm이 dedupe
   불가)해서 렌더링이 깨지는 것을 실측 확인 — 처음엔 `proto3-app/`을 별도 pnpm
   프로젝트로 완전히 격리하고 메인 앱에서는 iframe(`postMessage`)으로만 붙이는
   방식으로 우회했으나, **구버전 SDK를 쓰는 화면이 하나도 안 남을 때까지 전부
   정리하고 나니 신버전만 유일한 버전이 되어 npm이 정상적으로 단일화**할 수
   있게 됨(`@univerjs/core` 물리 설치 1개로 확인). 이후 iframe/pnpm 격리
   구조(`proto3-app/`)를 완전히 걷어내고 Proto3를 메인 앱 npm 트리에서 직접
   렌더링하도록 재작성.
4. 이 과정에서 실제 서비스 화면(`iqc/components/WorkbookAttachment.tsx`, IQC
   검사 항목의 원본 엑셀 첨부 기능)도 구버전 SDK를 쓰고 있던 것을 발견 —
   npm 단일 트리 통일을 위해 이 기능 자체를 삭제하기로 결정(사용자 지시).
5. 정리 후 재검증 과정에서 두 가지 새 버그를 더 발견:
   - `@univerjs/preset-sheets-core/lib/index.css` import 누락으로 리본/레이아웃
     전체가 깨지는 CSS 버그(우리 실수, 추가해서 해결).
   - `preset-sheets-advanced`가 `preset-sheets-core`/`preset-sheets-drawing`과
     달리 자체 로케일(`preset-sheets-advanced/locales/*`)을 명시적으로
     병합해주지 않으면, 차트 타입 드롭다운 등에 `sheets-chart-ui.chartTypes.column`
     같은 i18n 키 원문이 그대로 노출되는 버그 발견. `mergeLocales`에 추가해서
     해결(우리 쪽 코드 수정만으로 해결 가능했지만, 문서화 누락으로 판단해
     Stan에게도 리포트).

## 남은 과제

1. **daemon iframe 코드는 삭제하지 말고 보존**: `eurocell-mes-be`의
   `univer-viewer-proxy.middleware.ts`, `univer-cli.service.ts`의 daemon 관련 부분,
   프론트의 `vite.config.ts` 로컬 프록시 설정. SDK가 늦어지거나 기대에 못 미치면
   이 경로로 다시 돌아올 수 있다.
2. **인증 연동**: daemon 뷰어 자체엔 인증이 없음. 지금은 백엔드의 `SessionAuthGuard`가
   업로드 API(`/quality/iqc-proto3/upload`)만 보호하고, 일단 뷰어 URL을 발급받으면 그
   URL 자체는 인증 없이 열람 가능한 구조. daemon 경로를 실사용하게 되면 검토 필요.
3. **CLI 자체 버그 2건**: 산점도 import 시 `scatterMapping` 누락, 폰트 테마(`scheme="minor"`)
   매핑 오류. 전자는 Univer 측에 공유했고 엔지니어링팀에 전달됐다는 답변을 받음. 후자는
   급한 이슈가 아니라 리포트 보류 중. 둘 다 우리 쪽에서 우회할 방법은 없음(원인이 CLI 내부).
4. SDK가 나오면 이번에 겪은 문제들(도메인 워터마크, daemon 프록시의 여러 우회 로직)이
   얼마나 해소되는지, 그리고 편집 가능 여부/인증 연동이 SDK에서는 어떻게 되는지 재검토.

## 결론 / 다음 행동 (2026-09-04 기준 최신)

- **daemon(현 Proto2)**: 표/이미지/대부분 차트 정상, 프록시 버그 전부 수정,
  라이선스 워터마크 문제도 원인 규명 및 로컬/배포 환경 모두 해결 확인 —
  기능적으로 실사용 가능한 상태로 완성됐으나, 신버전 SDK로 갈아탄 이후로는
  daemon 경로 코드를 보존만 하고 적극적으로 쓰지 않는 쪽으로 방향이 바뀜.
- **신버전 SDK(현 Proto3, `@univerjs/preset-sheets-advanced@1.0.0-beta.2`)로
  실제 전환 완료**: "SDK 출시를 기다리겠다"던 이전 결정을 번복하고, 검증이
  끝난 신버전 SDK를 메인 앱 npm 트리에 직접 통합했다. 이 과정에서 구버전
  SDK를 쓰던 다른 화면(옛 Proto, 옛 Proto2, IQC 검사 화면의 원본 엑셀 첨부
  기능)을 전부 정리해서 npm 단일 트리로 통일했고, redi 중복 로드 충돌
  문제도 구버전을 완전히 제거함으로써 근본적으로 해소됨.
- 신버전 SDK로 넘어오면서 CSS 누락(우리 실수), 로케일 미병합(문서화 누락),
  이미지 스케일 버그(`editAs="oneCell"` 무시), OLE 미표시(daemon에서도
  동일 재현, CLI 공통 문제) 등을 추가로 발견·정리했고, 후자 셋은 Stan에게
  민감정보 제거 샘플 파일과 함께 리포트 완료(2026-08-31, Stan이 "엔지니어가
  살펴보겠다"고 회신, 진행 상황 확인 대기 중).
- 남은 CLI 자체 버그: 산점도 import 시 `scatterMapping` 누락, 폰트 테마
  매핑 오류(둘 다 Stan에게 리포트 완료), OLE 미표시, 이미지 스케일 버그.
  전부 우리 쪽에서 우회할 방법 없이 CLI/SDK 쪽 수정을 기다려야 하는 항목들.
- 인증 연동은 여전히 미검토 상태(daemon 뷰어/신버전 SDK 화면 모두 뷰어
  자체엔 별도 인증 없음, 업로드 API만 세션 가드로 보호).

## Proto3(신버전 SDK) 심화 검증 (2026-08-28)

Proto2/Proto3 정리 후, Proto3(iframe 없이 npm 단일 트리로 직접 렌더링)가 실사용
전환에 문제없는지 세 가지를 추가로 확인했다.

1. **이미지(drawing) 렌더링**: 실제 IQC 파일(`IQC Data Sheet_UFC-L37B_V5.10
   (NAE26E1-TNP37)_260529.xlsx`)로 확인. 이 파일에는 PSD 그래프, Half cell
   충방전 그래프가 셀에 이미지로 삽입되어 있는데, 좌우 두 컬럼(측정값/Reference)
   모두 정상 렌더링됨. `UniverSheetsDrawingPreset()`을 preset 목록에 추가해둔
   덕분(이전에 UI 레이아웃 버그를 고치며 이미 추가함).
2. **차트 종류별 렌더링**: Column(기존 확인)에 이어 Pie, Line을 Facade API
   (`newChart` → `insertChart`)로 직접 삽입해서 확인. 처음엔 텍스트 셀(예:
   "등급"/"내용" 헤더)을 소스 범위로 잡아 "Add a series to start visualizing
   your data"(빈 상태)가 떴는데, 원인은 소스 범위가 숫자 데이터가 아니었던
   것 — 실제 숫자 컬럼(예: 기준용량 Ave/Max/Min/Stdev)으로 범위를 바꾸니 Pie
   (범례/라벨/색상 정상), Line 둘 다 정상 렌더링됨. Univer 자체의 문제가 아니라
   테스트 스크립트의 소스 범위 실수였음.
3. **다중 파일 전환(메모리 누수 확인)**: 같은 화면에서 OQC → IQC → OQC로
   연속 3회 파일을 갈아끼우면서 `document.querySelectorAll('canvas').length`
   (항상 3개로 유지, 누적 안 됨)와 `performance.memory.usedJSHeapSize`(약
   270~286MB 사이에서 완만히 오르내림, 급격한 누적 증가 없음)를 확인. 콘솔
   에러도 매 전환마다 없었음. `renderWorkbook`이 매번 `univer.dispose()`
   호출 후 `container.innerHTML = ''`로 정리하고 새로 `createUniver`하는
   방식인데, 이게 제대로 동작하는 것으로 보임.

세 가지 모두 문제없이 확인되어, Proto3(신버전 SDK) 구조가 daemon(Proto2)을
대체할 실사용 후보로서 기능적 결함이 없음을 추가로 확인했다. 남은 것은 여전히
CLI 자체 버그(산점도, 폰트 매핑)뿐이며 이건 SDK를 어느 쪽으로 쓰든 동일하게
남는 문제다.

## CLI 0.7.1 실제 업그레이드 재검증 (2026-11-23)

2026-08-31 이후 Stan으로부터 추가 답변 없이 약 3개월간 대기 상태였다가, CLI
버전을 다시 확인해보니 로컬 설치본은 `0.4.4`에 머물러 있고 npm `latest`는
`0.7.1`까지 올라가 있었다. 체인지로그만으로는 버그 수정 여부를 확신할 수
없어, 실제로 0.7.1을 설치해 동일 테스트 파일로 재검증했다.

### 프론트 SDK 1.6.0 업그레이드 (별건)

- `@univerjs/core`, `@univerjs/presets`, `preset-sheets-core`,
  `preset-sheets-drawing`, `preset-sheets-advanced`, `@univerjs-pro/license`를
  `1.0.0-beta.2` → `1.6.0`으로 실제 업그레이드. TypeScript 호환성 문제 없음,
  redi 중복 로드 재발 없음(물리 설치 1개 유지).
- 라이선스가 만료된 상태(`ud` 필드 디코딩 결과 2026-09-22 만료 확인)라
  워터마크 재현은 당연한 결과. 새 콘솔 에러 2건 발견(치명적이지 않음,
  렌더링엔 영향 없음):
  - `ResourceManagerService loadResources error TypeError: Cannot convert
    undefined or null to object` (`univer.createUnit()` 호출 지점)
  - `The chart header configuration is invalid or unavailable.` (산점도 차트
    개수만큼, OQC 파일 기준 3회 반복 — 기존에 "빈 상태 UI"로 보이던 증상이
    콘솔 경고로 형태만 바뀐 것으로 추정, 근본 원인은 동일)
- 백엔드의 `univer-cli`(별도 버전 체계, 이번 업그레이드와 무관)가 그대로라,
  workbookData 응답이 바이트 단위로 완전히 동일함을 실측 확인(폰트 매핑 버그
  수치까지 정확히 일치) — 프론트 SDK 버전은 CLI import 버그와 무관하다는 걸
  재확인.

### CLI 0.7.1 설치 과정에서 겪은 문제

- 전역 npm prefix 혼란: `C:\Program Files\nodejs`가 nvm(Windows, Author
  Software 배포판)이 관리하는 symlink였고, `AppData\Roaming\npm`에 남아있던
  구버전 shim이 PATH상 먼저 잡혀 `univer --version`이 계속 `0.4.4`로 나옴.
  Roaming\npm의 구버전 shim/모듈 직접 삭제 후 해결.
- **daemon 기동 실패(`DAEMON_START_TIMEOUT`), 진짜 원인은 신규 라이선스 키
  요구사항**: daemon 진입 스크립트(`dist/daemon.js`)를 직접 node로 실행해
  에러 메시지를 추적한 결과, 로컬 CLI config(`univerRuntime.license`)에
  저장돼 있던 실제 Eurocell 라이선스가 **기본값이 아닌 라이선스가 설정되면
  `univerRuntime.licenseKey`(`UNIVER_LICENSE_KEY`)가 반드시 있어야 한다**는
  0.7.1의 새 요구사항에 걸려 `CONFIG_INVALID_VALUE` 에러로 daemon 자체가
  기동을 거부하고 있었던 것. `univer config unset univerRuntime.license`로
  config를 비워 내장 기본(개발자) 라이선스로 fallback시키자 daemon이 정상
  기동함. **0.4.4에는 없던 요구사항이며, 기존 라이선스엔 대응되는 키가 없어
  더 이상 그 라이선스로 CLI를 못 쓰는 상태 — Stan에게 리포트 완료(아래).**

### 버그 재검증 결과 (OQC/IQC 테스트 파일, 백엔드와 동일한
`import` → `worktree add` → `execute 'workbook.save()'` 파이프라인 사용)

- **한글 폰트 매핑: 미해결.** 282개 스타일이 여전히 `ff: "Aptos Narrow"`로
  하드코딩. 추가로 `_fontScheme` 메타데이터 필드 자체가 0.7.1 스키마에서
  완전히 제거되어, 우회 식별 수단도 사라짐(단, 프론트 코드가 이 필드에
  의존한 적은 없어서 당장 영향은 없음).
- **산점도 차트: 미해결.** `chartType: 64`(scatter) 차트 전수(9개) 전부
  `scatterMapping` 필드 여전히 누락. 0.4.4와 동일.
- **이미지 스케일(`editAs="oneCell"`): 해결 확인.** 원본 xlsx의
  `twoCellAnchor editAs="oneCell"` 45개 전수 검사 결과, CLI 추출 데이터의
  `transform.scaleX/scaleY`가 전부 1이고 EMU→px 환산값이 원본
  `<a:ext cx/cy>`와 정확히 일치. Proto3 실제 브라우저 렌더링으로도 재확인
  (이미지가 셀 범위에 맞게 정상 비율로 표시됨).
- **OLE 임베디드 객체(PDF): 해결 확인.** CLI 추출 단계에서 OLE 객체 5건
  전부 `status: "ready"`로 PDF 바이너리 데이터까지 정상 포함. Proto3 실제
  브라우저 렌더링에서도 빨간 PDF 아이콘 + 파일명으로 정상 표시되고
  Preview/Download/Rename/Delete 메뉴까지 동작 확인(기존엔 아이콘조차 안
  떴던 문제).

### 신규 발견 (CLI 쪽 회귀 + 우리 쪽 통합 버그)

- **CLI shim 엔트리 경로 변경으로 백엔드 연동이 깨짐**: 전역 설치되는
  `.cmd` shim이 가리키는 실제 스크립트 경로가 0.4.4의
  `node_modules\univer-cli\bin\univer.js`에서 0.7.1의
  `node_modules\univer-cli\dist\bin.js`로 바뀜. `UniverCliService`
  (`resolveUniverCommand`, `univer-cli.service.ts:44`)가 구버전 경로만
  매칭하는 정규식을 쓰고 있어서, 실제로는 CLI가 설치돼 있는데도 "Univer
  CLI가 설치되어 있지 않습니다" 에러가 났다. **검증 목적으로 정규식을
  신구 경로 둘 다 매칭하도록 임시 수정**(`bin\\univer|dist\\bin` 중 하나
  매치, TODO 주석 포함) — 아직 정식 PR은 아님, 버전 전환을 어떻게 가져갈지
  결정 후 정리 필요.
- 위 라이선스 키 요구사항, shim 경로 변경 둘 다 Stan에게 리포트 완료
  (2026-11-23, Discord DM). 기존 버그 수정 확인/미해결 내역과 함께
  전달했고, 추가로 새 요금제(Freemium/Business/Enterprise) 관련 라이선싱
  문의(사내 전용·비상업 사용이 어느 티어에 해당하는지)도 같이 보냄 — 답변
  대기 중.

### 결론 (2026-11-23 기준 최신)

- CLI 0.7.1에서 이미지 스케일, OLE 버그는 해결 확인. 폰트 매핑, 산점도
  버그는 여전히 미해결.
- CLI 신버전이 라이선스 키를 추가로 요구하게 되면서, 기존에 받았던 임시
  라이선스로는 더 이상 CLI를 못 쓰는 상태가 됨 — 단순 버그 수정 확인을
  넘어 **라이선싱 자체를 다시 정리해야 하는 상황**으로 바뀜.
- Stan 답변(라이선스 조건/비용)에 따라 다음 방향 결정 예정:
  (a) 무료로 내부용 인정되면 현 구조 유지, (b) 유료인데 감당 가능하면 결제
  후 유지, (c) 비용 부담되면 자체 구현(SheetJS 파싱 + 직접 렌더링/차트) 검토
  — 단, 자체 구현은 엑셀 포맷 복잡도(테마 폰트, OLE, 차트별 매핑 등)를
  감안할 때 범위를 크게 좁히지 않으면 상당한 개발 공수가 예상된다는 점을
  전제로 함.

## 자체 구현(IQC Proto4)과 Proto3 비교 (2026-12-03)

위 (c)안인 자체 구현을 IQC Proto4로 만들었다. 백엔드가 ExcelJS와 zip 직접
파싱으로 xlsx를 JSON으로 바꾸고, 프론트가 HTML 테이블, Chart.js, 절대 배치로
그린다. Univer 패키지와 라이선스에 의존하지 않는다. Proto2, Proto3 코드는
그대로 두었다.

### 비교 결과 (OQC 파일 1개)

Proto3를 실행하려고 로컬 CLI를 0.7.1에서 0.4.4로 낮췄다. 0.7.1은 실행 경로가
`dist\bin.js`로 바뀌어, 현재 백엔드 코드로는 "Univer CLI가 설치되어 있지
않습니다" 오류가 난다.

| 항목 | Proto3 | Proto4 |
|---|---|---|
| 라이선스 | "Univer Pro License Required" 워터마크 표시 | 필요 없음 |
| 차트 | 확인한 Grading, 치수, 중량 시트의 차트 영역이 빈 화면 | 표시됨 |
| 업로드 요청 시간 | 약 11.3초 | 약 1.7초 |
| 응답 크기 | 약 3.6MB | 약 0.74MB |

- 시간과 크기는 한 번씩 잰 값이다. Proto3 시간에는 CLI 첫 실행 준비가 포함됐을
  수 있다.
- Proto3의 빈 차트가 라이선스 때문인지 CLI 변환 때문인지는 확인하지 않았다.
- Proto3의 스프레드시트 기능(셀 선택, 확대 등)은 Proto4에 없다. Proto4는 열람
  화면이다.
- 판단: IQC 열람 화면은 Proto4 채택을 권장한다. Proto4는 프론트와 백엔드 코드를
  직접 유지보수해야 한다.

### 실제 파일로 확인하며 보완한 항목

IQC 3개, 워크시트와 최종검사 등 Downloads의 xlsx로 확인했다. 모든 파일을 화면으로
비교한 것은 아니고, 일부는 파싱 결과와 파일 구조만 확인했다.

- 비트맵 EMF 그림(Half cell 그래프): 안의 비트맵을 PNG로 변환
- 그림 자르기(`srcRect`)
- 조건부 서식: 특정 텍스트 포함, 셀 값 비교, 자기 셀을 상수와 비교하는 AND
  수식, 데이터 막대
- 긴 글자의 빈 셀 넘침, 데이터 범위 밖의 열과 행 확장
- 글자 조각의 위, 아래 첨자
- 연결만 한 OLE 개체: 파일 이름과 Excel에서 포함시키는 방법 안내
- `xdr:` 접두사가 없는 도면 XML(업로드 실패 해결)
- 그룹 도형 안의 그림과 도형
- 가로 막대 차트가 비던 문제, 차트 전용 시트(chartsheet)
- 표시할 수 없는 EMF, WMF 그림 자리의 안내 상자
- 큰 시트는 보이는 행만 그림: 5,392행 시트를 여는 시간이 약 16.4초에서 약 0.6초로
  줄었다. 기준은 행 1,000개 초과이면서 셀 2만 개 초과, 또는 셀 6만 개 초과다.
- 메모: 셀 오른쪽 위의 빨간 삼각형과 마우스를 올리면 나오는 내용
- 틀 고정: 고정한 행과 열이 스크롤해도 남는다. 틀 고정 시트는 아래 내용이 비치지
  않도록 테두리를 분리해 그린다. 행 고정은 실제 파일로, 열 고정은 테스트용 파일로
  화면에서 확인했다(2026-12-04).
- 차트 범례 모양(막대는 네모, 표식이 있는 계열은 점, 선만 있는 계열은 선)과 이름이
  빈 항목에 번호가 붙던 문제
- 벡터 EMF 표 그림(2026-12-04): 글자, 선, 사각형 칠, 사각형 클리핑으로 된 EMF를
  SVG로 변환한다. `전극관리` 두 파일의 EMF 5개는 변환 결과를 브라우저에서
  확인했고, 앱 업로드는 `전극관리 0813`과 `전극관리 0716`으로 확인했다.
- 긴 차트 범례 이름의 끝이 잘리던 문제(2026-12-04): 좌우 범례는 차트 너비의
  절반까지 허용한다. `전극관리 0716`의 `별첨2` 차트로 확인했다.

### 알려진 한계

- 벡터 EMF에 곡선, 그라데이션 등 처리하지 않는 명령이 하나라도 있으면 안내
  상자만 보인다. 글꼴은 보는 PC에 설치된 것을 쓰며, 그림이 원본보다 작게
  표시되면 선이 옅거나 굵기가 달라 보일 수 있다. OLE 개체의 미리보기 EMF에는
  변환을 적용하지 않았다.
- 지원하지 않음: 위 목록 밖의 조건부 서식(색조, 아이콘 집합, 그 밖의 수식), 도형과
  그룹의 회전, 그룹 전체 뒤집기
- 틀 고정은 고정 영역이 높이 400px 또는 너비 800px를 넘거나 그 안에 그림, 차트 등
  개체가 있으면 해당 방향을 적용하지 않는다.
- 표식이 있는 선 계열의 범례는 Excel처럼 선 위의 점이 아니라 점만 보인다.
- 점마다 색이 다른 차트는 한 가지 색으로 그리고, 범례도 점 값이 아니라 계열 이름
  하나만 보인다(`sample3-scatter.xlsx`로 Excel과 비교).
- 좌우 범례 이름이 차트 너비의 절반을 넘으면 잘린다.
- 메모 내용은 브라우저 기본 설명(`title`)으로 보여 준다. 말풍선이 뜨는 모습은 화면
  캡처로 확인하지 못했다.
- 차트 여백, 데이터 표 행 높이, Y축 자동 범위는 OQC 샘플의 Excel 화면에 맞춘
  값이라 다른 양식에서는 어긋날 수 있다.
- 큰 시트에서는 브라우저 찾기(Ctrl+F)가 화면 밖의 행을 찾지 못한다. OQC
  `Grading` 시트(771행)는 전체를 그리며 여는 데 약 2.5초가 걸린다.
- 업로드 응답에 그림과 첨부를 모두 담는다. 가장 큰 파일(`전극관리 0813`)은 응답
  49.6MB, 업로드 약 8.5초였다. 업로드 제한은 50MB다.
- 안내 상자의 Excel 메뉴 절차(개체 삽입, PNG로 다시 붙여넣기)는 Excel에서 직접
  따라 해 확인하지 않았다.

### 원본 파일에서 발견한 점

OQC 파일의 치수 차트는 `폭(mm)` 계열이 217대 값(H열)을, `길이(mm)` 계열이 194대
값(G열)을 참조한다. 계열 이름이 서로 바뀐 것으로 보여 양식 담당자 확인이 필요하다.
