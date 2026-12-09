import { test, expect, Page } from "@playwright/test";
const topic = {
  id: "t1",
  slug: "t1",
  lockVersion: 3,
  title: "설계 학습",
  koreanTitle: "설계 학습",
  category: "IAM & Auth",
  summary: "인증의 전제",
  overview: "검증할 내용",
  badges: [],
  readingTimeMinutes: 5,
  diagramNodes: [],
  diagramEdges: [],
  flowSteps: [],
  keyTakeaways: [],
  tradeOffs: { pros: [], cons: [] },
  codeSnippets: [],
  securityChecklistIds: [],
  relatedTermIds: [],
  relatedTopicIds: [],
  sources: [],
  reviewStatus: "unreviewed",
};
const insight = {
  id: "i1",
  slug: "insight-i1",
  lockVersion: 2,
  title: "인증 정책 변화",
  summary: "변화의 적용 조건",
  domainId: "identity",
  publishedAt: "2026-12-09T01:00:00Z",
  tags: ["인증"],
  sources: [
    {
      url: "https://example.com/news",
      title: "공식 발표",
      publisher: "공식 기관",
    },
  ],
  applicableVersion: "v2",
  reviewedAt: "2026-12-09",
  reviewStatus: "reviewed",
  relatedTopicIds: ["t1"],
  claims: [
    {
      text: "검토할 변화",
      evidence: [{ source_id: "s1", quote: "공식 근거" }],
    },
  ],
  publication: { status: "active" },
};
const policy = {
  id: "p1",
  version: 5,
  name: "인증 정책",
  domainId: "identity",
  lookbackDays: 14,
  maxDocuments: 5,
  maxInputCharacters: 10000,
  scheduleEnabled: false,
  sources: [
    {
      host: "example.com",
      publisher_group: "official",
      feed_url: "https://example.com/feed",
      reuse_allowed: true,
    },
  ],
};
async function setup(
  page: Page,
  options: { role?: string; failSave?: boolean; staleStatus?: boolean } = {},
) {
  let logged = false;
  const calls: { path: string; method: string; body: any }[] = [];
  let currentInsight: any = structuredClone(insight);
  await page.route("**/api/**", async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname,
      method = request.method();
    const body = method === "GET" ? null : request.postDataJSON?.();
    if (method !== "GET" && !path.includes("/auth/login"))
      calls.push({ path, method, body });
    let data: any = [];
    if (path.endsWith("/auth/csrf"))
      data = { token: "fixture", headerName: "X-CSRF-TOKEN" };
    else if (path.endsWith("/auth/login")) {
      logged = true;
      data = {};
    } else if (path.endsWith("/auth/me")) {
      if (!logged) return route.fulfill({ status: 401, json: {} });
      data = {
        id: "u-author",
        username: "admin",
        displayName: "편집자",
        role: options.role || "ADMIN",
        mustChangePassword: false,
      };
    } else if (path === "/api/topics") {
      if (method !== "GET") {
        if (options.failSave) return route.fulfill({ status: 503, json: {} });
        data = { ...body, id: "saved-topic", lockVersion: 0 };
      } else data = [topic];
    } else if (path === "/api/insights") {
      if (options.holdInsights) await options.holdInsights;
      data = [currentInsight];
    } else if (path === "/api/insights/i1/status") {
      if (options.staleStatus) return route.fulfill({ status: 409, json: {} });
      currentInsight = {
        ...currentInsight,
        lockVersion: currentInsight.lockVersion + 1,
        publication: body,
      };
      data = currentInsight;
    } else if (path === "/api/insights/i1/annotations") {
      currentInsight = {
        ...currentInsight,
        ...body,
        lockVersion: currentInsight.lockVersion + 1,
      };
      data = currentInsight;
    } else if (path === "/api/research/policies")
      data = method === "GET" ? [policy] : { ...body, version: 6 };
    else if (path === "/api/research/runs")
      data = [
        {
          id: "run-1",
          policyId: "p1",
          status: "running",
          createdAt: "2026-12-09T01:00:00Z",
        },
      ];
    else if (path === "/api/research/operations")
      data = {
        controls: {
          version: 1,
          paused: true,
          maxQueue: 20,
          maxConcurrent: 2,
          dailyMaxRuns: 20,
          dailyMaxTokens: 1000000,
          dailyMaxCostMicrounits: null,
          inputPricePerMillionMicrounits: null,
          outputPricePerMillionMicrounits: null,
          currency: "USD",
          retentionDays: 30,
        },
        day: "2026-12-09",
        budget: { reserved_runs: 1, reserved_tokens: 200000 },
      };
    else if (path.endsWith("/cancel")) return route.fulfill({ status: 204 });
    await route.fulfill({ json: data });
  });
  await page.goto("/");
  await page.getByLabel("아이디", { exact: true }).fill("admin");
  await page.getByLabel("비밀번호", { exact: true }).fill("fixture-password");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "이해하고, 비교하고, 설계하세요." }),
  ).toBeVisible();
  return calls;
}
const go = (page: Page, name: string) =>
  page.locator("nav").getByRole("button", { name, exact: true }).click();
