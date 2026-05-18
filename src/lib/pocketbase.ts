type RecordData = Record<string, unknown>;

const pocketBaseUrl = process.env.POCKETBASE_URL ?? "http://127.0.0.1:8090";

interface PocketBaseListResponse<T> {
  items: T[];
}

async function pbRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${pocketBaseUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const message = typeof data?.message === "string" ? data.message : "PocketBase request failed";
    throw new Error(message);
  }

  return data as T;
}

function encodeFilterValue(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

export interface PbChapter {
  id: string;
  projectId?: string;
  title: string;
  summary: string;
  content: string;
  status: "DRAFT" | "GENERATED";
  createdAt: string;
  updatedAt: string;
  created: string;
  updated: string;
}

export interface PbStorySetting {
  id: string;
  projectId?: string;
  type: "STYLE" | "PERSON" | "WORLD" | "LOCATION";
  name: string;
  description: string;
  attributes: RecordData;
  createdAt: string;
  updatedAt: string;
  created: string;
  updated: string;
}

export interface PbProjectProfile {
  id: string;
  userId?: string;
  title?: string;
  genre?: string;
  tone?: string;
  audience?: string;
  currentStage: "STYLE" | "CHARACTER" | "WORLD" | "CONTENT" | "COMPLETE";
  initialized: boolean;
  createdAt: string;
  updatedAt: string;
  created: string;
  updated: string;
}

export interface PbProjectDraftSection {
  id: string;
  projectId?: string;
  stage: "STYLE" | "CHARACTER" | "WORLD" | "CONTENT" | "COMPLETE";
  status: "DRAFT" | "CONFIRMED";
  rawConversationSummary: string;
  structuredDraft: RecordData;
  confirmedAt?: string;
  createdAt: string;
  updatedAt: string;
  created: string;
  updated: string;
}

export interface PbChatSession {
  id: string;
  projectId?: string;
  title: string;
  mode: "STYLE" | "CHARACTER" | "WORLD" | "CONTENT";
  messages: Array<{
    id: string;
    role: "user" | "assistant";
    content: string;
  }>;
  createdAt: string;
  updatedAt: string;
  created: string;
  updated: string;
}

export interface PbAppUser {
  id: string;
  email: string;
  passwordHash: string;
  displayName?: string;
  createdAt: string;
  updatedAt: string;
  created: string;
  updated: string;
}

function withTimestamps<T extends { created?: string; updated?: string }>(record: T) {
  return {
    ...record,
    createdAt: record.created ?? "",
    updatedAt: record.updated ?? "",
  };
}

export const pb = {
  async findUserByEmail(email: string) {
    const result = await pbRequest<PocketBaseListResponse<PbAppUser>>(
      `/api/collections/app_users/records?perPage=1&filter=email="${encodeFilterValue(email.toLowerCase())}"`,
    );

    return result.items[0] ? withTimestamps(result.items[0]) : null;
  },

  async getUser(id: string) {
    return pbRequest<PbAppUser>(`/api/collections/app_users/records/${id}`).then(withTimestamps);
  },

  createUser(data: Pick<PbAppUser, "email" | "passwordHash"> & { displayName?: string }) {
    return pbRequest<PbAppUser>("/api/collections/app_users/records", {
      method: "POST",
      body: JSON.stringify({
        email: data.email.toLowerCase(),
        passwordHash: data.passwordHash,
        displayName: data.displayName ?? "",
      }),
    }).then(withTimestamps);
  },

  listChapters(projectId?: string) {
    const filter = projectId ? `&filter=projectId="${encodeFilterValue(projectId)}"` : "";
    return pbRequest<PocketBaseListResponse<PbChapter>>(
      `/api/collections/chapters/records?sort=created&perPage=200${filter}`,
    ).then((result) => result.items.map(withTimestamps));
  },

  createChapter(data: Pick<PbChapter, "title" | "summary" | "content" | "status"> & { projectId?: string }) {
    return pbRequest<PbChapter>("/api/collections/chapters/records", {
      method: "POST",
      body: JSON.stringify(data),
    }).then(withTimestamps);
  },

  getChapter(id: string) {
    return pbRequest<PbChapter>(`/api/collections/chapters/records/${id}`).then(withTimestamps);
  },

  updateChapter(id: string, data: Partial<Pick<PbChapter, "title" | "summary" | "content" | "status">>) {
    return pbRequest<PbChapter>(`/api/collections/chapters/records/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }).then(withTimestamps);
  },

  listSettings(projectId?: string) {
    const filter = projectId ? `&filter=projectId="${encodeFilterValue(projectId)}"` : "";
    return pbRequest<PocketBaseListResponse<PbStorySetting>>(
      `/api/collections/story_settings/records?sort=-created&perPage=200${filter}`,
    ).then((result) => result.items.map(withTimestamps));
  },

  createSetting(data: Pick<PbStorySetting, "type" | "name" | "description" | "attributes"> & { projectId?: string }) {
    return pbRequest<PbStorySetting>("/api/collections/story_settings/records", {
      method: "POST",
      body: JSON.stringify(data),
    }).then(withTimestamps);
  },

  listProjectProfiles(userId?: string) {
    const filter = userId ? `&filter=userId="${encodeFilterValue(userId)}"` : "";
    return pbRequest<PocketBaseListResponse<PbProjectProfile>>(
      `/api/collections/project_profiles/records?sort=-updated&perPage=200${filter}`,
    ).then((result) => result.items.map(withTimestamps));
  },

  getProjectProfileById(id: string) {
    return pbRequest<PbProjectProfile>(`/api/collections/project_profiles/records/${id}`).then(withTimestamps);
  },

  async getProjectProfile() {
    const result = await pbRequest<PocketBaseListResponse<PbProjectProfile>>(
      "/api/collections/project_profiles/records?sort=created&perPage=1",
    );

    return result.items[0] ? withTimestamps(result.items[0]) : null;
  },

  createProjectProfile(data?: Partial<Pick<PbProjectProfile, "title" | "genre" | "tone" | "audience" | "userId">>) {
    return pbRequest<PbProjectProfile>("/api/collections/project_profiles/records", {
      method: "POST",
      body: JSON.stringify({
        title: data?.title,
        genre: data?.genre,
        tone: data?.tone,
        audience: data?.audience,
        userId: data?.userId,
        currentStage: "STYLE",
        initialized: false,
      }),
    }).then(withTimestamps);
  },

  updateProjectProfile(id: string, data: Partial<PbProjectProfile>) {
    return pbRequest<PbProjectProfile>(`/api/collections/project_profiles/records/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }).then(withTimestamps);
  },

  listDraftSections(status?: "DRAFT" | "CONFIRMED", projectId?: string) {
    const filter = status ? `&filter=status="${encodeFilterValue(status)}"` : "";
    const projectFilter = projectId ? `${filter ? "%20%26%26%20" : "&filter="}projectId="${encodeFilterValue(projectId)}"` : "";
    return pbRequest<PocketBaseListResponse<PbProjectDraftSection>>(
      `/api/collections/project_draft_sections/records?sort=created&perPage=20${filter}${projectFilter}`,
    ).then((result) => result.items.map(withTimestamps));
  },

  async getDraftSection(stage: PbProjectDraftSection["stage"], projectId?: string) {
    const projectFilter = projectId ? `%20%26%26%20projectId="${encodeFilterValue(projectId)}"` : "";
    const result = await pbRequest<PocketBaseListResponse<PbProjectDraftSection>>(
      `/api/collections/project_draft_sections/records?perPage=1&filter=stage="${encodeFilterValue(stage)}"${projectFilter}`,
    );

    return result.items[0] ? withTimestamps(result.items[0]) : null;
  },

  listChatSessions(projectId?: string) {
    const filter = projectId ? `&filter=projectId="${encodeFilterValue(projectId)}"` : "";
    return pbRequest<PocketBaseListResponse<PbChatSession>>(
      `/api/collections/chat_sessions/records?sort=-created&perPage=200${filter}`,
    ).then((result) => result.items.map(withTimestamps));
  },

  createChatSession(data: Pick<PbChatSession, "title" | "mode" | "messages"> & { projectId?: string }) {
    return pbRequest<PbChatSession>("/api/collections/chat_sessions/records", {
      method: "POST",
      body: JSON.stringify(data),
    }).then(withTimestamps);
  },

  getChatSession(id: string) {
    return pbRequest<PbChatSession>(`/api/collections/chat_sessions/records/${id}`).then(withTimestamps);
  },

  updateChatSession(id: string, data: Partial<Pick<PbChatSession, "title" | "mode" | "messages">>) {
    return pbRequest<PbChatSession>(`/api/collections/chat_sessions/records/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }).then(withTimestamps);
  },

  async upsertDraftSection(
    stage: PbProjectDraftSection["stage"],
    data: Pick<PbProjectDraftSection, "status" | "rawConversationSummary" | "structuredDraft"> & {
      confirmedAt?: string;
      projectId?: string;
    },
  ) {
    const existing = await this.getDraftSection(stage, data.projectId);
    const body = JSON.stringify({ stage, ...data });

    if (!existing) {
      return pbRequest<PbProjectDraftSection>("/api/collections/project_draft_sections/records", {
        method: "POST",
        body,
      }).then(withTimestamps);
    }

    return pbRequest<PbProjectDraftSection>(
      `/api/collections/project_draft_sections/records/${existing.id}`,
      {
        method: "PATCH",
        body,
      },
    ).then(withTimestamps);
  },
};
