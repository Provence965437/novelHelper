"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type SettingType = "STYLE" | "PERSON" | "WORLD" | "LOCATION";
type TabKind = "CHAPTER" | SettingType;
type FolderType = "CHAPTERS" | SettingType;
type ChapterStatus = "DRAFT" | "GENERATED";

interface Setting {
  id: string;
  type: SettingType;
  name: string;
  description: string;
  attributes: Record<string, unknown>;
  createdAt: string;
}

interface Chapter {
  id: string;
  title: string;
  summary: string;
  content: string;
  status: ChapterStatus;
  createdAt: string;
  updatedAt: string;
}

interface OpenedTab {
  id: string;
  kind: TabKind;
  title: string;
  itemId: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  canConfirmNext?: boolean;
}

interface ChatSession {
  id: string;
  title: string;
  mode: "STYLE" | "CHARACTER" | "WORLD" | "CONTENT";
  messages: ChatMessage[];
  createdAt: string;
}

interface ProjectProfile {
  id: string;
  title: string | null;
  genre: string | null;
  tone: string | null;
  audience: string | null;
}

interface AuthUser {
  id: string;
  email: string;
  displayName?: string;
}

type AgentAction =
  | {
      type: "CREATE_CHAPTER";
      name: string;
      description?: string;
      content?: string;
    }
  | {
      type: "CREATE_SETTING";
      settingType: SettingType;
      name: string;
      description?: string;
    };

const chapterStatusText: Record<ChapterStatus, string> = {
  DRAFT: "草稿",
  GENERATED: "已生成",
};

const starterPrompts = [
  {
    mode: "STYLE",
    title: "我想先定下小说的风格",
    description: "题材、文风、叙事视角、目标读者",
    accent: "from-sky-500 to-cyan-400",
    prompt:
      "我想先进行小说风格设定。请你引导我确定题材类型、叙事视角、文风基调、目标读者和风格边界。每次只问少量关键问题，并在有阶段性成果时帮我整理成风格规范草稿。",
  },
  {
    mode: "WORLD",
    title: "我想搭建故事发生的世界",
    description: "时代背景、规则体系、势力与冲突",
    accent: "from-emerald-500 to-teal-400",
    prompt:
      "我想先进行世界观设定。请你引导我构建故事发生的时代、地域、社会结构、力量体系、关键冲突和主要规则。每次只问少量关键问题，并在有阶段性成果时帮我整理成世界观草稿。",
  },
  {
    mode: "CHARACTER",
    title: "我想设计一个关键角色",
    description: "目标、动机、关系、成长弧线",
    accent: "from-amber-500 to-rose-400",
    prompt:
      "我想先进行角色设定。请你引导我设计主角、重要配角或反派的目标、动机、创伤、能力、关系网和成长弧线。每次只问少量关键问题，并在有阶段性成果时帮我整理成角色档案草稿。",
  },
] as const;

