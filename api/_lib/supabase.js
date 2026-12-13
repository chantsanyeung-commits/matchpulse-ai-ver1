/* ==========================================================================
   api/_lib/supabase.js — Zero-Dependency Supabase PostgREST Fetch Client
   ========================================================================== */

export function isSupabaseConfigured() {
  return Boolean(
    (process.env.SUPABASE_URL || "").trim() &&
    (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim()
  );
}

function getBaseConfig() {
  const url = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!url || !key) {
    throw new Error("SUPABASE_NOT_CONFIGURED");
  }
  return { url, key };
}

export async function sbRequest(path, { method = "GET", body = null, headers = {} } = {}) {
  const { url, key } = getBaseConfig();
  const res = await fetch(`${url}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...headers
    },
    body: body != null ? JSON.stringify(body) : undefined
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!res.ok) {
    const msg = (data && (data.message || data.error || data.details)) || `Supabase HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

export async function sbSelect(table, queryString = "") {
  const qs = queryString ? `?${queryString}` : "";
  return sbRequest(`${table}${qs}`, { method: "GET" });
}

export async function sbUpsert(table, rows, onConflict) {
  const arr = Array.isArray(rows) ? rows : [rows];
  if (!arr.length) return [];
  const qs = onConflict ? `?on_conflict=${encodeURIComponent(onConflict)}` : "";
  return sbRequest(`${table}${qs}`, {
    method: "POST",
    headers: {
      Prefer: "resolution=merge-duplicates,return=representation"
    },
    body: arr
  });
}

export async function sbPatch(table, filterQuery, patchObj) {
  return sbRequest(`${table}?${filterQuery}`, {
    method: "PATCH",
    headers: {
      Prefer: "return=representation"
    },
    body: patchObj
  });
}
