import { Page, expect } from "@playwright/test";
export const topic = {
  id: "topic-1",
  slug: "topic-1",
  title: "Authentication reference",
  koreanTitle: "인증 학습",
  category: "IAM & Auth",
  summary: "인증과 CSRF 비교",
  overview: "PKCE를 이해하고 선택합니다.",
  badges: ["OIDC"],
  readingTimeMinutes: 5,
  diagramNodes: [],
  flowSteps: [
    {
      step: 1,
      title: "요청",
      actor: "Browser",
      target: "IAM",
      protocol: "HTTPS",
      action: "요청",
      description: "첫 단계",
      activeNodes: [],
    },
    {
      step: 2,
      title: "응답",
      actor: "IAM",
      target: "Browser",
      protocol: "HTTPS",
      action: "응답",
      description: "두 번째 단계",
      activeNodes: [],
    },
  ],
  keyTakeaways: [],
  tradeOffs: { pros: [], cons: [] },
  codeSnippets: [],
  securityChecklistIds: ["check-1"],
  relatedTermIds: ["term-1"],
  relatedTopicIds: [],
};
export async function workspace(page: Page) {
  let logged = false;
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown = [];
    if (path === "/api/auth/csrf")
      data = { token: "fixture", headerName: "X-CSRF-TOKEN" };
    else if (path === "/api/auth/login") {
      logged = true;
      data = {};
    } else if (path === "/api/auth/logout") {
      logged = false;
      return route.fulfill({ status: 204 });
    } else if (path === "/api/auth/me") {
      if (!logged) return route.fulfill({ status: 401, json: {} });
      data = {
        id: "reader-1",
        username: "reader",
        displayName: "검증 사용자",
        role: "ADMIN",
        mustChangePassword: false,
      };
    } else if (path === "/api/topics")
      data = [
        topic,
        {
          ...topic,
          id: "topic-2",
          slug: "topic-2",
          title: "BFF reference",
          koreanTitle: "BFF 학습",
        },
      ];
    else if (path === "/api/comparisons")
      data = [
        {
          id: "compare-1",
          title: "SPA vs BFF",
          subtitle: "비교 하나",
          category: "Architecture",
          subjects: [],
          dimensions: [],
          decisionGuide: [],
        },
        {
          id: "compare-2",
          title: "XSS vs CSRF",
          subtitle: "비교 둘",
          category: "Security",
          subjects: [],
          dimensions: [],
          decisionGuide: [],
        },
      ];
    else if (path === "/api/glossary")
      data = [
        {
          id: "term-1",
          term: "PKCE",
          koreanName: "증명 키",
          category: "Protocol & Spec",
          shortDef: "검증된 코드",
          fullDef: "용어 첫 상세",
          keyPoints: [],
          securityRelevance: "",
          tags: ["OIDC"],
        },
        {
          id: "term-2",
          term: "BFF",
          koreanName: "중계 서버",
          category: "Architecture Pattern",
          shortDef: "백엔드",
          fullDef: "용어 두 번째 상세",
          keyPoints: [],
          securityRelevance: "",
          tags: [],
        },
      ];
    else if (path === "/api/checklists")
      data = [
        {
          id: "check-1",
          title: "쿠키 점검",
          description: "쿠키를 점검합니다.",
          category: "BFF & Session",
          priority: "HIGH",
          verificationMethod: "응답을 확인합니다.",
        },
      ];
    else if (path === "/api/insights")
      data = [
        {
          id: "insight-1",
          title: "새 인증 변경",
          summary: "최신 인증 지식",
          domainId: "security",
          publishedAt: "2026-12-09T00:00:00Z",
          sources: [],
          claims: [],
        },
      ];
    else if (path === "/api/learning-paths")
      data = [
        {
          id: "auth",
          title: "인증 기초",
          description: "기본 학습 순서",
          topicIds: ["topic-1", "topic-2"],
          prerequisites: { "topic-2": ["topic-1"] },
        },
      ];
    return route.fulfill({ json: data });
  });
  await page.goto("/");
  await page.getByLabel("아이디", { exact: true }).fill("reader");
  await page.getByLabel("비밀번호", { exact: true }).fill("fixture-password");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "이해하고, 비교하고, 설계하세요." }),
  ).toBeVisible();
}
export const storageKey = `archdeck:learning:v2:http://127.0.0.1:${process.env.ARCHDECK_E2E_PORT || 5174}:reader-1`;
