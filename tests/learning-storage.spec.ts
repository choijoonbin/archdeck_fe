import { test, expect } from "@playwright/test";
import { normalizeLearning, parseBackup } from "../src/lib/learningStorage";
import { workspace, storageKey } from "./fixtures/learningWorkspace";
const basic = {
  bookmarks: [],
  completedTopics: [],
  notes: {},
  checklistProgress: {},
};
test("backup validation preserves unknown references and migrates legacy checks without inventing results", () => {
  const parsed = parseBackup(
    JSON.stringify({
      version: 2,
      userLearning: {
        ...basic,
        notes: { archived: "keep" },
        checklistProgress: { "check-1": true },
      },
    }),
    { serviceId: "service", accountId: "a" },
    new Set(["check-1"]),
  );
  expect(parsed.unknownReferences).toEqual(["archived"]);
  expect(parsed.crossAccount).toBe(true);
  expect(parsed.state.checklistRecords["check-1"].result).toBe("unverified");
  expect(parsed.state.checklistRecords["check-1"].checkedAt).toBeNull();
  expect(() =>
    parseBackup(
      JSON.stringify({ version: 99, userLearning: basic }),
      { serviceId: "s", accountId: "a" },
      new Set(),
    ),
  ).toThrow(/버전/);
  expect(() =>
    normalizeLearning(
      JSON.parse(
        '{"bookmarks":[],"completedTopics":[],"notes":{"__proto__":"bad"},"checklistProgress":{}}',
      ),
    ),
  ).toThrow();
});
test("corrupt personal data is kept intact and can be downloaded", async ({
  page,
}) => {
  await page.addInitScript(
    ({ key }) => localStorage.setItem(key, '{"broken":'),
    { key: storageKey },
  );
  await workspace(page);
  await expect(page.getByRole("alert")).toContainText("자동 덮어쓰기");
  await page.getByRole("button", { name: "내 서재", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "손상된 원본 보호" }),
  ).toBeVisible();
  expect(
    await page.evaluate((key) => localStorage.getItem(key), storageKey),
  ).toBe('{"broken":');
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "손상 원본 다운로드" }).click();
  expect((await download).suggestedFilename()).toContain("recovery");
});
test("quota failure keeps note input and never shows save success", async ({
  page,
}) => {
  await page.addInitScript(
    ({ key }) => {
      const real = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (k === key) throw new DOMException("full", "QuotaExceededError");
        return real.call(this, k, v);
      };
    },
    { key: storageKey },
  );
  await workspace(page);
  await page
    .locator("nav")
    .getByRole("button", { name: "아키텍처", exact: true })
    .click();
  await page.getByRole("button", { name: "내 학습 메모", exact: true }).click();
  const note = page.getByPlaceholder(/우리 프로젝트에서는 BFF/);
  await note.fill("실패해도 유지할 메모");
  await page.getByRole("button", { name: "메모 저장", exact: true }).click();
  await expect(note).toHaveValue("실패해도 유지할 메모");
  await expect(
    page.getByText("이 브라우저에 저장되었습니다.", { exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole("alert")).toContainText("저장하지 못했습니다");
  expect(
    await page.evaluate((key) => localStorage.getItem(key), storageKey),
  ).toBeNull();
});
test("restore requires preview and scope confirmation, preserves rollback, and deletes only this account", async ({
  page,
}) => {
  await workspace(page);
  await page.evaluate(() =>
    localStorage.setItem("other-account-marker", "keep"),
  );
  await page.getByRole("button", { name: "내 서재", exact: true }).click();
  await page.getByPlaceholder("여기에 백업 JSON 문자열을 붙여넣으세요...").fill(
    JSON.stringify({
      version: 3,
      serviceId: "another-service",
      accountId: "another-account",
      userLearning: { ...basic, notes: { "topic-1": "복원할 내 메모" } },
    }),
  );
  await page
    .getByRole("button", { name: "복원 미리보기", exact: true })
    .click();
  const restore = page.getByRole("button", { name: "확인한 기록 복원" });
  await expect(restore).toBeDisabled();
  await page
    .getByLabel(
      "다른 서비스·계정 또는 소유자 미확인 백업이며, 내 기록임을 확인했습니다.",
    )
    .check();
  await page
    .getByLabel(
      "적용 범위를 확인했습니다. 기존 원본은 복원 전 백업으로 보존합니다.",
    )
    .check();
  await restore.click();
  await expect(page.getByText("복원할 내 메모", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "복원 전 기록으로 되돌리기" }).click();
  await expect(page.getByText("복원할 내 메모", { exact: true })).toHaveCount(
    0,
  );
  await page
    .getByLabel("삭제 범위를 확인했고 필요한 기록을 백업했습니다.")
    .check();
  await page.getByRole("button", { name: "내 기록 삭제", exact: true }).click();
  expect(
    await page.evaluate(() => localStorage.getItem("other-account-marker")),
  ).toBe("keep");
  expect(
    await page.evaluate((key) => localStorage.getItem(key), storageKey),
  ).toBeNull();
});

test("a delayed account refresh cannot restore personal content after logout", async ({
  page,
}) => {
  await workspace(page);
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let started: () => void = () => {};
  const ready = new Promise<void>((resolve) => {
    started = resolve;
  });
  await page.route("**/api/auth/me", async (route) => {
    started();
    await held;
    try {
      await route.fulfill({
        json: {
          id: "reader-1",
          username: "reader",
          displayName: "지연된 이전 계정",
          role: "ADMIN",
          mustChangePassword: false,
        },
      });
    } catch {
      /* Aborted by logout. */
    }
  });
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  await ready;
  await page.getByRole("button", { name: "로그아웃", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "로그인", exact: true }),
  ).toBeVisible();
  release();
  await expect(page.getByText("지연된 이전 계정", { exact: true })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", { name: "로그인", exact: true }),
  ).toBeVisible();
});