test("structured authoring preserves a failed save as an account draft and restores it", async ({
  page,
}) => {
  await setup(page, { failSave: true });
  await go(page, "콘텐츠 스튜디오");
  await page.getByLabel("제목", { exact: true }).fill("나의 구조화 지식");
  await page
    .getByLabel("상세 개요", { exact: true })
    .fill("사라지면 안 되는 초안");
  await page
    .getByRole("button", { name: "검증하고 서버 저장", exact: true })
    .click();
  await expect(
    page.getByRole("status", { name: "스튜디오 저장 상태" }),
  ).toContainText("요청을 완료하지 못했습니다");
  await expect(
    page.getByRole("status", { name: "스튜디오 저장 상태" }),
  ).not.toContainText("서버에 저장했습니다");
  await go(page, "학습 시작");
  await go(page, "콘텐츠 스튜디오");
  await expect(
    page.getByRole("button", { name: "초안 복구", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "초안 복구", exact: true }).click();
  await expect(page.getByLabel("제목", { exact: true })).toHaveValue(
    "나의 구조화 지식",
  );
  await expect(page.getByLabel("상세 개요", { exact: true })).toHaveValue(
    "사라지면 안 되는 초안",
  );
});
test("server field errors locate the structured input and preserve its draft", async ({
  page,
}) => {
  await setup(page);
  await page.route("**/api/topics", async (route) =>
    route.request().method() === "GET"
      ? route.fulfill({ json: [topic] })
      : route.fulfill({
          status: 400,
          json: {
            error: "validation_failed",
            fieldErrors: [{ path: "title", message: "제목이 필요합니다." }],
          },
        }),
  );
  await go(page, "콘텐츠 스튜디오");
  await page.getByLabel("상세 개요", { exact: true }).fill("보존할 설명");
  await page
    .getByRole("button", { name: "검증하고 서버 저장", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "title: 제목이 필요합니다.",
  );
  await expect(page.getByLabel("제목", { exact: true })).toBeFocused();
  await expect(page.getByLabel("상세 개요", { exact: true })).toHaveValue(
    "보존할 설명",
  );
});
test("insight filters and detail URL retain a reader's note and related learning", async ({
  page,
}) => {
  await setup(page, { role: "READER" });
  await go(page, "트렌드·인사이트");
  await page.getByLabel("인사이트 검색", { exact: true }).fill("정책");
  await page.getByLabel("분야", { exact: true }).selectOption("identity");
  await page
    .getByRole("button", { name: "인증 정책 변화", exact: true })
    .click();
  await expect(page).toHaveURL(/\/insights\/i1\?.*q=/);
  await expect(
    page.getByRole("link", { name: "공식 발표 ↗", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "설계 학습", exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("내 인사이트 메모", { exact: true })
    .fill("우리 서비스의 적용 조건");
  await page
    .getByRole("button", { name: "인사이트 메모 저장", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("메모를 저장했습니다");
  await page
    .getByRole("button", { name: "인사이트 목록으로", exact: true })
    .click();
  await expect(page.getByLabel("인사이트 검색", { exact: true })).toHaveValue(
    "정책",
  );
  await page
    .getByRole("button", { name: "인증 정책 변화", exact: true })
    .click();
  await expect(
    page.getByLabel("내 인사이트 메모", { exact: true }),
  ).toHaveValue("우리 서비스의 적용 조건");
  await expect(page.getByText("게시 상태 관리", { exact: true })).toHaveCount(
    0,
  );
});
test("publication conflicts clear approval and retain the reason for a fresh review", async ({
  page,
}) => {
  const calls = await setup(page, { staleStatus: true });
  await go(page, "트렌드·인사이트");
  await page
    .getByRole("button", { name: "인증 정책 변화", exact: true })
    .click();
  await page.getByText("게시 상태 관리", { exact: true }).click();
  await page
    .getByLabel("새 게시 상태", { exact: true })
    .selectOption("withdrawn");
  await page
    .getByLabel("변경 사유", { exact: true })
    .fill("출처의 오류를 확인했습니다.");
  await page
    .getByLabel("변경 사유와 독자에게 표시될 상태를 확인했습니다.", {
      exact: true,
    })
    .check();
  await page
    .getByRole("button", { name: "게시 상태 저장", exact: true })
    .click();
  await expect(
    page.getByText("다른 변경이 있습니다. 최신 내용을 다시 검토해 주세요.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByLabel("변경 사유와 독자에게 표시될 상태를 확인했습니다.", {
      exact: true,
    }),
  ).not.toBeChecked();
  await expect(
    page.getByRole("button", { name: "게시 상태 저장", exact: true }),
  ).toBeDisabled();
  expect(
    calls.find((call) => call.path.endsWith("/status"))?.body,
  ).toMatchObject({ lockVersion: 2, status: "withdrawn" });
});
test("admin annotations use the fixed revision and never overwrite the claims", async ({
  page,
}) => {
  const calls = await setup(page);
  await go(page, "트렌드·인사이트");
  await page
    .getByRole("button", { name: "인증 정책 변화", exact: true })
    .click();
  await page.getByText("적용 해석과 관련 학습 편집", { exact: true }).click();
  await page
    .getByLabel("설계 영향", { exact: true })
    .fill("호환성을 검토해야 합니다.");
  await page
    .getByLabel("불확실성과 적용 한계", { exact: true })
    .fill("버전별 확인이 필요합니다.");
  await page
    .getByRole("button", { name: "해석과 관련 학습 저장", exact: true })
    .click();
  await expect(
    page.getByText("해석과 관련 학습을 새 개정으로 저장했습니다.", {
      exact: true,
    }),
  ).toBeVisible();
  const body = calls.find((call) => call.path.endsWith("/annotations"))?.body;
  expect(body).toMatchObject({
    lockVersion: 2,
    impact: "호환성을 검토해야 합니다.",
    relatedTopicIds: ["t1"],
  });
  expect(body).not.toHaveProperty("claims");
});
test("policy edits retain optimistic version and running jobs can be cancelled", async ({
  page,
}) => {
  const calls = await setup(page);
  await go(page, "리서치 에이전트");
  await page.getByLabel("수집 정책", { exact: true }).selectOption("p1");
  await page
    .getByRole("button", { name: "선택한 정책 편집", exact: true })
    .click();
  await page.getByLabel("정책 이름", { exact: true }).fill("개정한 인증 정책");
  await page.getByLabel("네이티브 토큰 상한 필수", { exact: true }).check();
  await page.getByRole("button", { name: "정책 저장", exact: true }).click();
  await expect
    .poll(() => calls.filter((call) => call.path.endsWith("/policies")).length)
    .toBe(1);
  expect(
    calls.find((call) => call.path.endsWith("/policies"))?.body,
  ).toMatchObject({
    id: "p1",
    version: 5,
    scheduleEnabled: false,
    executionBudget: { requireHardTokenLimit: true },
  });
  await page
    .getByRole("button", { name: "실행 run-1 취소", exact: true })
    .click();
  await expect
    .poll(() => calls.some((call) => call.path.endsWith("/run-1/cancel")))
    .toBe(true);
  await expect(page.getByText(/취소를 요청했습니다/)).toBeVisible();
});
test("expanded authoring and insight details fit narrow widths and 200 percent zoom", async ({
  page,
}) => {
  await setup(page);
  await go(page, "콘텐츠 스튜디오");
  for (const width of [1440, 1280, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.evaluate(() => (document.documentElement.style.zoom = "2"));
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.evaluate(() => (document.documentElement.style.zoom = ""));
  await go(page, "트렌드·인사이트");
  await page
    .getByRole("button", { name: "인증 정책 변화", exact: true })
    .click();
  await page.setViewportSize({ width: 320, height: 900 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "artifacts/insight-detail-320.png",
    fullPage: true,
  });
  for (const placement of ["오른쪽", "상단"]) {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.getByRole("button", { name: "화면 설정", exact: true }).click();
    await page.getByRole("button", { name: "야간", exact: true }).click();
    await page.getByRole("button", { name: placement, exact: true }).click();
    await page.keyboard.press("Escape");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.setViewportSize({ width: 390, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
});

test("provider settings never imply a live verified connection or free usage", async ({
  page,
}) => {
  await setup(page);
  await page.route("**/api/research/providers", (route) =>
    route.fulfill({
      json: {
        connectionStatus: "connected",
        selectedProvider: "azure_openai",
        externalCalls: 0,
        providers: [
          {
            id: "azure_openai",
            label: "Azure OpenAI",
            selected: true,
            configured: true,
            liveEnabled: false,
            verificationStatus: "not_verified",
            lastVerifiedAt: null,
            capabilities: {
              transport: "responses_http",
              structured_output: "native_schema",
              usage_reporting: "response_tokens",
            },
            usageStatus: "response_tokens",
            modelSelection: "server_configured",
          },
          {
            id: "kiro",
            label: "Kiro",
            selected: false,
            configured: true,
            liveEnabled: false,
            verificationStatus: "not_verified",
            lastVerifiedAt: null,
            capabilities: {
              transport: "local_cli",
              structured_output: "validated_json",
              output_limit: "local_response_bytes",
              usage_reporting: "optional_response_tokens",
              cancellation: "terminate_process",
            },
            usageStatus: "not_reported",
            modelSelection: "provider_managed",
          },
        ],
      },
    }),
  );
  await go(page, "리서치 에이전트");
  await page.getByText("모델 제공자와 연결 상태", { exact: true }).click();
  const panel = page.locator("details").filter({
    has: page.locator("summary", { hasText: "모델 제공자와 연결 상태" }),
  });
  await expect(
    panel.getByRole("heading", {
      name: "Azure OpenAI · 현재 선택",
      exact: true,
    }),
  ).toBeVisible();
  await expect(panel).toContainText("설정됨");
  await expect(panel).toContainText("비활성");
  await expect(panel).toContainText("미확인");
  await expect(panel).not.toContainText("비용: 0원");
  await expect(panel).toContainText(
    "미보고 사용량을 무료나 0원으로 계산하지 않습니다.",
  );
  await expect(panel).toContainText("호출 방식: Responses HTTP");
  await expect(panel).toContainText("호출 방식: 로컬 Headless CLI");
  await expect(panel).toContainText(
    "직접 HTTP 호출이나 네이티브 토큰 상한을 제공하지 않습니다.",
  );
  await expect(panel).toContainText(
    "모델 선택: 제공자 관리 · 모델 재정의는 지원하지 않습니다.",
  );
  await expect(panel.locator('input[type="password"]')).toHaveCount(0);
});

test("malformed source metadata in a raw draft remains editable without executing a URL", async ({
  page,
}) => {
  await setup(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await go(page, "콘텐츠 스튜디오");
  await page.getByLabel("JSON 편집", { exact: true }).fill(
    JSON.stringify({
      ...topic,
      sources: [
        null,
        { url: "javascript:alert(1)", title: { unexpected: true } },
      ],
      reviewedAt: { unexpected: true },
    }),
  );
  await expect(page.getByLabel("JSON 편집", { exact: true })).toBeVisible();
  await expect(page.locator('a[href^="javascript:"]')).toHaveCount(0);
  await expect(
    page.getByText("유효한 출처 주소가 필요합니다.", { exact: true }),
  ).toHaveCount(2);
  expect(errors).toEqual([]);
});

test("operating limits preserve the version and unknown prices without enabling execution", async ({
  page,
}) => {
  const calls = await setup(page);
  await go(page, "리서치 에이전트");
  await page.getByText("운영 상한과 예산", { exact: true }).click();
  await page.getByLabel("전체 대기·실행 상한", { exact: true }).fill("10");
  await expect(
    page.getByLabel("통화 (USD)", { exact: true }),
  ).not.toBeEditable();
  await page
    .getByRole("button", { name: "운영 상한 저장", exact: true })
    .click();
  await expect(
    page.getByText("운영 상한을 저장했습니다.", { exact: true }),
  ).toBeVisible();
  expect(
    calls.find((call) => call.path.endsWith("/operations"))?.body,
  ).toMatchObject({
    version: 1,
    maxQueue: 10,
    paused: true,
    inputPricePerMillionMicrounits: null,
    outputPricePerMillionMicrounits: null,
    dailyMaxCostMicrounits: null,
  });
});

test("cross-tab insight notes refresh clean editors and protect unsaved drafts", async ({
  page,
}) => {
  await setup(page, { role: "READER" });
  await go(page, "트렌드·인사이트");
  await page
    .getByRole("button", { name: "인증 정책 변화", exact: true })
    .click();
  const changeInAnotherTab = async (note: string) =>
    page.evaluate((nextNote) => {
      const key = `archdeck:learning:v2:${location.origin}:u-author`;
      const oldValue = localStorage.getItem(key);
      const state = oldValue
        ? JSON.parse(oldValue)
        : {
            bookmarks: [],
            completedTopics: [],
            notes: {},
            checklistProgress: {},
            checklistRecords: {},
            recentTopics: [],
          };
      state.notes.i1 = nextNote;
      const newValue = JSON.stringify(state);
      localStorage.setItem(key, newValue);
      dispatchEvent(
        new StorageEvent("storage", {
          key,
          oldValue,
          newValue,
          storageArea: localStorage,
          url: location.href,
        }),
      );
    }, note);
  await changeInAnotherTab("다른 탭의 첫 메모");
  await expect(
    page.getByLabel("내 인사이트 메모", { exact: true }),
  ).toHaveValue("다른 탭의 첫 메모");
  await page
    .getByLabel("내 인사이트 메모", { exact: true })
    .fill("아직 저장하지 않은 이 탭의 입력");
  await changeInAnotherTab("다른 탭의 최신 메모");
  await expect(
    page.getByText(
      "다른 탭에서 메모가 변경됐습니다. 현재 입력은 유지하며 이전 내용으로 덮어쓰지 않습니다.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    page.getByLabel("내 인사이트 메모", { exact: true }),
  ).toHaveValue("아직 저장하지 않은 이 탭의 입력");
  await expect(
    page.getByRole("button", { name: "인사이트 메모 저장", exact: true }),
  ).toBeDisabled();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(
          localStorage.getItem(
            `archdeck:learning:v2:${location.origin}:u-author`,
          )!,
        ).notes.i1,
    ),
  ).toBe("다른 탭의 최신 메모");
});

test("insight loading distinguishes initial absence and preserves drafts during refresh", async ({
  page,
}) => {
  let releaseInitial!: () => void;
  const initialGate = new Promise<void>(
    (resolve) => (releaseInitial = resolve),
  );
  await setup(page, { holdInsights: initialGate });
  await go(page, "트렌드·인사이트");
  await expect(
    page.getByText("인사이트를 불러오는 중입니다.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/아직 게시된 인사이트가 없습니다/)).toHaveCount(
    0,
  );
  await page.evaluate(() => {
    history.pushState({}, "", "/insights/i1");
    dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(
    page.getByText("인사이트를 불러오는 중입니다.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "인사이트를 찾을 수 없습니다.",
      exact: true,
    }),
  ).toHaveCount(0);
  releaseInitial();
  await expect(
    page.getByRole("heading", { name: "인증 정책 변화", exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("내 인사이트 메모", { exact: true })
    .fill("새로고침에도 유지할 미저장 입력");
  let releaseRefresh!: () => void;
  const refreshGate = new Promise<void>(
    (resolve) => (releaseRefresh = resolve),
  );
  await page.route("**/api/insights", async (route) => {
    await refreshGate;
    await route.fulfill({
      json: [{ ...insight, lockVersion: 3, impact: "새 적용 해석" }],
    });
  });
  await page.getByText("적용 해석과 관련 학습 편집", { exact: true }).click();
  await page.getByLabel("설계 영향", { exact: true }).fill("새 적용 해석");
  await page
    .getByRole("button", { name: "해석과 관련 학습 저장", exact: true })
    .click();
  await expect(
    page.getByText(
      "인사이트를 새로 고치는 중입니다. 현재 내용과 입력은 유지됩니다.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    page.getByLabel("내 인사이트 메모", { exact: true }),
  ).toHaveValue("새로고침에도 유지할 미저장 입력");
  releaseRefresh();
  await expect(
    page.getByText(
      "인사이트를 새로 고치는 중입니다. 현재 내용과 입력은 유지됩니다.",
      { exact: true },
    ),
  ).toHaveCount(0);
  await expect(
    page.getByLabel("내 인사이트 메모", { exact: true }),
  ).toHaveValue("새로고침에도 유지할 미저장 입력");
});
