# ArchDeck Frontend

React 18·TypeScript·Tailwind·Vite 기반 기술 학습 프론트엔드다. 개발 브랜치는 dev다. 로그인과 DWP형 헤더·사이드바·설정, 기술 학습과 관리자 검토 도구를 제공한다.

## 실행

```sh
npm ci
npm run dev
npm run build
```

개발 포트는 5173, /api는 localhost:4000으로 전달한다. 별도 [백엔드 저장소](https://github.com/choijoonbin/archdeck_be/tree/dev)를 실행한다.

## 공통 기획

기획 원본은 백엔드 저장소 docs에 모아 관리한다.

- [제품 기획](https://github.com/choijoonbin/archdeck_be/blob/dev/docs/00-project-baseline.md)
- [메뉴·화면·설정](https://github.com/choijoonbin/archdeck_be/blob/dev/docs/02-product-and-navigation.md)
- [로그인·사내 공유](https://github.com/choijoonbin/archdeck_be/blob/dev/docs/04-auth-and-sharing.md)
- [누적 작업 계획](https://github.com/choijoonbin/archdeck_be/blob/dev/docs/05-implementation-plan.md)

콘텐츠는 인증된 백엔드 API에서 조회한다. 소스·package.json·package-lock.json·설정은 추적하고 node_modules·dist·tsbuildinfo·.env·비밀·로그는 제외한다.

## 구현과 검증

로그인·초기 비밀번호 변경·로그아웃, API 전용 콘텐츠 로딩, 브라우저·계정별 학습 기록, DWP형 메뉴·설정과 관리자 계정·스튜디오·리서치 화면을 구현했다. 서버 오류·미인증 상태에서 샘플 fallback하지 않는다. 미사용 src/data와 이전 홈·작성모달·헤더는 제거했고 콘텐츠 원본은 BE content-seed.json 하나로 관리한다. 원본 소스 이력은 Git에 보존한다.

```sh
npm run build
npm run format:check
npx playwright install chromium
npm run test:mock
```

`npm run test:mock`는 모의 API 37개를 실행한다. 저장·복원 실패, 늦은 인증 응답, 교차 탭 편집 충돌, URL/이력/필터, 구조화 작성·인사이트·운영 설정을 포함한다. `ARCHDECK_E2E_PORT`로 검사 포트를 분리하며 실행 중인 서버를 재사용하지 않는다.

실제 검증은 별도 `*_verify` DB의 BE와 합성 Agent, Git 제외 비밀 파일이 필요하다. `ARCHDECK_REAL_E2E=true`, `ARCHDECK_REAL_ENV_FILE`, `ARCHDECK_REAL_USERNAME`, `ARCHDECK_REAL_URL`, `ARCHDECK_API_TARGET`을 안전하게 주입한다. `real-backend.spec.ts` 4개는 세션·기록·그래프·개정 diff와 출처/경로/구조화 저장을 검사한다. 실서버 검사는 운영 DB를 대상으로 하지 않는다.

최신 로컬 결과는 모의37개·실제4개와 build/format 통과다. 1440·1280·390·320px, 200% 확대·키보드·테마·배치의 관련 화면을 검증하고 스크린샷은 로컬 artifacts에 둔다. 전체 결과는 [BE 구현 기록](https://github.com/choijoonbin/archdeck_be/blob/dev/docs/17-delivery-and-verification.md), Kiro 추가와 Azure 방화벽 유예는 [모델 문서](https://github.com/choijoonbin/archdeck_be/blob/dev/docs/18-model-provider-extension.md)를 따른다. 원격 GitHub CI는 push 후 별도 확인한다.

## 흐름도와 토픽 개정

토픽의 `diagramNodes`에 선택 좌표 `x/y`와 `trustZone`, `diagramEdges`에 `id/source/target/type/label/protocol/trustBoundary`, 단계에 `activeEdgeIds`를 넣으면 방향 연결선과 단계 강조에 반영된다. 연결 유형은 request/response/internal/event/error다. 좌표가 없으면 자동 배치하며, 연결 데이터가 없을 때 통신 관계를 추측하지 않는다. 스튜디오에서 참조를 검증하고 실제 흐름도를 미리 볼 수 있다. 단계·전체 전환, 최대 8배 확대·축소·맞춤, 드래그·방향키·Home, 텍스트 대체 흐름을 지원한다.

리서치 정책에서 신규 인사이트 또는 기존 토픽 개정을 선택한다. 후보의 근거를 확인하고 개정 필드를 작성한 뒤 기존/제안 값을 비교한다. 사유와 승인 후에만 게시할 수 있으며, 버전 충돌은 승인을 해제하고 최신 차이를 다시 불러온다. 충돌 시 최신 토픽을 기준으로 제안을 다시 작성하고 재검토해야 한다. 수집과 후보 작성은 자동 게시하지 않는다.

`tests/remaining-workflows.spec.ts`는 그래프 방향·단계·신뢰 영역·카메라·모바일·테마·확대, 개정 요청·필드 차이·409 재검토, READER 메뉴를 모의 API로 검증한다. 실제 서버 검증과 모의 API 검증을 구분한다. 스크린샷은 추적하지 않는 `artifacts/`에 저장한다.

실제 통합 검증은 `ARCHDECK_REAL_USERNAME`, `ARCHDECK_REAL_URL`, `ARCHDECK_REAL_ENV_FILE`로 계정·서버·Git 제외 비밀 파일을 지정할 수 있다. 준비한 미게시 개정 후보의 `ARCHDECK_REAL_CANDIDATE_ID`를 주면 실제 필드 비교 화면을 읽기 전용으로 검증하며 게시하지 않는다. V12 적용 PostgreSQL runtime 역할과 fixture Agent에서 세션·학습 기록, 그래프·PKCE 거부, 개정 후보 비교, 근거·경로·구조화 저장 4개를 통과했다. 이 검사는 Azure 실연결을 의미하지 않는다.

## 준비된 실제 리서치 후보의 화면 검증

`tests/live-review.spec.ts`는 이미 실행된 Kiro 수집 결과와 미게시 후보를 ADMIN으로 조회한다. 별도 서비스나 모델 호출을 시작하지 않으며 로그인 외 변경 요청을 차단한다. 사전에 최초 비밀번호 변경을 마친 ADMIN과 완료된 실행·검토 대기 후보가 필요하다.

Git 제외 경로의 0600 JSON 파일에 `baseURL`(기동된 로컬 FE 주소), `username`, `password`, `runId`, `candidateId`를 저장하고 파일 경로만 지정한다. 환경 미설정 시 skip하며 trace·video·자동 실패 스크린샷을 비활성화해 로그인 비밀을 산출물에 넣지 않는다.

한국어 초안 검증에는 선택 필드 `expectedDraftLanguage: "ko"`를 추가한다. 제목·요약·각 주장에 한글이 포함되고 검토 화면에 동일하게 표시되는지 확인하며, 인용문·출처 제목에는 한국어를 강제하지 않고 원문 인용 대조를 유지한다. 이 필드가 없으면 기존 영문 후보도 검사할 수 있다.

```sh
ARCHDECK_LIVE_REVIEW_E2E=true ARCHDECK_LIVE_REVIEW_ENV_FILE=/explicit/private/review.json npx playwright test --config tests/live-review.config.ts
```

실행·후보·문서 인용 연결·Kiro 진단·검토 폼과 게시 초기 비활성 상태, 키보드, 1440·1280·390·320px·200% 확대를 확인한다. 검토 결정과 게시를 실행하지 않는다. 스크린샷과 본문·비밀 없는 검사 요약은 Git 제외 `artifacts/live-review/<runId>/`에 0600으로 보존한다. 이 검사는 관리자 검토 화면 도달을 확인하며 사람이 실제 주장의 사실성을 승인한 것으로 표현하지 않는다.

2026-12-09 실제 Kiro 검토 화면 검사는 공식 RSS1개·모델1회로 생성한 미게시 후보와 저장된 검토 메모를 대상으로 live-review1개를 통과했다. 현재 확인 서비스와 전체 결과는 [BE 실제 검증 기록](https://github.com/choijoonbin/archdeck_be/blob/dev/docs/19-live-kiro-research-verification.md)을 따른다. 로그인 정보는 Git 제외 비공개 파일에서만 확인한다.

현재 한국어 초안은 실제 Kiro1회로 생성한 자료1개·주장3개의 미게시 후보이며, 한국어 필드/화면과 원문 인용을 비교한 live-review1개를 통과했다. 현재 검토 URL은 [한국어 재검증 기록](https://github.com/choijoonbin/archdeck_be/blob/dev/docs/20-korean-draft-verification.md)을 따른다.
