import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

type ReviewEnvironment = {
  baseURL: string;
  username: string;
  password: string;
  runId: string;
  candidateId: string;
  expectedDraftLanguage?: "ko";
};

// Credentials, traces, videos and API response bodies never become test artifacts.
process.umask(0o077);
test.use({ trace: "off", video: "off", screenshot: "off" });
const envFile = process.env.ARCHDECK_LIVE_REVIEW_ENV_FILE;
const enabled = process.env.ARCHDECK_LIVE_REVIEW_E2E === "true";

function readEnvironment(): ReviewEnvironment {
  const info = fs.lstatSync(envFile!);
  if (!info.isFile() || (info.mode & 0o777) !== 0o600 || info.size > 16_384)
    throw new Error(
      "Live review requires a regular JSON environment file with mode 0600.",
    );
  let value: ReviewEnvironment;
  try {
    value = JSON.parse(fs.readFileSync(envFile!, "utf8"));
  } catch {
    throw new Error("Live review environment is not valid JSON.");
  }
  if (
    !value ||
    ["baseURL", "username", "password", "runId", "candidateId"].some(
      (key) =>
        typeof value[key as keyof ReviewEnvironment] !== "string" ||
        !value[key as keyof ReviewEnvironment],
    ) ||
    ![value.runId, value.candidateId].every((id) =>
      /^[A-Za-z0-9_-]{1,80}$/.test(id),
    ) ||
    (value.expectedDraftLanguage !== undefined &&
      value.expectedDraftLanguage !== "ko")
  )
    throw new Error("Live review environment is missing required fields.");
  let url: URL;
  try {
    url = new URL(value.baseURL);
  } catch {
    throw new Error("Live review requires a local HTTP(S) service URL.");
  }
  if (
    !["http:", "https:"].includes(url.protocol) ||
    !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/"
  )
    throw new Error("Live review requires a local HTTP(S) service origin.");
  return { ...value, baseURL: url.origin };
}

async function readAPI(page: Page, baseURL: string, endpoint: string) {
  const response = await page.request.get(
    new URL(endpoint, baseURL).toString(),
  );
  if (!response.ok())
    throw new Error(
      `Read-only research API check returned HTTP ${response.status()}.`,
    );
  return response.json();
}

function privateJSON(file: string, value: unknown) {
  fs.writeFileSync(file, JSON.stringify(value, null, 2), { mode: 0o600 });
  fs.chmodSync(file, 0o600);
}

const normalize = (value: string) =>
  value.normalize("NFC").replace(/\s+/gu, " ").trim();