test("a stale topic editor cannot overwrite a note received from another tab", async ({
  page,
}) => {
  await workspace(page);
  await page.goto("/topics/topic-1?tab=note");
  const editor = page.getByPlaceholder(/우리 프로젝트에서는 BFF/);
  await editor.fill("작성 중인 내 메모");
  await page.evaluate(
    ({ key }) => {
      const data = JSON.parse(localStorage.getItem(key)!);
      data.notes["topic-1"] = "다른 탭의 최신 메모";
      const raw = JSON.stringify(data);
      localStorage.setItem(key, raw);
      window.dispatchEvent(
        new StorageEvent("storage", {
          key,
          newValue: raw,
          storageArea: localStorage,
        }),
      );
    },
    { key: storageKey },
  );
  await expect(editor).toHaveValue("작성 중인 내 메모");
  await page.getByRole("button", { name: "메모 저장", exact: true }).click();
  expect(
    await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)!).notes["topic-1"],
      storageKey,
    ),
  ).toBe("다른 탭의 최신 메모");
  await expect(
    page.getByText("이 브라우저에 저장되었습니다.", { exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "입력 대신 저장된 메모 불러오기" })
    .click();
  await expect(editor).toHaveValue("다른 탭의 최신 메모");
});

test("a stale checklist editor preserves its input and rejects a concurrent record update", async ({
  page,
}) => {
  await workspace(page);
  await page.goto("/checklists/check-1");
  await page.getByLabel("점검 대상", { exact: true }).fill("작성 중인 대상");
  await page.evaluate(
    ({ key }) => {
      const data = JSON.parse(
        localStorage.getItem(key) ||
          '{"bookmarks":[],"completedTopics":[],"notes":{},"checklistProgress":{}}',
      );
      data.checklistRecords = {
        "check-1": {
          target: "다른 탭의 대상",
          checkedAt: "2026-12-09T00:00:00Z",
          result: "fail",
          note: "최신기록",
        },
      };
      const raw = JSON.stringify(data);
      localStorage.setItem(key, raw);
      window.dispatchEvent(
        new StorageEvent("storage", {
          key,
          newValue: raw,
          storageArea: localStorage,
        }),
      );
    },
    { key: storageKey },
  );
  await expect(page.getByLabel("점검 대상", { exact: true })).toHaveValue(
    "작성 중인 대상",
  );
  await page
    .getByRole("button", { name: "점검 기록 저장", exact: true })
    .click();
  expect(
    await page.evaluate(
      (key) =>
        JSON.parse(localStorage.getItem(key)!).checklistRecords["check-1"]
          .target,
      storageKey,
    ),
  ).toBe("다른 탭의 대상");
});

test("a delayed API denial from the previous session cannot expire a new login", async ({
  page,
}) => {
  await workspace(page);
  let release: () => void = () => {};
  const hold = new Promise<void>((resolve) => (release = resolve));
  let started: () => void = () => {};
  const ready = new Promise<void>((resolve) => (started = resolve));
  let first = true;
  await page.route("**/api/research/runs", async (route) => {
    if (first) {
      first = false;
      started();
      await hold;
      try {
        await route.fulfill({
          status: 401,
          json: { error: "authentication_required" },
        });
      } catch {
        /* Detached old request may be aborted. */
      }
    } else await route.fulfill({ json: [] });
  });
  await page
    .locator("nav")
    .getByRole("button", { name: "리서치 에이전트", exact: true })
    .click();
  await ready;
  await page.getByRole("button", { name: "로그아웃", exact: true }).click();
  await page.getByLabel("아이디", { exact: true }).fill("reader");
  await page.getByLabel("비밀번호", { exact: true }).fill("fixture-password");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "로그아웃", exact: true }),
  ).toBeVisible();
  const oldDenial = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/research/runs" &&
      response.status() === 401,
  );
  release();
  await (await oldDenial).finished();
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await expect(
    page.getByRole("button", { name: "로그아웃", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "로그인", exact: true }),
  ).toHaveCount(0);
});
