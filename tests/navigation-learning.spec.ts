import { test, expect } from "@playwright/test";
import { workspace, storageKey } from "./fixtures/learningWorkspace";
test("comparison and glossary selection follow URL history and exact search results", async ({
  page,
}) => {
  await workspace(page);
  await page.goto("/comparisons/compare-1");
  await expect(
    page.getByRole("heading", { name: "SPA vs BFF", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "XSS", exact: true }).click();
  await expect(page).toHaveURL(/comparisons\/compare-2/);
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "SPA vs BFF", exact: true }),
  ).toBeVisible();
  await page.goto("/glossary/term-1");
  await expect(page.getByText("용어 첫 상세", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "통합 검색", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "통합 지식 검색" });
  await dialog.getByLabel("검색어", { exact: true }).fill("BFF");
  await dialog.getByRole("button", { name: /BFF 중계 서버/ }).click();
  await expect(page).toHaveURL(/glossary\/term-2/);
  await expect(
    page.getByText("용어 두 번째 상세", { exact: true }),
  ).toBeVisible();
  await page.goBack();
  await expect(page.getByText("용어 첫 상세", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("용어 첫 상세", { exact: true })).toBeVisible();
});
test("step and note route survive reload and home resumes real recent learning", async ({
  page,
}) => {
  await workspace(page);
  await page.goto("/topics/topic-2?tab=note&step=1");
  const note = page.getByPlaceholder(/우리 프로젝트에서는 BFF/);
  await note.fill("두 번째 주제의 이어 학습 메모");
  await page.getByRole("button", { name: "메모 저장", exact: true }).click();
  await page.reload();
  await expect(note).toHaveValue("두 번째 주제의 이어 학습 메모");
  await page
    .locator("nav")
    .getByRole("button", { name: "학습 시작", exact: true })
    .click();
  await page
    .getByRole("button", { name: "학습 이어가기", exact: false })
    .click();
  await expect(page).toHaveURL(/topics\/topic-2\?.*step=1/);
  await expect(note).toHaveValue("두 번째 주제의 이어 학습 메모");
  await page.goto("/topics/missing");
  await expect(
    page.getByRole("heading", { name: "요청한 아키텍처를 찾을 수 없습니다." }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "Authentication reference",
      exact: true,
    }),
  ).toHaveCount(0);
});
test("partial API error leaves other menus usable and search includes published insights with focus return", async ({
  page,
}) => {
  await workspace(page);
  await page.route("**/api/topics", (route) =>
    route.fulfill({ status: 503, json: {} }),
  );
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "지식을 불러오지 못했습니다." }),
  ).toBeVisible();
  await page
    .locator("nav")
    .getByRole("button", { name: "비교", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "SPA vs BFF", exact: true }),
  ).toBeVisible();
  const opener = page.getByRole("button", { name: "통합 검색", exact: true });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "통합 지식 검색" });
  await dialog.getByLabel("검색어", { exact: true }).fill("새 인증 변경");
  await expect(
    dialog.getByRole("button", { name: /새 인증 변경/ }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
  await opener.click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /새 인증 변경/ })
    .click();
  await expect(page).toHaveURL(/insights\/insight-1/);
});
test("checklist deep link records target time outcome and note without compliance claim", async ({
  page,
}) => {
  await workspace(page);
  await page.goto("/checklists?item=check-1");
  await expect(
    page.getByRole("heading", { name: "개인 점검 기록" }),
  ).toBeVisible();
  await page.getByLabel("점검 대상", { exact: true }).fill("개발환경 BFF v1");
  await page.getByLabel("확인 결과", { exact: true }).selectOption("fail");
  await page
    .getByLabel("확인 메모", { exact: true })
    .fill("SameSite를 확인할 것");
  await page
    .getByRole("button", { name: "점검 기록 저장", exact: true })
    .click();
  await expect(
    page.getByText("개인 점검 기록을 이 브라우저에 저장했습니다.", {
      exact: true,
    }),
  ).toBeVisible();
  const stored = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!),
    storageKey,
  );
  expect(stored.checklistRecords["check-1"]).toMatchObject({
    target: "개발환경 BFF v1",
    result: "fail",
    note: "SameSite를 확인할 것",
  });
  expect(stored.checklistRecords["check-1"].checkedAt).toBeTruthy();
  await expect(page.getByText("보안 준수 진도율", { exact: true })).toHaveCount(
    0,
  );
});
test("data-backed learning path and inline terms work with keyboard and narrow screens", async ({
  page,
}) => {
  await workspace(page);
  await page.getByRole("button", { name: "권장 학습 경로 보기" }).click();
  await expect(
    page.getByRole("heading", { name: "학습 경로", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("인증 기초", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /다음 학습:/ }).click();
  await page.getByRole("button", { name: "PKCE", exact: true }).first().click();
  await expect(
    page.getByRole("dialog", { name: "PKCE 용어 설명" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("dialog", { name: "PKCE 용어 설명" }),
  ).toHaveCount(0);
  for (const width of [1440, 1280, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.getByRole("button", { name: "화면 설정" }).click();
    await page.getByRole("button", { name: "야간", exact: true }).click();
    await page.getByRole("button", { name: "오른쪽", exact: true }).click();
    await page.keyboard.press("Escape");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
      path: `artifacts/delivery-learning-${width}.png`,
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.evaluate(() => (document.documentElement.style.zoom = "2"));
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
});