test("prepared live Kiro run and draft reach the administrator review screen without publication", async ({
  page,
  context,
}) => {
  test.skip(
    !enabled || !envFile || !fs.existsSync(envFile),
    "Provide an explicitly enabled, private live-review environment file.",
  );
  const settings = readEnvironment();
  const blockedMutations: string[] = [];
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== settings.baseURL) return route.abort();
    if (
      !["GET", "HEAD", "OPTIONS"].includes(request.method()) &&
      !(request.method() === "POST" && url.pathname === "/api/auth/login")
    ) {
      blockedMutations.push(`${request.method()} ${url.pathname}`);
      return route.abort();
    }
    return route.continue();
  });
  await page.goto(settings.baseURL);
  await page.getByLabel("아이디", { exact: true }).fill(settings.username);
  // Avoid a locator.fill(password) call log containing the credential on failure.
  await page
    .getByLabel("비밀번호", { exact: true })
    .evaluate((element, password) => {
      const input = element as HTMLInputElement;
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!.call(input, password);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }, settings.password);
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "이해하고, 비교하고, 설계하세요." }),
  ).toBeVisible();
  const account = await readAPI(page, settings.baseURL, "/api/auth/me");
  expect(account.role).toBe("ADMIN");
  expect(account.mustChangePassword).toBe(false);

  const runs = await readAPI(page, settings.baseURL, "/api/research/runs");
  const run = runs.find((item: any) => item.id === settings.runId);
  expect(Boolean(run), "Prepared run must exist.").toBe(true);
  expect(run.status).toBe("needs_review");
  expect(run.result?.status).toBe("needs_review");
  expect(run.result?.published).toBe(false);
  expect(run.result?.usage?.providerInfo?.provider).toBe("kiro");
  expect(run.result?.usage?.providerInfo?.cleanupStatus).toBe("removed");
  expect(run.result?.usage?.costStatus).toBe("not_priced");
  expect(run.result?.usage?.outputLimitEnforcement).toBe(
    "local_response_bytes",
  );
  expect(run.result?.documents?.length).toBeGreaterThan(0);

  const candidates = await readAPI(
    page,
    settings.baseURL,
    "/api/research/candidates",
  );
  const candidate = candidates.find(
    (item: any) => item.id === settings.candidateId,
  );
  expect(Boolean(candidate), "Prepared candidate must exist.").toBe(true);
  expect(candidate.runId).toBe(settings.runId);
  expect(candidate.status).toBe("needs_review");
  expect(
    typeof candidate.title === "string" && candidate.title.length > 0,
  ).toBe(true);
  expect(candidate.claims?.length).toBeGreaterThan(0);
  expect(candidate.issues?.length ?? 0).toBe(0);
  expect(candidate.documents?.length).toBeGreaterThan(0);
  if (settings.expectedDraftLanguage === "ko") {
    for (const [field, text] of [
      ["title", candidate.title],
      ["summary", candidate.summary],
      ...candidate.claims.map((claim: any, index: number) => [
        `claim ${index + 1}`,
        claim.text,
      ]),
    ])
      expect(
        typeof text === "string" && /[가-힣]/u.test(text),
        `Prepared draft ${field} must contain Korean text.`,
      ).toBe(true);
  }
  for (const claim of candidate.claims) {
    expect(claim.evidence?.length).toBeGreaterThan(0);
    for (const evidence of claim.evidence) {
      const document = candidate.documents.find(
        (item: any) =>
          (item.source_id || item.sourceId) ===
          (evidence.source_id || evidence.sourceId),
      );
      expect(
        Boolean(document),
        "Claim must reference a collected document.",
      ).toBe(true);
      expect(new URL(document.url).protocol).toBe("https:");
      expect(Boolean(document.published_at || document.publishedAt)).toBe(true);
      expect(Boolean(document.observed_at || document.observedAt)).toBe(true);
      expect(
        typeof evidence.quote === "string" && evidence.quote.trim().length > 0,
      ).toBe(true);
      expect(
        normalize(document.excerpt).includes(normalize(evidence.quote)),
      ).toBe(true);
    }
  }

  const diagnostics = await readAPI(
    page,
    settings.baseURL,
    "/api/research/providers",
  );
  expect(diagnostics.connectionStatus).toBe("connected");
  expect(diagnostics.selectedProvider).toBe("kiro");
  expect(diagnostics.externalCalls).toBe(0);
  const provider = diagnostics.providers.find(
    (item: any) => item.id === "kiro",
  );
  expect(
    provider?.selected && provider?.configured && provider?.liveEnabled,
  ).toBe(true);
  expect(provider?.capabilities?.transport).toBe("local_cli");
  expect(provider?.capabilities?.output_limit).toBe("local_response_bytes");
  // Verification is process-local and expires; the persisted run receipt is durable evidence.
  expect(["adapter_response_verified", "not_verified"]).toContain(
    provider.verificationStatus,
  );

  const reviewURL = new URL(`/research/${settings.runId}`, settings.baseURL);
  reviewURL.searchParams.set("candidate", settings.candidateId);
  await page.goto(reviewURL.toString());
  await expect(
    page.getByRole("heading", { name: "리서치 에이전트", exact: true }),
  ).toBeVisible();
  const runCard = page.getByRole("article", {
    name: `실행 ${settings.runId.slice(0, 8)}`,
    exact: true,
  });
  await expect(runCard).toContainText("검토 대기");
  await expect(runCard).toContainText("단가 미확인");
  await expect(
    runCard.getByRole("button", {
      name: `후보 검토: ${candidate.title}`,
      exact: true,
    }),
  ).toBeVisible();
  const card = page.locator(`[data-candidate-id="${settings.candidateId}"]`);
  await expect(
    card.getByRole("heading", { name: candidate.title, exact: true }),
  ).toBeVisible();
  await expect(card.locator(".eyebrow")).toContainText("needs_review");
  if (candidate.reviewReason) {
    const savedReview = card.getByRole("region", {
      name: "최근 관리자 검토",
      exact: true,
    });
    await expect(
      savedReview.getByRole("heading", {
        name: "저장된 검토 메모",
        exact: true,
      }),
    ).toBeVisible();
    await expect(savedReview.locator("p")).toHaveText(candidate.reviewReason);
    await expect(savedReview.locator("input, textarea, button")).toHaveCount(0);
  }
  const evidencePanel = card.getByRole("region", {
    name: "주장과 수집 근거 대조",
    exact: true,
  });
  await expect(evidencePanel.locator(".evidence")).toHaveCount(
    candidate.claims.length,
  );
  if (settings.expectedDraftLanguage === "ko") {
    const summary = card.locator(":scope > p").first();
    await expect(summary).toBeVisible();
    await expect(summary).toHaveText(candidate.summary);
    for (const [index, claim] of candidate.claims.entries())
      await expect(
        evidencePanel.getByRole("heading", {
          name: `주장 ${index + 1} · ${claim.text}`,
          exact: true,
        }),
      ).toBeVisible();
  }
  for (const [index, claim] of candidate.claims.entries()) {
    const quotes = evidencePanel
      .locator(".evidence")
      .nth(index)
      .locator("blockquote");
    await expect(quotes).toHaveCount(claim.evidence.length);
    for (const [quoteIndex, evidence] of claim.evidence.entries())
      await expect(quotes.nth(quoteIndex)).toHaveText(evidence.quote);
  }
  await expect(
    evidencePanel
      .getByRole("link", { name: "원문에서 대조 ↗", exact: true })
      .first(),
  ).toBeVisible();
  const publish = card.getByRole("button", {
    name: "승인하고 게시",
    exact: true,
  });
  await expect(publish).toBeDisabled();
  await expect(
    card.getByLabel("출처와 주장을 검토했으며 게시를 승인합니다."),
  ).not.toBeChecked();

  const reason = card.getByLabel("검토 사유", { exact: true });
  await reason.focus();
  await expect(reason).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    card.getByLabel("출처와 주장을 검토했으며 게시를 승인합니다."),
  ).toBeFocused();
  await expect(publish).toBeDisabled();
  const providerSummary = page
    .locator("summary")
    .filter({ hasText: /^모델 제공자와 연결 상태$/ });
  await providerSummary.focus();
  await page.keyboard.press("Enter");
  const providerPanel = page
    .locator("details")
    .filter({ has: providerSummary });
  await expect(
    providerPanel.getByRole("heading", {
      name: "Kiro · 현재 선택",
      exact: true,
    }),
  ).toBeVisible();
  await expect(providerPanel).toContainText("호출 방식: 로컬 Headless CLI");
  await expect(providerPanel).toContainText(
    "미보고 사용량을 무료나 0원으로 계산하지 않습니다.",
  );
  await expect(providerPanel.locator('input[type="password"]')).toHaveCount(0);

  const artifactDirectory = path.resolve(
    "artifacts/live-review",
    settings.runId,
  );
  fs.mkdirSync(artifactDirectory, { recursive: true, mode: 0o700 });
  fs.chmodSync(artifactDirectory, 0o700);
  const screenshot = async (name: string) => {
    const destination = path.join(artifactDirectory, name);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: destination, fullPage: true });
    fs.chmodSync(destination, 0o600);
  };
  for (const width of [1440, 1280, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect(card).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    await screenshot(`review-${width}.png`);
  }
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => {
    document.documentElement.style.zoom = "2";
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  await screenshot("review-zoom200-reduced-motion.png");
  await page.evaluate(() => {
    document.documentElement.style.zoom = "";
  });

  const after = (
    await readAPI(page, settings.baseURL, "/api/research/candidates")
  ).find((item: any) => item.id === settings.candidateId);
  expect(after.status).toBe(candidate.status);
  expect(after.candidateVersion).toBe(candidate.candidateVersion);
  expect(blockedMutations).toHaveLength(0);
  privateJSON(path.join(artifactDirectory, "verification-summary.json"), {
    checkedAt: new Date().toISOString(),
    runId: settings.runId,
    candidateId: settings.candidateId,
    runStatus: run.status,
    candidateStatus: after.status,
    candidateVersion: after.candidateVersion,
    collectedDocuments: run.result.documents.length,
    claims: candidate.claims.length,
    expectedDraftLanguage: settings.expectedDraftLanguage ?? null,
    provider: "kiro",
    cleanupStatus: run.result.usage.providerInfo.cleanupStatus,
    usageStatus: run.result.usage.usageStatus,
    costStatus: run.result.usage.costStatus,
    diagnosticExternalCalls: diagnostics.externalCalls,
    reviewMutations: 0,
    publicationPerformed: false,
    screenshots: [1440, 1280, 390, 320]
      .map((width) => `review-${width}.png`)
      .concat("review-zoom200-reduced-motion.png"),
  });
});
