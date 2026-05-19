import { config } from "dotenv";

config();

const baseUrl = process.env.POCKETBASE_URL ?? "http://127.0.0.1:8090";
const email = process.env.POCKETBASE_ADMIN_EMAIL ?? "admin@novelhelper.local";
const password = process.env.POCKETBASE_ADMIN_PASSWORD ?? "novelhelper-local-password";

async function request(path, init = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    throw new Error(data?.message ?? `Request failed: ${path}`);
  }

  return data;
}

async function auth() {
  const errors = [];
  const authEndpoints = [
    "/api/collections/_superusers/auth-with-password",
    "/api/admins/auth-with-password",
  ];

  for (const endpoint of authEndpoints) {
    try {
      const data = await request(endpoint, {
        method: "POST",
        body: JSON.stringify({
          identity: email,
          password,
        }),
      });
      return data.token;
    } catch (error) {
      errors.push(`${endpoint}: ${error instanceof Error ? error.message : String(error)}`);
      // Try the next PocketBase auth endpoint variant.
    }
  }

  throw new Error(`Unable to authenticate PocketBase admin at ${baseUrl} with ${email}. ${errors.join(" | ")}`);
}

function textField(name, required = false) {
  return { name, type: "text", required };
}

function selectField(name, values, required = false) {
  return {
    name,
    type: "select",
    required,
    values,
    maxSelect: 1,
  };
}

function jsonField(name) {
  return { name, type: "json" };
}

function boolField(name) {
  return { name, type: "bool" };
}

function dateField(name) {
  return { name, type: "date" };
}

function autodateField(name, onCreate, onUpdate) {
  return { name, type: "autodate", onCreate, onUpdate };
}

const collections = [
  {
    name: "app_users",
    listRule: null,
    viewRule: null,
    createRule: null,
    updateRule: null,
    deleteRule: null,
    fields: [
      textField("email", true),
      textField("passwordHash", true),
      textField("displayName"),
      autodateField("created", true, false),
      autodateField("updated", true, true),
    ],
    indexes: ["CREATE UNIQUE INDEX idx_app_users_email ON app_users (email)"],
  },
  {
    name: "chapters",
    fields: [
      textField("projectId"),
      textField("title", true),
      textField("summary"),
      textField("content"),
      selectField("status", ["DRAFT", "GENERATED"], true),
      autodateField("created", true, false),
      autodateField("updated", true, true),
    ],
  },
  {
    name: "story_settings",
    fields: [
      textField("projectId"),
      selectField("type", ["STYLE", "PERSON", "WORLD", "LOCATION"], true),
      textField("name", true),
      textField("description"),
      jsonField("attributes"),
      autodateField("created", true, false),
      autodateField("updated", true, true),
    ],
  },
  {
    name: "project_profiles",
    fields: [
      textField("userId"),
      textField("title"),
      textField("genre"),
      textField("tone"),
      textField("audience"),
      selectField("currentStage", ["STYLE", "CHARACTER", "WORLD", "CONTENT", "COMPLETE"], true),
      boolField("initialized"),
      autodateField("created", true, false),
      autodateField("updated", true, true),
    ],
  },
  {
    name: "project_draft_sections",
    fields: [
      textField("projectId"),
      selectField("stage", ["STYLE", "CHARACTER", "WORLD", "CONTENT", "COMPLETE"], true),
      selectField("status", ["DRAFT", "CONFIRMED"], true),
      textField("rawConversationSummary"),
      jsonField("structuredDraft"),
      dateField("confirmedAt"),
      autodateField("created", true, false),
      autodateField("updated", true, true),
    ],
    indexes: ["CREATE UNIQUE INDEX idx_project_draft_sections_project_stage ON project_draft_sections (projectId, stage)"],
  },
  {
    name: "chat_sessions",
    fields: [
      textField("projectId"),
      textField("title", true),
      selectField("mode", ["STYLE", "CHARACTER", "WORLD", "CONTENT"], true),
      jsonField("messages"),
      autodateField("created", true, false),
      autodateField("updated", true, true),
    ],
  },
];

async function findCollection(token, name) {
  const result = await request(`/api/collections?filter=name="${name}"`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  return result.items?.[0] ?? null;
}

async function upsertCollection(token, collection) {
  const existing = await findCollection(token, collection.name);
  const body = {
    name: collection.name,
    type: "base",
    listRule: collection.listRule === undefined ? "" : collection.listRule,
    viewRule: collection.viewRule === undefined ? "" : collection.viewRule,
    createRule: collection.createRule === undefined ? "" : collection.createRule,
    updateRule: collection.updateRule === undefined ? "" : collection.updateRule,
    deleteRule: collection.deleteRule === undefined ? "" : collection.deleteRule,
    fields: collection.fields,
    indexes: collection.indexes ?? [],
  };

  if (existing) {
    await request(`/api/collections/${existing.id}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    console.log(`Updated ${collection.name}`);
    return;
  }

  await request("/api/collections", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  console.log(`Created ${collection.name}`);
}

const token = await auth();
for (const collection of collections) {
  await upsertCollection(token, collection);
}
console.log("PocketBase collections are ready.");