export default function Home() {
  const chapterSaveTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const localIdCounter = useRef(0);
  const chapterEditorRef = useRef<HTMLTextAreaElement | null>(null);

  const [loading, setLoading] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);
  const [chaptersLoading, setChaptersLoading] = useState(true);
  const [creatingChapter, setCreatingChapter] = useState(false);
  const [savingChapterIds, setSavingChapterIds] = useState<string[]>([]);
  const [authChecked, setAuthChecked] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [project, setProject] = useState<ProjectProfile | null>(null);
  const [projects, setProjects] = useState<ProjectProfile[]>([]);
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [projectTitleDraft, setProjectTitleDraft] = useState("");
  const [projectLoading, setProjectLoading] = useState(true);
  const [settings, setSettings] = useState<Setting[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [error, setError] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [chatMode, setChatMode] = useState<"STYLE" | "CHARACTER" | "WORLD" | "CONTENT">("STYLE");
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState("");
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [continuePopover, setContinuePopover] = useState<{
    open: boolean;
    x: number;
    y: number;
    insertIndex: number;
    chapterId: string;
  } | null>(null);
  const [continuePrompt, setContinuePrompt] = useState("");
  const [continuing, setContinuing] = useState(false);
  const [openTabs, setOpenTabs] = useState<OpenedTab[]>([]);
  const [activeTabId, setActiveTabId] = useState("");
  const [openSections, setOpenSections] = useState({
    CHAPTERS: true,
    STYLE: true,
    WORLD: true,
    PERSON: true,
    LOCATION: true,
  });

  const activeTab = openTabs.find((tab) => tab.id === activeTabId);
  const activeChapter = activeTab?.kind === "CHAPTER"
    ? chapters.find((chapter) => chapter.id === activeTab.itemId)
    : undefined;
  const activeSetting = activeTab?.kind !== "CHAPTER" && activeTab
    ? settings.find((setting) => setting.id === activeTab.itemId)
    : undefined;

  const styleSettings = useMemo(
    () => settings.filter((setting) => setting.type === "STYLE"),
    [settings],
  );
  const worldSettings = useMemo(
    () => settings.filter((setting) => setting.type === "WORLD"),
    [settings],
  );
  const personSettings = useMemo(
    () => settings.filter((setting) => setting.type === "PERSON"),
    [settings],
  );
  const locationSettings = useMemo(
    () => settings.filter((setting) => setting.type === "LOCATION"),
    [settings],
  );
  const activeChatMessages = chatMessages;
  const activeChatLoading = chatLoading;
  const projectTitle = project?.title?.trim() || "未命名项目";
  const projectSubtitle = [project?.genre, project?.tone].filter(Boolean).join(" / ") || "文件夹与内容文件";

  const resetWorkspaceState = () => {
    setProject(null);
    setProjects([]);
    setSettings([]);
    setChapters([]);
    setSessions([]);
    setChatMessages([]);
    setActiveSessionId("");
    setOpenTabs([]);
    setActiveTabId("");
    setProjectTitleDraft("");
  };

  const markChapterSaving = (chapterId: string, saving: boolean) => {
    setSavingChapterIds((current) => {
      if (saving) {
        return current.includes(chapterId) ? current : [...current, chapterId];
      }

      return current.filter((id) => id !== chapterId);
    });
  };

  const nextLocalId = (prefix: string) => {
    localIdCounter.current += 1;
    const randomPart = typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : String(localIdCounter.current);
    return `${prefix}-${randomPart}`;
  };

  const persistChapter = async (chapter: Chapter) => {
    markChapterSaving(chapter.id, true);

    try {
      const response = await fetch(`/api/chapters/${chapter.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: chapter.title,
          summary: chapter.summary,
          content: chapter.content,
          status: chapter.status,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "保存章节失败");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "保存章节失败";
      setError(message);

      chapterSaveTimers.current[chapter.id] = setTimeout(() => {
        void persistChapter(chapter);
      }, 2000);
      return;
    }

    markChapterSaving(chapter.id, false);
  };

  const queueChapterSave = (chapter: Chapter, delay = 600) => {
    const existingTimer = chapterSaveTimers.current[chapter.id];
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    chapterSaveTimers.current[chapter.id] = setTimeout(() => {
      void persistChapter(chapter);
    }, delay);
  };

  const fetchSettings = async (projectId = project?.id) => {
    if (!projectId) return;

    try {
      const res = await fetch(`/api/extract?projectId=${encodeURIComponent(projectId)}`);
      const data = await res.json();
      if (data.settings) {
        setSettings((prevSettings) => {
          const localSettings = prevSettings.filter((setting) => setting.id.startsWith("local-"));
          return [...localSettings, ...data.settings];
        });
      }
    } catch (err) {
      console.error("Fetch settings failed:", err);
    }
  };

  const fetchChapters = async (projectId = project?.id) => {
    if (!projectId) return;
    setChaptersLoading(true);

    try {
      const response = await fetch(`/api/chapters?projectId=${encodeURIComponent(projectId)}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "获取章节失败");
      }

      const nextChapters = Array.isArray(data.chapters) ? data.chapters as Chapter[] : [];
      setChapters(nextChapters);

      if (nextChapters.length > 0) {
        const firstChapter = nextChapters[0];
        setOpenTabs([{
          id: `chapter:${firstChapter.id}`,
          kind: "CHAPTER",
          title: firstChapter.title,
          itemId: firstChapter.id,
        }]);
        setActiveTabId(`chapter:${firstChapter.id}`);
      } else {
        setOpenTabs([]);
        setActiveTabId("");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "获取章节失败");
    } finally {
      setChaptersLoading(false);
    }
  };

  const fetchProject = async () => {
    try {
      const response = await fetch("/api/project");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "获取项目档案失败");
      }

      const fallbackProject = data.profile as ProjectProfile;
      const nextProjects = Array.isArray(data.profiles) ? data.profiles as ProjectProfile[] : [fallbackProject];
      const savedProjectId = localStorage.getItem("novel-helper-active-project-id");
      const nextProject = nextProjects.find((item) => item.id === savedProjectId) ?? fallbackProject;
      setProjects(nextProjects);
      setProject(nextProject);
      setProjectTitleDraft(nextProject.title?.trim() || "未命名项目");
      return nextProject;
    } catch (err) {
      setError(err instanceof Error ? err.message : "获取项目档案失败");
      return null;
    } finally {
      setProjectLoading(false);
    }
  };

  const createSession = async (projectId = project?.id) => {
    if (!projectId) return null;

    try {
      const response = await fetch("/api/chat-sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "新会话",
          projectId,
          mode: "STYLE",
          messages: [],
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "创建会话失败");
      }

      const session = data.session as ChatSession;
      setSessions((prev) => [session, ...prev]);
      setActiveSessionId(session.id);
      setChatMode(session.mode);
      setChatMessages(session.messages);
      return session;
    } catch (err) {
      setError(err instanceof Error ? err.message : "创建会话失败");
      return null;
    }
  };

  const fetchSessions = async (projectId = project?.id) => {
    if (!projectId) return;
    setSessionsLoading(true);

    try {
      const response = await fetch(`/api/chat-sessions?projectId=${encodeURIComponent(projectId)}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "获取历史会话失败");
      }

      const fetchedSessions = Array.isArray(data.sessions) ? data.sessions as ChatSession[] : [];
      setSessions(fetchedSessions);

      if (fetchedSessions.length > 0) {
        const firstSession = fetchedSessions[0];
        setActiveSessionId(firstSession.id);
        setChatMode(firstSession.mode);
        setChatMessages(firstSession.messages || []);
      } else {
        await createSession(projectId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "获取历史会话失败");
    } finally {
      setSessionsLoading(false);
    }
  };

  const loadProjectContent = async (nextProject: ProjectProfile) => {
    setProject(nextProject);
    setProjectTitleDraft(nextProject.title?.trim() || "未命名项目");
    localStorage.setItem("novel-helper-active-project-id", nextProject.id);
    setProjectMenuOpen(false);
    setError("");
    setSettings([]);
    setChapters([]);
    setSessions([]);
    setChatMessages([]);
    setActiveSessionId("");
    setOpenTabs([]);
    setActiveTabId("");

    await Promise.all([
      fetchSettings(nextProject.id),
      fetchChapters(nextProject.id),
      fetchSessions(nextProject.id),
    ]);
  };

  const createProject = async () => {
    setProjectLoading(true);
    setError("");

    try {
      const response = await fetch("/api/project", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: `新项目 ${projects.length + 1}` }),
      });
      const data = await response.json();

      if (!response.ok || !data.profile) {
        throw new Error(data.error || "创建项目失败");
      }

      const nextProject = data.profile as ProjectProfile;
      setProjects((current) => [nextProject, ...current]);
      await loadProjectContent(nextProject);
    } catch (err) {
      setError(err instanceof Error ? err.message : "创建项目失败");
    } finally {
      setProjectLoading(false);
    }
  };

  const saveProjectTitle = async () => {
    if (!project?.id) return;

    const title = projectTitleDraft.trim() || "未命名项目";
    setProjectLoading(true);
    setError("");

    try {
      const response = await fetch("/api/project", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: project.id, title }),
      });
      const data = await response.json();

      if (!response.ok || !data.profile) {
        throw new Error(data.error || "更新项目名失败");
      }

      const nextProject = data.profile as ProjectProfile;
      setProject(nextProject);
      setProjectTitleDraft(nextProject.title?.trim() || "未命名项目");
      setProjects((current) =>
        current.map((item) => (item.id === nextProject.id ? nextProject : item)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "更新项目名失败");
    } finally {
      setProjectLoading(false);
    }
  };

  const loadInitialWorkspace = async () => {
    const nextProject = await fetchProject();
    if (nextProject) {
      await Promise.all([
        fetchSettings(nextProject.id),
        fetchChapters(nextProject.id),
        fetchSessions(nextProject.id),
      ]);
    }
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthUser(null);
    resetWorkspaceState();
    window.location.href = "/login";
  };

  const switchSession = (sessionId: string) => {
    const session = sessions.find((s) => s.id === sessionId);
    if (session) {
      setActiveSessionId(session.id);
      setChatMode(session.mode);
      setChatMessages(session.messages || []);
    }
  };

  const updateActiveSession = async (patch: Partial<ChatSession>) => {
    if (!activeSessionId) return;

    try {
      const response = await fetch(`/api/chat-sessions/${activeSessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });

      if (response.ok) {
        setSessions((prev) =>
          prev.map((s) => (s.id === activeSessionId ? { ...s, ...patch } : s))
        );
      }
    } catch (err) {
      console.error("更新会话失败", err);
    }
  };

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      void (async () => {
        try {
          const response = await fetch("/api/auth/me");
          const data = await response.json();
          if (response.ok && data.user) {
            setAuthUser(data.user as AuthUser);
            await loadInitialWorkspace();
          }
        } finally {
          setAuthChecked(true);
        }
      })();
    }, 0);

    return () => clearTimeout(timeoutId);
    // Initial data load only. The fetch helpers intentionally read the current mount state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const timers = chapterSaveTimers.current;
    return () => {
      Object.values(timers).forEach(clearTimeout);
    };
  }, []);

  useEffect(() => {
    if (!continuePopover?.open) {
      return;
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setContinuePopover(null);
      }
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [continuePopover?.open]);

  const openTab = (tab: OpenedTab) => {
    setOpenTabs((prevTabs) => {
      if (prevTabs.some((existingTab) => existingTab.id === tab.id)) {
        return prevTabs;
      }
      return [...prevTabs, tab];
    });
    setActiveTabId(tab.id);
  };

  const closeTab = (tabId: string) => {
    setOpenTabs((prevTabs) => {
      const nextTabs = prevTabs.filter((tab) => tab.id !== tabId);

      if (activeTabId === tabId) {
        setActiveTabId(nextTabs.at(-1)?.id ?? "");
      }

      return nextTabs;
    });
  };

  const openChapterTab = (chapter: Chapter) => {
    openTab({
      id: `chapter:${chapter.id}`,
      kind: "CHAPTER",
      title: chapter.title,
      itemId: chapter.id,
    });
  };

  const openSettingTab = (setting: Setting) => {
    openTab({
      id: `setting:${setting.id}`,
      kind: setting.type,
      title: setting.name,
      itemId: setting.id,
    });
  };

  const updateTabTitle = (tabId: string, title: string) => {
    setOpenTabs((prevTabs) =>
      prevTabs.map((tab) => (tab.id === tabId ? { ...tab, title } : tab)),
    );
  };

  const createChapter = async (chapterInput?: Partial<Chapter>) => {
    if (!project?.id) {
      setError("请先选择项目。");
      return null;
    }

    setCreatingChapter(true);
    setError("");

    try {
      const response = await fetch("/api/chapters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: chapterInput?.title,
          projectId: project.id,
          summary: chapterInput?.summary,
          content: chapterInput?.content,
          status: chapterInput?.status,
        }),
      });
      const data = await response.json();

      if (!response.ok || !data.chapter) {
        throw new Error(data.error || "创建章节失败");
      }

      const chapter = data.chapter as Chapter;
      setChapters((prevChapters) => [...prevChapters, chapter]);
      openChapterTab(chapter);
      return chapter;
    } catch (err) {
      setError(err instanceof Error ? err.message : "创建章节失败");
      return null;
    } finally {
      setCreatingChapter(false);
    }
  };

  const createItem = (folder: FolderType) => {
    if (folder === "CHAPTERS") {
      void createChapter({
        title: "未命名章节",
        summary: "新建章节",
        content: "",
        status: "DRAFT",
      });
      return;
    }

    const id = nextLocalId(`local-${folder.toLowerCase()}`);
    const defaultNameMap: Record<SettingType, string> = {
      STYLE: "未命名风格",
      WORLD: "未命名世界观",
      PERSON: "未命名人物",
      LOCATION: "未命名地点",
    };

    const setting: Setting = {
      id,
      type: folder,
      name: defaultNameMap[folder],
      description: "",
      attributes: {},
      createdAt: new Date().toISOString(),
    };

    setSettings((prevSettings) => [...prevSettings, setting]);
    openSettingTab(setting);
  };

  const createChapterFromAgent = async (
    action: Extract<AgentAction, { type: "CREATE_CHAPTER" }>,
  ) => {
    await createChapter({
      title: action.name,
      summary: action.description || "由 AI 识别创建的章节",
      content: action.content || "",
      status: action.content?.trim() ? "GENERATED" : "DRAFT",
    });
  };

  const createSettingFromAgent = async (action: Extract<AgentAction, { type: "CREATE_SETTING" }>) => {
    if (!project?.id) {
      throw new Error("请先选择项目。");
    }

    const response = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: action.settingType,
        projectId: project.id,
        name: action.name,
        description: action.description || "",
        attributes: {},
      }),
    });
    const data = await response.json();

    if (!response.ok || !data.setting) {
      throw new Error(data.error || "创建设定失败");
    }

    const setting = data.setting as Setting;
    setSettings((prevSettings) => [setting, ...prevSettings]);
    openSettingTab(setting);
  };

  const applyAgentActions = async (actions: AgentAction[]) => {
    for (const action of actions) {
      if (action.type === "CREATE_CHAPTER") {
        await createChapterFromAgent(action);
        continue;
      }

      await createSettingFromAgent(action);
    }
  };

  const updateChapter = (chapterId: string, patch: Partial<Chapter>) => {
    setChapters((prevChapters) =>
      prevChapters.map((chapter) => {
        if (chapter.id !== chapterId) {
          return chapter;
        }

        const nextChapter = { ...chapter, ...patch };
        updateTabTitle(`chapter:${chapterId}`, nextChapter.title);
        queueChapterSave(nextChapter);
        return nextChapter;
      }),
    );
  };

  const replaceChapterContent = (chapterId: string, content: string) => {
    setChapters((prevChapters) =>
      prevChapters.map((chapter) => {
        if (chapter.id !== chapterId) {
          return chapter;
        }

        const nextChapter = { ...chapter, content };
        return nextChapter;
      }),
    );
  };

  const getCaretScreenPosition = (textarea: HTMLTextAreaElement, selectionIndex: number) => {
    const rect = textarea.getBoundingClientRect();
    const computed = window.getComputedStyle(textarea);
    const mirror = document.createElement("div");

    mirror.style.position = "fixed";
    mirror.style.left = `${rect.left}px`;
    mirror.style.top = `${rect.top}px`;
    mirror.style.width = `${rect.width}px`;
    mirror.style.height = `${rect.height}px`;
    mirror.style.padding = computed.padding;
    mirror.style.border = computed.border;
    mirror.style.boxSizing = computed.boxSizing;
    mirror.style.font = computed.font;
    mirror.style.lineHeight = computed.lineHeight;
    mirror.style.letterSpacing = computed.letterSpacing;
    mirror.style.whiteSpace = "pre-wrap";
    mirror.style.overflowWrap = "break-word";
    mirror.style.overflow = "hidden";
    mirror.style.visibility = "hidden";

    const before = textarea.value.slice(0, selectionIndex);
    const marker = document.createElement("span");
    marker.textContent = "\u200b";
    mirror.textContent = before;
    mirror.appendChild(marker);
    document.body.appendChild(mirror);

    const markerRect = marker.getBoundingClientRect();
    document.body.removeChild(mirror);

    return {
      x: Math.min(markerRect.left, window.innerWidth - 340),
      y: Math.min(markerRect.top + 28, window.innerHeight - 180),
    };
  };

  const openContinuePopover = (textarea: HTMLTextAreaElement, chapterId: string) => {
    const insertIndex = textarea.selectionStart;
    const position = getCaretScreenPosition(textarea, insertIndex);
    setContinuePrompt("");
    setContinuePopover({
      open: true,
      x: Math.max(position.x, 280),
      y: Math.max(position.y, 80),
      insertIndex,
      chapterId,
    });
  };

  const handleChapterEditorKeyUp = (
    event: React.KeyboardEvent<HTMLTextAreaElement>,
    chapterId: string,
  ) => {
    if (event.key !== " " || continuing) {
      return;
    }

    openContinuePopover(event.currentTarget, chapterId);
  };

  const runContinuation = async () => {
    if (!continuePopover || !activeChapter || !project?.id || continuing || !continuePrompt.trim()) {
      return;
    }

    const insertIndex = continuePopover.insertIndex;
    const originalContent = activeChapter.content;
    const before = originalContent.slice(0, insertIndex);
    const after = originalContent.slice(insertIndex);
    let generated = "";

    setContinuing(true);
    setError("");
    setContinuePopover(null);
    setContinuePrompt("");

    try {
      const response = await fetch("/api/continue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: project.id,
          chapterId: activeChapter.id,
          instruction: continuePrompt,
          before,
          after,
        }),
      });

      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || "续写失败");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { value, done } = await reader.read();
        if (done) {
          break;
        }

        generated += decoder.decode(value, { stream: true });
        replaceChapterContent(activeChapter.id, `${before}${generated}${after}`);
      }

      const finalContent = `${before}${generated}${after}`;
      replaceChapterContent(activeChapter.id, finalContent);
      queueChapterSave({ ...activeChapter, content: finalContent }, 100);
    } catch (err) {
      setError(err instanceof Error ? err.message : "续写失败");
      replaceChapterContent(activeChapter.id, originalContent);
    } finally {
      setContinuing(false);
    }
  };

  const updateSetting = (settingId: string, patch: Partial<Setting>) => {
    setSettings((prevSettings) =>
      prevSettings.map((setting) => {
        if (setting.id !== settingId) {
          return setting;
        }

        const nextSetting = { ...setting, ...patch };
        updateTabTitle(`setting:${settingId}`, nextSetting.name);
        return nextSetting;
      }),
    );
  };

  const handleExtract = async () => {
    if (!activeChapter) {
      setError("请先打开一个章节，再从章节正文中提取设定。");
      return;
    }

    if (!activeChapter.content.trim()) {
      setError("当前章节没有内容，无法提取。");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: activeChapter.content, projectId: project?.id }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "提取失败");
      }

      await fetchSettings(project?.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "提取失败");
    } finally {
      setLoading(false);
    }
  };

  const getActiveContext = () => {
    if (activeChapter) {
      return `当前章节：${activeChapter.title}
章节摘要：${activeChapter.summary}
章节正文：
${activeChapter.content || "暂无正文"}`;
    }

    if (activeSetting) {
      return `当前设定：${activeSetting.name}
设定类型：${activeSetting.type}
设定文本：
${activeSetting.description || "暂无描述"}`;
    }

    return "暂无当前打开文件。";
  };

  const sendChatMessage = async (presetContent?: string, presetMode = chatMode) => {
    const content = (presetContent ?? chatInput).trim();

    if (!content || chatLoading) {
      return;
    }

    const modeForRequest = presetMode;
    setChatMode(modeForRequest);

    const userMessage: ChatMessage = {
      id: nextLocalId("user"),
      role: "user",
      content,
    };
    const nextMessages = [...chatMessages, userMessage];

    setChatMessages(nextMessages);
    void updateActiveSession({ messages: nextMessages, mode: modeForRequest });
    
    setChatInput("");
    setChatLoading(true);
    setError("");

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages.map((message) => ({
            role: message.role,
            content: message.content,
          })),
          context: getActiveContext(),
          mode: modeForRequest,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "AI 聊天失败");
      }

      const finalMessages = [
        ...nextMessages,
        {
          id: nextLocalId("assistant"),
          role: "assistant",
          content: data.reply,
        } as ChatMessage,
      ];

      setChatMessages(finalMessages);
      void updateActiveSession({ messages: finalMessages });

      if (Array.isArray(data.actions)) {
        await applyAgentActions(data.actions);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "AI 聊天失败";
      setError(message);
      
      const errorMessages = [
        ...nextMessages,
        {
          id: nextLocalId("assistant-error"),
          role: "assistant",
          content: `聊天请求失败：${message}`,
        } as ChatMessage,
      ];
      setChatMessages(errorMessages);
      void updateActiveSession({ messages: errorMessages });
    } finally {
      setChatLoading(false);
    }
  };

  const handleChatKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendChatMessage();
    }
  };

  const toggleSection = (type: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [type]: !prev[type] }));
  };

  const renderFolderHeader = (folder: FolderType, label: string) => (
    <div className="flex items-center gap-1 rounded-md bg-[#222] px-2 py-1.5 transition hover:bg-[#2a2a2a]">
      <button
        onClick={() => toggleSection(folder)}
        className="flex flex-1 items-center justify-between text-left text-sm"
      >
        <span>{openSections[folder] ? "v" : ">"} {label}</span>
      </button>
      <button
        onClick={() => createItem(folder)}
        className="flex h-6 w-6 items-center justify-center rounded text-gray-400 transition hover:bg-[#333] hover:text-gray-100 disabled:cursor-not-allowed disabled:text-gray-600"
        aria-label={`新建${label}`}
        disabled={folder === "CHAPTERS" && creatingChapter}
      >
        +
      </button>
    </div>
  );

  const renderFileButton = (
    id: string,
    title: string,
    subtitle: string,
    onClick: () => void,
  ) => (
    <button
      key={id}
      onClick={onClick}
      className="w-full rounded px-2 py-1.5 text-left text-sm text-gray-300 transition hover:bg-[#242424] hover:text-gray-100"
    >
      <div className="truncate">{title}</div>
      {subtitle ? <div className="mt-0.5 truncate text-xs text-gray-500">{subtitle}</div> : null}
    </button>
  );

  const renderSettingCard = (setting: Setting) => (
    renderFileButton(setting.id, setting.name, setting.description, () => openSettingTab(setting))
  );

  const renderTabContent = () => {
    if (projectLoading) {
      return (
        <div className="flex h-full items-center justify-center text-gray-500">
          正在加载项目状态...
        </div>
      );
    }

    if (!activeTab) {
      return (
        <div className="flex h-full items-center justify-center text-gray-500">
          {chaptersLoading ? "正在加载章节..." : "从左侧选择章节或设定，在这里打开详情页。"}
        </div>
      );
    }

    if (activeTab.kind === "CHAPTER" && activeChapter) {
      const isSaving = savingChapterIds.includes(activeChapter.id);

      return (
        <div className="flex h-full flex-col">
          <div className="border-b border-[#333] px-8 py-5">
            <div className="text-xs uppercase tracking-[0.3em] text-gray-500">章节文件</div>
            <div className="mt-2 flex items-end justify-between gap-4">
              <div className="flex-1">
                <input
                  className="w-full bg-transparent text-2xl font-semibold text-gray-100 outline-none"
                  value={activeChapter.title}
                  onChange={(event) => updateChapter(activeChapter.id, { title: event.target.value })}
                />
                <input
                  className="mt-2 w-full bg-transparent text-sm text-gray-500 outline-none"
                  placeholder="章节摘要"
                  value={activeChapter.summary}
                  onChange={(event) => updateChapter(activeChapter.id, { summary: event.target.value })}
                />
              </div>
              <div className="text-right text-xs text-gray-500">
                <div>{activeChapter.content.length} 字</div>
                <div className="mt-1">状态：{chapterStatusText[activeChapter.status]}</div>
                <div className="mt-1">{isSaving ? "保存中..." : "已持久化"}</div>
              </div>
            </div>
          </div>

          <textarea
            ref={chapterEditorRef}
            className="w-full flex-1 resize-none bg-transparent p-10 font-serif text-lg leading-relaxed text-[#eee] outline-none placeholder-gray-600"
            placeholder={"开始写这一章的正文...\n写完角色、场景或世界观规则后，可点击右上角的“从当前章节提取设定”。"}
            value={activeChapter.content}
            onChange={(event) => updateChapter(activeChapter.id, { content: event.target.value })}
            onKeyUp={(event) => handleChapterEditorKeyUp(event, activeChapter.id)}
          />
        </div>
      );
    }

    if (activeSetting) {
      const typeLabelMap: Record<SettingType, string> = {
        STYLE: "风格设定",
        PERSON: "人物设定",
        WORLD: "世界观设定",
        LOCATION: "地点设定",
      };

      return (
        <div className="flex h-full flex-col">
          <div className="border-b border-[#333] px-8 py-5">
            <div className="text-xs uppercase tracking-[0.3em] text-gray-500">
              {typeLabelMap[activeSetting.type]}
            </div>
            <input
              className="mt-3 w-full bg-transparent text-3xl font-semibold text-gray-100 outline-none"
              value={activeSetting.name}
              onChange={(event) => updateSetting(activeSetting.id, { name: event.target.value })}
            />
          </div>
          <textarea
            className="w-full flex-1 resize-none bg-transparent p-10 font-serif text-lg leading-relaxed text-[#eee] outline-none placeholder-gray-600"
            placeholder="填写这个文件的详细内容（支持 Markdown 格式）..."
            value={activeSetting.description}
            onChange={(event) => updateSetting(activeSetting.id, { description: event.target.value })}
          />
        </div>
      );
    }

    return null;
  };

  if (!authChecked) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#101010] text-sm text-gray-400">
        正在进入 Novel Helper...
      </div>
    );
  }

  if (!authUser) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#101010] px-6 text-center text-gray-300">
        <div>
          <div className="text-lg font-semibold text-white">请先登录</div>
          <div className="mt-2 text-sm text-gray-500">登录后才能进入你的小说工作台。</div>
          <a
            href="/login"
            className="mt-5 inline-flex rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-500"
          >
            去登录
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#111] font-sans text-[#eee]">
      <div className="flex w-[260px] flex-col border-r border-[#333] bg-[#1a1a1a]">
        <div className="relative border-b border-[#333] p-4">
          <div className="flex items-start gap-2">
            <button
              onClick={() => setProjectMenuOpen((open) => !open)}
              className="min-w-0 flex-1 rounded-md px-2 py-1 text-left transition hover:bg-[#242424]"
            >
              <div className="flex items-center gap-2">
                <h2 className="truncate text-lg font-bold text-gray-200">{projectTitle}</h2>
                <span className="text-xs text-gray-500">v</span>
              </div>
              <div className="mt-1 truncate text-xs text-gray-500">{projectSubtitle}</div>
            </button>
            <button
              onClick={() => void createProject()}
              disabled={projectLoading}
              className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#333] bg-[#202020] text-lg leading-none text-gray-300 transition hover:border-blue-500/60 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              title="新建项目"
            >
              +
            </button>
          </div>

          {projectMenuOpen ? (
            <div className="absolute left-3 right-3 top-[76px] z-20 overflow-hidden rounded-lg border border-[#333] bg-[#181818] shadow-xl">
              <div className="border-b border-[#333] p-3">
                <div className="mb-1 text-xs text-gray-500">当前项目名称</div>
                <div className="flex gap-2">
                  <input
                    value={projectTitleDraft}
                    onChange={(event) => setProjectTitleDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        void saveProjectTitle();
                      }
                    }}
                    className="min-w-0 flex-1 rounded-md border border-[#333] bg-[#111] px-2 py-1.5 text-sm text-gray-200 outline-none transition focus:border-blue-500/60"
                    placeholder="项目名称"
                  />
                  <button
                    onClick={() => void saveProjectTitle()}
                    disabled={projectLoading || !project?.id}
                    className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-blue-600/40"
                  >
                    保存
                  </button>
                </div>
              </div>
              {projects.map((item) => (
                <button
                  key={item.id}
                  onClick={() => void loadProjectContent(item)}
                  className={`w-full px-3 py-2 text-left text-sm transition hover:bg-[#242424] ${
                    item.id === project?.id ? "text-blue-300" : "text-gray-300"
                  }`}
                >
                  <div className="truncate font-medium">{item.title?.trim() || "未命名项目"}</div>
                  <div className="mt-0.5 truncate text-xs text-gray-500">
                    {[item.genre, item.tone].filter(Boolean).join(" / ") || "独立项目空间"}
                  </div>
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <div className="flex-1 overflow-y-auto p-3 text-sm">
          <div className="mb-2">
            {renderFolderHeader("CHAPTERS", "章节")}
            {openSections.CHAPTERS && (
              <div className="mt-1 border-l border-[#333] pl-3">
                {chaptersLoading ? (
                  <div className="px-2 py-1.5 text-gray-500 italic">正在加载章节...</div>
                ) : chapters.length === 0 ? (
                  <div className="px-2 py-1.5 text-gray-500 italic">暂无章节</div>
                ) : (
                  chapters.map((chapter) =>
                    renderFileButton(chapter.id, chapter.title, chapter.summary, () => openChapterTab(chapter)),
                  )
                )}
              </div>
            )}
          </div>

          <div className="mb-2">
            <div className="rounded-md bg-[#181818] px-2 py-1.5 text-gray-400">设定</div>
            <div className="mt-1 space-y-1 border-l border-[#333] pl-3">
              <div>
                {renderFolderHeader("STYLE", "风格")}
                {openSections.STYLE && (
                  <div className="mt-1 border-l border-[#333] pl-3">
                    {styleSettings.length === 0 ? <div className="px-2 py-1.5 italic text-gray-500">暂无风格设定</div> : null}
                    {styleSettings.map(renderSettingCard)}
                  </div>
                )}
              </div>

              <div>
                {renderFolderHeader("WORLD", "世界观")}
                {openSections.WORLD && (
                  <div className="mt-1 border-l border-[#333] pl-3">
                    {worldSettings.length === 0 ? <div className="px-2 py-1.5 italic text-gray-500">暂无世界观</div> : null}
                    {worldSettings.map(renderSettingCard)}
                  </div>
                )}
              </div>

              <div>
                {renderFolderHeader("PERSON", "人物")}
                {openSections.PERSON && (
                  <div className="mt-1 border-l border-[#333] pl-3">
                    {personSettings.length === 0 ? <div className="px-2 py-1.5 italic text-gray-500">暂无人物设定</div> : null}
                    {personSettings.map(renderSettingCard)}
                  </div>
                )}
              </div>

              <div>
                {renderFolderHeader("LOCATION", "地点")}
                {openSections.LOCATION && (
                  <div className="mt-1 border-l border-[#333] pl-3">
                    {locationSettings.length === 0 ? <div className="px-2 py-1.5 italic text-gray-500">暂无地点设定</div> : null}
                    {locationSettings.map(renderSettingCard)}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="border-t border-[#333] p-3">
          <div className="truncate text-xs text-gray-500">当前账号</div>
          <div className="mt-1 truncate text-sm text-gray-300">
            {authUser.displayName?.trim() || authUser.email}
          </div>
          <button
            onClick={() => void logout()}
            className="mt-3 w-full rounded-md border border-[#333] bg-[#202020] px-3 py-1.5 text-xs text-gray-300 transition hover:border-red-500/60 hover:text-red-200"
          >
            退出登录
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col bg-[#121212]">
        <div className="flex h-12 items-center justify-between border-b border-[#333] bg-[#151515]">
          <div className="flex h-full min-w-0 flex-1 overflow-x-auto">
            {openTabs.length === 0 ? (
              <div className="flex items-center px-5 text-sm text-gray-500">尚未打开详情页</div>
            ) : (
              openTabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTabId(tab.id)}
                  className={`group flex h-full max-w-[220px] items-center gap-2 border-r border-[#333] px-4 text-sm transition ${
                    activeTabId === tab.id
                      ? "bg-[#202020] text-gray-100"
                      : "text-gray-500 hover:bg-[#1b1b1b] hover:text-gray-300"
                  }`}
                >
                  <span className="truncate">{tab.title}</span>
                  <span
                    onClick={(event) => {
                      event.stopPropagation();
                      closeTab(tab.id);
                    }}
                    className="rounded px-1 text-gray-600 opacity-0 transition hover:bg-[#333] hover:text-gray-200 group-hover:opacity-100"
                  >
                    x
                  </span>
                </button>
              ))
            )}
          </div>

          <div className="flex shrink-0 items-center gap-3 px-4">
            <button
              onClick={handleExtract}
              disabled={loading || activeTab?.kind !== "CHAPTER"}
              className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${
                loading || activeTab?.kind !== "CHAPTER"
                  ? "cursor-not-allowed bg-blue-600/30 text-gray-500"
                  : "bg-blue-600 text-white hover:bg-blue-500"
              }`}
            >
              {loading ? "AI 提取中..." : "从当前章节提取设定"}
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1">
          {renderTabContent()}
        </div>
      </div>

      <div className="flex w-[320px] flex-col border-l border-[#333] bg-[#1a1a1a]">
        <div className="border-b border-[#333] p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-gray-200">AI 聊天</h2>
            <button
              onClick={() => void createSession()}
              className="text-xs text-blue-400 hover:text-blue-300"
            >
              + 新会话
            </button>
          </div>
          
          {sessionsLoading ? (
            <div className="mt-3 rounded border border-[#333] bg-[#111] px-2 py-1.5 text-xs text-gray-500">
              正在加载会话...
            </div>
          ) : sessions.length > 0 ? (
            <div className="mt-3">
              <select
                value={activeSessionId}
                onChange={(e) => switchSession(e.target.value)}
                className="w-full rounded border border-[#333] bg-[#111] px-2 py-1.5 text-xs text-gray-300 outline-none focus:border-blue-500/60"
              >
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {new Date(s.createdAt).toLocaleString()} {s.title}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="mt-3 rounded-md border border-[#333] bg-[#151515] p-2 text-xs text-gray-500">
            当前上下文：{activeTab ? activeTab.title : "暂无打开内容"}
          </div>
        </div>

        {error && (
          <div className="mx-4 mt-4 rounded-lg border border-red-500/50 bg-red-500/10 p-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {activeChatMessages.length === 0 && !activeChatLoading ? (
            <div className="flex h-full items-center justify-center">
              <div className="w-full max-w-[284px] space-y-3">
                {starterPrompts.map((starter) => (
                  <button
                    key={starter.mode}
                    onClick={() => void sendChatMessage(starter.prompt, starter.mode)}
                    disabled={projectLoading || sessionsLoading || activeChatLoading}
                    className="group relative w-full overflow-hidden rounded-lg border border-[#343434] bg-[#181818] p-3 text-left transition hover:border-[#4a4a4a] hover:bg-[#202020] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <div className={`absolute inset-y-0 left-0 w-1 bg-gradient-to-b ${starter.accent}`} />
                    <div className="pl-2">
                      <div className="text-sm font-semibold leading-5 text-gray-100 transition group-hover:text-white">
                        {starter.title}
                      </div>
                      <div className="mt-1 text-xs leading-5 text-gray-500 transition group-hover:text-gray-400">
                        {starter.description}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {activeChatMessages.map((message, index) => (
            <div
              key={`${message.id}-${index}`}
              className={`flex flex-col ${message.role === "user" ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[86%] rounded-2xl px-3 py-2 text-sm leading-6 ${
                  message.role === "user"
                    ? "bg-blue-600 text-white"
                    : "border border-[#333] bg-[#222] text-gray-300"
                }`}
              >
                {message.role === "assistant" ? (
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      h1: ({ children }) => <h1 className="mb-2 text-lg font-semibold text-gray-100">{children}</h1>,
                      h2: ({ children }) => <h2 className="mb-2 text-base font-semibold text-gray-100">{children}</h2>,
                      h3: ({ children }) => <h3 className="mb-1 text-sm font-semibold text-gray-100">{children}</h3>,
                      p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                      ul: ({ children }) => <ul className="mb-2 list-disc space-y-1 pl-5">{children}</ul>,
                      ol: ({ children }) => <ol className="mb-2 list-decimal space-y-1 pl-5">{children}</ol>,
                      li: ({ children }) => <li className="pl-1">{children}</li>,
                      blockquote: ({ children }) => (
                        <blockquote className="mb-2 border-l-2 border-blue-500/60 pl-3 text-gray-400">
                          {children}
                        </blockquote>
                      ),
                      code: ({ children }) => (
                        <code className="rounded bg-[#111] px-1 py-0.5 text-xs text-blue-200">{children}</code>
                      ),
                      pre: ({ children }) => (
                        <pre className="mb-2 overflow-x-auto rounded-lg border border-[#333] bg-[#111] p-3 text-xs text-gray-200">
                          {children}
                        </pre>
                      ),
                      a: ({ children, href }) => (
                        <a className="text-blue-300 underline underline-offset-2" href={href} target="_blank">
                          {children}
                        </a>
                      ),
                    }}
                  >
                    {message.content}
                  </ReactMarkdown>
                ) : (
                  message.content
                )}
              </div>
            </div>
          ))}
          
          {activeChatLoading && (
            <div className="flex justify-start">
              <div className="rounded-2xl border border-[#333] bg-[#222] px-3 py-2 text-sm text-gray-400">
                正在思考...
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-[#333] p-3">
          <textarea
            className="h-24 w-full resize-none rounded-lg border border-[#333] bg-[#111] p-3 text-sm text-gray-200 outline-none placeholder:text-gray-600 focus:border-blue-500/60"
            placeholder="和 AI 讨论剧情、人物、设定..."
            value={chatInput}
            onChange={(event) => setChatInput(event.target.value)}
            onKeyDown={handleChatKeyDown}
            disabled={activeChatLoading || projectLoading}
          />
          <div className="mt-2 flex items-center justify-between">
            <span className="text-xs text-gray-600">Enter 发送，Shift + Enter 换行</span>
            <button
              onClick={() => void sendChatMessage()}
              disabled={activeChatLoading || projectLoading || !chatInput.trim()}
              className={`rounded-md px-4 py-1.5 text-sm font-medium text-white transition ${
                activeChatLoading || projectLoading || !chatInput.trim()
                  ? "cursor-not-allowed bg-blue-600/40"
                  : "bg-blue-600 hover:bg-blue-500"
              }`}
            >
              {activeChatLoading ? "发送中" : "发送"}
            </button>
          </div>
        </div>
      </div>

      {continuePopover?.open ? (
        <div
          className="fixed z-50 w-[320px] rounded-lg border border-[#3a3a3a] bg-[#181818] p-3 shadow-2xl"
          style={{ left: continuePopover.x, top: continuePopover.y }}
        >
          <div className="mb-2 text-xs font-medium text-gray-400">让 AI 在这里续写</div>
          <textarea
            autoFocus
            value={continuePrompt}
            onChange={(event) => setContinuePrompt(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void runContinuation();
              }

              if (event.key === "Escape") {
                event.preventDefault();
                setContinuePopover(null);
              }
            }}
            className="h-24 w-full resize-none rounded-md border border-[#333] bg-[#101010] p-2 text-sm text-gray-200 outline-none placeholder:text-gray-600 focus:border-blue-500/60"
            placeholder="描述你希望 AI 写什么，例如：补一段主角听见门外脚步声后的心理描写"
          />
          <div className="mt-2 flex items-center justify-between">
            <span className="text-xs text-gray-600">Enter 生成，Esc 关闭</span>
            <button
              onClick={() => void runContinuation()}
              disabled={continuing || !continuePrompt.trim()}
              className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-blue-600/40"
            >
              {continuing ? "生成中" : "生成"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
