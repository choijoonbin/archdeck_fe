import {
  Topic,
  ComparisonMatrix,
  GlossaryTerm,
  ChecklistItem,
  Insight,
  LearningPath,
} from "../types";
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields: { path: string; message: string }[] = [],
    public code = "request_failed",
  ) {
    super(message);
  }
}
let csrf: { token: string; headerName: string } | null = null;
let authGeneration = 0;
export async function request<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const generation = authGeneration;
  const current = () => {
    if (generation !== authGeneration)
      throw new ApiError(
        409,
        "로그인 상태가 변경됐습니다. 현재 계정에서 다시 시도해 주세요.",
        [],
        "auth_state_changed",
      );
  };
  const method = options.method || "GET";
  const headers = new Headers(options.headers);
  if (!["GET", "HEAD"].includes(method)) {
    let token = csrf;
    if (!token) {
      token = await request("/auth/csrf");
      current();
      csrf = token;
    }
    headers.set(token.headerName || "X-CSRF-TOKEN", token.token);
    if (options.body && !(options.body instanceof URLSearchParams))
      headers.set("Content-Type", "application/json");
  }
  current();
  const res = await fetch("/api" + path, {
    ...options,
    headers,
    credentials: "same-origin",
    cache: "no-store",
    signal: options.signal
      ? AbortSignal.any([options.signal, AbortSignal.timeout(30000)])
      : AbortSignal.timeout(30000),
  });
  current();
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith("/auth/"))
      window.dispatchEvent(new Event("archdeck-session-expired"));
    let message =
      res.status === 401
        ? "아이디 또는 비밀번호를 확인해 주세요."
        : res.status === 403
          ? "이 작업을 수행할 권한이 없습니다."
          : res.status === 409
            ? "다른 변경이 있습니다. 새로고침 후 다시 확인해 주세요."
            : "요청을 완료하지 못했습니다. 다시 시도해 주세요.";
    let detail: any = {};
    try {
      detail = await res.json();
    } catch {
      /* Non-JSON upstream failures remain generic. */
    }
    const fields = Array.isArray(detail.fields)
      ? detail.fields
      : Array.isArray(detail.fieldErrors)
        ? detail.fieldErrors
        : [];
    if (res.status === 400) message = "입력 항목을 확인해 주세요.";
    throw new ApiError(
      res.status,
      message,
      fields.filter(
        (v: any) =>
          typeof v?.path === "string" && typeof v?.message === "string",
      ),
      typeof detail.error === "string" ? detail.error : "request_failed",
    );
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  current();
  return text ? JSON.parse(text) : undefined;
}
export function resetCsrf() {
  authGeneration += 1;
  csrf = null;
}
export const apiService = {
  getTopics: (signal?: AbortSignal) => request<Topic[]>("/topics", { signal }),
  getComparisons: (signal?: AbortSignal) =>
    request<ComparisonMatrix[]>("/comparisons", { signal }),
  getGlossary: (signal?: AbortSignal) =>
    request<GlossaryTerm[]>("/glossary", { signal }),
  getChecklists: (signal?: AbortSignal) =>
    request<ChecklistItem[]>("/checklists", { signal }),
  getLearningPaths: (signal?: AbortSignal) =>
    request<LearningPath[]>("/learning-paths", { signal }),
  getInsights: (signal?: AbortSignal) =>
    request<Insight[]>("/insights", { signal }),
  saveCustomTopic: async (topic: Topic) => {
    await request("/topics", { method: "POST", body: JSON.stringify(topic) });
    return true;
  },
  saveCustomGlossary: async (term: GlossaryTerm) => {
    await request("/glossary", { method: "POST", body: JSON.stringify(term) });
    return true;
  },
};
