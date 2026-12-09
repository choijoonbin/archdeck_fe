import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Topic,
  GlossaryTerm,
  ComparisonMatrix,
  ChecklistItem,
  UserLearningState,
  Insight,
  ChecklistRecord,
  LearningPath,
} from "../types";
import { apiService } from "../services/apiClient";
import { useAuth } from "./AuthContext";
import {
  emptyLearning,
  normalizeLearning,
  parseBackup,
  mergeLearning,
  BackupPreview,
} from "../lib/learningStorage";
import {
  readRoute,
  routeUrl,
  WorkspaceRoute,
  RoutePatch,
  View,
} from "../lib/workspaceRoute";
export type { View } from "../lib/workspaceRoute";
type Resource =
  "topics" | "glossary" | "comparisons" | "checklists" | "insights" | "paths";
const resources: Resource[] = [
  "topics",
  "glossary",
  "comparisons",
  "checklists",
  "insights",
  "paths",
];
interface LearningContextValue extends UserLearningState {
  topics: Topic[];
  glossaryTerms: GlossaryTerm[];
  comparisons: ComparisonMatrix[];
  checklists: ChecklistItem[];
  insights: Insight[];
  learningPaths: LearningPath[];
  loading: boolean;
  error: string;
  storageError: string;
  dirty: boolean;
  recoveryRaw: string | null;
  hasRestoreBackup: boolean;
  resourceErrors: Partial<Record<Resource, string>>;
  insightsLoading: boolean;
  refresh: () => Promise<void>;
  isBackendConnected: boolean;
  toggleBookmark: (id: string) => boolean;
  toggleCompleted: (id: string) => boolean;
  updateNote: (id: string, text: string, expectedText?: string) => boolean;
  toggleChecklist: (id: string) => boolean;
  saveChecklistRecord: (
    id: string,
    record: ChecklistRecord,
    expected?: ChecklistRecord | null,
  ) => boolean;
  addCustomTopic: (item: Topic) => Promise<boolean>;
  addCustomGlossary: (item: GlossaryTerm) => Promise<boolean>;
  exportDataJson: () => string;
  previewImport: (text: string) => BackupPreview;
  importDataJson: (
    text: string,
    mode?: "replace" | "merge",
    acknowledged?: boolean,
  ) => boolean;
  undoRestore: () => boolean;
  clearPersonalData: () => boolean;
  retrySave: () => boolean;
  reloadStored: () => void;
  currentView: View;
  route: WorkspaceRoute;
  navigate: (
    view: View,
    id?: string,
    patch?: RoutePatch,
    replace?: boolean,
  ) => void;
  setRouteQuery: (patch: RoutePatch, replace?: boolean) => void;
  setCurrentView: (view: View) => void;
  activeTopicId: string;
  setActiveTopicId: (id: string) => void;
  recordRecent: (id: string, step?: number, tab?: string) => void;
}
const Context = createContext<LearningContextValue | null>(null);
function load(key: string) {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key);
    return {
      state:
        raw === null ? emptyLearning() : normalizeLearning(JSON.parse(raw)),
      raw,
      blocked: false,
      error: "",
    };
  } catch {
    return {
      state: emptyLearning(),
      raw,
      blocked: true,
      error:
        "기존 기록을 읽을 수 없어 자동 덮어쓰기를 중지했습니다. 내 서재에서 원본을 백업한 뒤 복구해 주세요.",
    };
  }
}
export function LearningProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const serviceId = location.origin;
  const accountId = user!.id;
  const key = "archdeck:learning:v2:" + serviceId + ":" + accountId;
  const [initial] = useState(() => load(key));
  const [state, setState] = useState(initial.state);
  const stateRef = useRef(state),
    rawRef = useRef(initial.raw),
    blocked = useRef(initial.blocked),
    dirtyRef = useRef(false);
  const [storageError, setStorageError] = useState(initial.error),
    [dirty, setDirty] = useState(false),
    [recoveryRaw, setRecoveryRaw] = useState(
      initial.blocked ? initial.raw : null,
    );
  const [hasRestoreBackup, setHasRestoreBackup] = useState(() => {
    try {
      return localStorage.getItem(key + ":before-restore") !== null;
    } catch {
      return false;
    }
  });
  const [topics, setTopics] = useState<Topic[]>([]),
    [glossaryTerms, setGlossary] = useState<GlossaryTerm[]>([]),
    [comparisons, setComparisons] = useState<ComparisonMatrix[]>([]),
    [checklists, setChecklists] = useState<ChecklistItem[]>([]),
    [insights, setInsights] = useState<Insight[]>([]),
    [learningPaths, setPaths] = useState<LearningPath[]>([]);
  const [resourceErrors, setErrors] = useState<
    Partial<Record<Resource, string>>
  >({});
  const [pending, setPending] = useState<Resource[]>(resources);
  const requestRef = useRef<AbortController | null>(null);
  const [route, setRoute] = useState(readRoute);
  const routeRef = useRef(route),
    lastTopic = useRef(route.view === "topics" ? route.id : "");
  const assignState = (next: UserLearningState) => {
    stateRef.current = next;
    setState(next);
  };
  const markDirty = (value: boolean) => {
    dirtyRef.current = value;
    setDirty(value);
  };
  const persist = (next: UserLearningState, allowRecovery = false): boolean => {
    assignState(next);
    markDirty(true);
    try {
      if (blocked.current && !allowRecovery)
        throw new Error(
          "기존 원본을 보호하고 있습니다. 내 서재에서 백업·복구를 먼저 진행해 주세요.",
        );
      if (localStorage.getItem(key) !== rawRef.current)
        throw new Error(
          "다른 탭에서 기록이 변경됐습니다. 현재 내용을 JSON으로 백업한 뒤 저장본을 다시 읽어 주세요.",
        );
      const raw = JSON.stringify(next);
      localStorage.setItem(key, raw);
      rawRef.current = raw;
      blocked.current = false;
      setRecoveryRaw(null);
      setStorageError("");
      markDirty(false);
      return true;
    } catch (e) {
      setStorageError(
        e instanceof Error &&
          !["QuotaExceededError", "SecurityError"].includes(e.name)
          ? e.message
          : "이 브라우저에 저장하지 못했습니다. 입력은 유지됩니다. JSON 백업 또는 다시 저장을 이용해 주세요.",
      );
      return false;
    }
  };
  const reloadStored = () => {
    const value = load(key);
    rawRef.current = value.raw;
    blocked.current = value.blocked;
    assignState(value.state);
    markDirty(false);
    setStorageError(value.error);
    setRecoveryRaw(value.blocked ? value.raw : null);
  };
  useEffect(() => {
    const storage = (event: StorageEvent) => {
      if (event.key !== key) return;
      if (dirtyRef.current) {
        setStorageError(
          "다른 탭의 변경이 있습니다. 현재 미저장 내용을 백업한 뒤 저장본을 다시 읽어 주세요.",
        );
        return;
      }
      reloadStored();
    };
    window.addEventListener("storage", storage);
    return () => window.removeEventListener("storage", storage);
  }, [key]);
  const refresh = async () => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setPending(resources);
    setErrors({});
    const loaders = [
      apiService.getTopics,
      apiService.getGlossary,
      apiService.getComparisons,
      apiService.getChecklists,
      apiService.getInsights,
      apiService.getLearningPaths,
    ];
    const setters = [
      setTopics,
      setGlossary,
      setComparisons,
      setChecklists,
      setInsights,
      setPaths,
    ];
    await Promise.allSettled(
      resources.map(async (resource, index) => {
        try {
          const data = await loaders[index](controller.signal);
          if (!controller.signal.aborted)
            (setters[index] as (v: unknown[]) => void)(
              Array.isArray(data) ? data : [],
            );
        } catch (e) {
          if (!controller.signal.aborted) {
            (setters[index] as (v: unknown[]) => void)([]);
            setErrors((p) => ({ ...p, [resource]: (e as Error).message }));
          }
        } finally {
          if (!controller.signal.aborted)
            setPending((p) => p.filter((v) => v !== resource));
        }
      }),
    );
  };
  useEffect(() => {
    refresh();
    return () => requestRef.current?.abort();
  }, []);
  useEffect(() => {
    const pop = () => {
      const next = readRoute();
      routeRef.current = next;
      if (next.view === "topics" && next.id) lastTopic.current = next.id;
      setRoute(next);
    };
    window.addEventListener("popstate", pop);
    window.addEventListener("archdeck-route", pop);
    return () => {
      window.removeEventListener("popstate", pop);
      window.removeEventListener("archdeck-route", pop);
    };
  }, []);
  const navigate = (
    view: View,
    id = "",
    patch: RoutePatch = {},
    replace = false,
  ) => {
    const url = routeUrl(view, id, patch);
    if (location.pathname + location.search !== url)
      history[replace ? "replaceState" : "pushState"]({}, "", url);
    const next = readRoute();
    routeRef.current = next;
    if (view === "topics" && id) lastTopic.current = id;
    setRoute(next);
    window.dispatchEvent(new Event("archdeck-route"));
  };
  const setRouteQuery = (patch: RoutePatch, replace = true) =>
    navigate(
      routeRef.current.view,
      routeRef.current.id,
      { ...routeRef.current.params, tag: routeRef.current.tags, ...patch },
      replace,
    );
  const setCurrentView = (view: View) => {
    const current = routeRef.current;
    if (current.view === view) return;
    navigate(view, view === "topics" ? lastTopic.current : "");
  };
  const mutate = (fn: (p: UserLearningState) => UserLearningState) =>
    persist(fn(stateRef.current));
  const toggle = (field: "bookmarks" | "completedTopics", id: string) =>
    mutate((p) => ({
      ...p,
      [field]: p[field].includes(id)
        ? p[field].filter((v) => v !== id)
        : [...p[field], id],
    }));
  const knownIds = () =>
    new Set(
      [
        ...topics,
        ...glossaryTerms,
        ...comparisons,
        ...checklists,
        ...insights,
      ].map((v) => v.id),
    );
  const previewImport = (text: string) =>
    parseBackup(text, { serviceId, accountId }, knownIds());
  const exportDataJson = () =>
    JSON.stringify(
      {
        version: 3,
        serviceId,
        accountId,
        exportedAt: new Date().toISOString(),
        userLearning: stateRef.current,
      },
      null,
      2,
    );
  const importDataJson = (
    text: string,
    mode: "replace" | "merge" = "replace",
    acknowledged = false,
  ) => {
    try {
      if (dirtyRef.current)
        throw new Error(
          "미저장 기록이 있습니다. 현재 입력을 JSON으로 백업하고 저장한 뒤 복원해 주세요.",
        );
      const preview = previewImport(text);
      if (preview.crossAccount && !acknowledged)
        throw new Error(
          "계정·서비스가 다르거나 식별자가 없는 백업입니다. 소유한 기록인지 확인해 주세요.",
        );
      const original = localStorage.getItem(key);
      if (original !== rawRef.current)
        throw new Error("다른 탭의 변경을 확인한 뒤 다시 복원해 주세요.");
      localStorage.setItem(
        key + ":before-restore",
        JSON.stringify({ raw: original }),
      );
      setHasRestoreBackup(true);
      return persist(
        mode === "merge"
          ? mergeLearning(stateRef.current, preview.state)
          : preview.state,
        true,
      );
    } catch (e) {
      setStorageError((e as Error).message);
      return false;
    }
  };
  const undoRestore = () => {
    try {
      const snapshot = JSON.parse(
        localStorage.getItem(key + ":before-restore") || "null",
      );
      if (
        !snapshot ||
        (snapshot.raw !== null && typeof snapshot.raw !== "string")
      )
        return false;
      if (localStorage.getItem(key) !== rawRef.current)
        throw new Error("다른 탭의 변경을 확인한 뒤 다시 시도해 주세요.");
      if (snapshot.raw === null) localStorage.removeItem(key);
      else localStorage.setItem(key, snapshot.raw);
      reloadStored();
      return true;
    } catch {
      setStorageError(
        "복원 전 기록으로 되돌리지 못했습니다. 현재 기록은 유지됩니다.",
      );
      return false;
    }
  };
  const clearPersonalData = () => {
    try {
      localStorage.removeItem(key + ":before-restore");
      localStorage.removeItem(key);
      rawRef.current = null;
      blocked.current = false;
      assignState(emptyLearning());
      markDirty(false);
      setStorageError("");
      setRecoveryRaw(null);
      setHasRestoreBackup(false);
      return true;
    } catch {
      setStorageError(
        "이 기기의 기록을 지우지 못했습니다. 브라우저 저장 권한을 확인해 주세요.",
      );
      return false;
    }
  };
  const recordRecent = (id: string, step = 0, tab = "overview") => {
    if (blocked.current || dirtyRef.current || !topics.some((t) => t.id === id))
      return;
    const old = stateRef.current.recentTopics?.[0];
    if (old?.id === id && old.step === step && old.tab === tab) return;
    mutate((p) => ({
      ...p,
      recentTopics: [
        { id, step, tab, viewedAt: new Date().toISOString() },
        ...(p.recentTopics || []).filter((v) => v.id !== id),
      ].slice(0, 50),
    }));
  };
  const resourceForView: Partial<Record<View, Resource>> = {
    home: "topics",
    topics: "topics",
    comparisons: "comparisons",
    glossary: "glossary",
    checklists: "checklists",
    paths: "paths",
  };
  const currentResource = resourceForView[route.view];
  const saveCustom = async (
    item: Topic | GlossaryTerm,
    kind: "topic" | "glossary",
  ) => {
    try {
      if (kind === "topic") await apiService.saveCustomTopic(item as Topic);
      else await apiService.saveCustomGlossary(item as GlossaryTerm);
      await refresh();
      return true;
    } catch {
      return false;
    }
  };
  return (
    <Context.Provider
      value={{
        ...state,
        topics,
        glossaryTerms,
        comparisons,
        checklists,
        insights,
        learningPaths,
        route,
        currentView: route.view,
        activeTopicId: route.view === "topics" ? route.id : lastTopic.current,
        navigate,
        setRouteQuery,
        setCurrentView,
        setActiveTopicId: (id) => navigate("topics", id),
        loading: currentResource ? pending.includes(currentResource) : false,
        error: currentResource ? resourceErrors[currentResource] || "" : "",
        resourceErrors,
        insightsLoading: pending.includes("insights"),
        storageError,
        dirty,
        recoveryRaw,
        hasRestoreBackup,
        refresh,
        isBackendConnected: !Object.keys(resourceErrors).length,
        toggleBookmark: (id) => toggle("bookmarks", id),
        toggleCompleted: (id) => toggle("completedTopics", id),
        updateNote: (id, text, expectedText) => {
          if (
            expectedText !== undefined &&
            (stateRef.current.notes[id] || "") !== expectedText
          ) {
            setStorageError(
              "다른 탭에서 메모가 변경됐습니다. 작성 중인 입력을 보존했습니다. 저장된 메모를 확인한 뒤 다시 작성해 주세요.",
            );
            return false;
          }
          return mutate((p) => ({ ...p, notes: { ...p.notes, [id]: text } }));
        },
        toggleChecklist: (id) =>
          mutate((p) => ({
            ...p,
            checklistProgress: {
              ...p.checklistProgress,
              [id]: !p.checklistProgress[id],
            },
          })),
        saveChecklistRecord: (id, record, expected) => {
          const signature = (v?: ChecklistRecord | null) =>
            JSON.stringify([v?.target, v?.checkedAt, v?.result, v?.note]);
          if (
            expected !== undefined &&
            signature(stateRef.current.checklistRecords?.[id]) !==
              signature(expected)
          ) {
            setStorageError(
              "다른 탭에서 점검 기록이 변경됐습니다. 입력을 보존했습니다. 저장본을 확인한 뒤 다시 작성해 주세요.",
            );
            return false;
          }
          return mutate((p) => ({
            ...p,
            checklistRecords: { ...p.checklistRecords, [id]: record },
            checklistProgress: {
              ...p.checklistProgress,
              [id]: record.result !== "unverified",
            },
          }));
        },
        recordRecent,
        addCustomTopic: (item) => saveCustom(item, "topic"),
        addCustomGlossary: (item) => saveCustom(item, "glossary"),
        exportDataJson,
        previewImport,
        importDataJson,
        undoRestore,
        clearPersonalData,
        retrySave: () => persist(stateRef.current),
        reloadStored,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useLearning() {
  const value = useContext(Context);
  if (!value) throw new Error("LearningProvider is required");
  return value;
}
