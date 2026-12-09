import { UserLearningState, ChecklistRecord } from "../types";

export const MAX_BACKUP_BYTES = 2 * 1024 * 1024;
const unsafe = new Set(["__proto__", "constructor", "prototype"]);
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const id = (v: unknown): v is string =>
  typeof v === "string" && v.length > 0 && v.length <= 256 && !unsafe.has(v);
const entries = (v: unknown) =>
  object(v) && Object.keys(v).length <= 10000 && Object.keys(v).every(id);
const strings = (v: unknown): v is string[] =>
  Array.isArray(v) && v.length <= 10000 && v.every(id);
const date = (v: unknown) =>
  typeof v === "string" && Number.isFinite(Date.parse(v));
export const emptyLearning = (): UserLearningState => ({
  bookmarks: [],
  completedTopics: [],
  notes: {},
  checklistProgress: {},
  checklistRecords: {},
  recentTopics: [],
});

export function normalizeLearning(value: unknown): UserLearningState {
  if (
    !object(value) ||
    !strings(value.bookmarks) ||
    !strings(value.completedTopics) ||
    !entries(value.notes) ||
    !entries(value.checklistProgress)
  )
    throw new Error("학습 기록 형식이 올바르지 않습니다.");
  if (
    !Object.values(value.notes as object).every(
      (v) => typeof v === "string" && v.length <= 100000,
    ) ||
    !Object.values(value.checklistProgress as object).every(
      (v) => typeof v === "boolean",
    )
  )
    throw new Error("메모 또는 점검 기록 형식이 올바르지 않습니다.");
  const records: Record<string, ChecklistRecord> = {};
  if (value.checklistRecords !== undefined) {
    if (!entries(value.checklistRecords))
      throw new Error("점검 상세 기록 형식이 올바르지 않습니다.");
    for (const [key, v] of Object.entries(value.checklistRecords as object)) {
      if (
        !object(v) ||
        typeof v.target !== "string" ||
        v.target.length > 1000 ||
        typeof v.note !== "string" ||
        v.note.length > 100000 ||
        !["unverified", "pass", "fail", "not_applicable"].includes(
          String(v.result),
        ) ||
        (v.checkedAt !== null && !date(v.checkedAt))
      )
        throw new Error("점검 상세 기록의 대상·일시·결과를 확인해 주세요.");
      records[key] = v as unknown as ChecklistRecord;
    }
  }
  // A legacy checked flag does not prove a test passed or when it was performed.
  for (const [key, checked] of Object.entries(
    value.checklistProgress as object,
  ))
    if (checked && !records[key])
      records[key] = {
        target: "",
        checkedAt: null,
        result: "unverified",
        note: "이전 체크 표시에서 가져온 기록입니다. 실제 확인 결과와 일시는 미확인입니다.",
      };
  const recent = value.recentTopics === undefined ? [] : value.recentTopics;
  if (
    !Array.isArray(recent) ||
    recent.length > 100 ||
    !recent.every(
      (v) =>
        object(v) &&
        id(v.id) &&
        typeof v.step === "number" &&
        Number.isInteger(v.step) &&
        v.step >= 0 &&
        v.step <= 10000 &&
        typeof v.tab === "string" &&
        date(v.viewedAt),
    )
  )
    throw new Error("최근 열람 기록 형식이 올바르지 않습니다.");
  return {
    bookmarks: [...new Set(value.bookmarks)],
    completedTopics: [...new Set(value.completedTopics)],
    notes: { ...(value.notes as Record<string, string>) },
    checklistProgress: {
      ...(value.checklistProgress as Record<string, boolean>),
    },
    checklistRecords: records,
    recentTopics: recent as UserLearningState["recentTopics"],
  };
}

export function parseBackup(
  text: string,
  scope: { serviceId: string; accountId: string },
  knownIds: Set<string>,
) {
  if (new TextEncoder().encode(text).length > MAX_BACKUP_BYTES)
    throw new Error("백업은 2MB 이내만 가져올 수 있습니다.");
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("올바른 JSON 백업이 아닙니다.");
  }
  if (
    !object(data) ||
    ![2, 3].includes(Number(data.version)) ||
    typeof data.version !== "number"
  )
    throw new Error(
      "지원하지 않는 백업 버전입니다. 버전 2 또는 3을 사용해 주세요.",
    );
  if (
    data.version === 3 &&
    (typeof data.serviceId !== "string" || typeof data.accountId !== "string")
  )
    throw new Error("백업의 서비스와 계정 식별자가 없습니다.");
  const state = normalizeLearning(data.userLearning);
  const refs = new Set([
    ...state.bookmarks,
    ...state.completedTopics,
    ...Object.keys(state.notes),
    ...Object.keys(state.checklistProgress),
    ...Object.keys(state.checklistRecords || {}),
    ...(state.recentTopics || []).map((v) => v.id),
  ]);
  return {
    state,
    version: data.version,
    crossAccount:
      data.version === 2 ||
      data.serviceId !== scope.serviceId ||
      data.accountId !== scope.accountId,
    unknownReferences: [...refs].filter((v) => !knownIds.has(v)),
    counts: {
      bookmarks: state.bookmarks.length,
      notes: Object.keys(state.notes).length,
      completed: state.completedTopics.length,
      checks: Object.keys(state.checklistProgress).length,
    },
  };
}

export function mergeLearning(
  current: UserLearningState,
  next: UserLearningState,
): UserLearningState {
  return normalizeLearning({
    ...current,
    ...next,
    bookmarks: [...new Set([...current.bookmarks, ...next.bookmarks])],
    completedTopics: [
      ...new Set([...current.completedTopics, ...next.completedTopics]),
    ],
    notes: { ...current.notes, ...next.notes },
    checklistProgress: {
      ...current.checklistProgress,
      ...next.checklistProgress,
    },
    checklistRecords: { ...current.checklistRecords, ...next.checklistRecords },
    recentTopics: [
      ...(next.recentTopics || []),
      ...(current.recentTopics || []),
    ]
      .filter((v, i, list) => list.findIndex((x) => x.id === v.id) === i)
      .slice(0, 50),
  });
}
export type BackupPreview = ReturnType<typeof parseBackup>;
