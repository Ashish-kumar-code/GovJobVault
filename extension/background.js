/**
 * GovJobVault – Background Service Worker
 * Acts as API proxy between popup/content scripts and the backend.
 * Handles: LOGIN, LOGOUT, FETCH_PROFILES, GET_STATE, SET_ACTIVE_PROFILE
 */

const DEFAULT_API_BASE = "http://localhost:8080/api";

async function getApiBase() {
  const { apiBase } = await chrome.storage.local.get("apiBase");
  return (apiBase || DEFAULT_API_BASE).replace(/\/+$/, "");
}

// ── Listen for messages from popup and content scripts ──
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  handleMessage(msg).then(sendResponse).catch((err) =>
    sendResponse({ success: false, error: err.message || "Unknown error" })
  );
  return true; // keep channel open for async response
});

async function handleMessage(msg) {
  switch (msg.type) {
    case "LOGIN":
      return await handleLogin(msg.email, msg.password, msg.apiBase);
    case "LOGOUT":
      return await handleLogout();
    case "FETCH_PROFILES":
      return await fetchProfiles();
    case "SET_ACTIVE_PROFILE":
      await chrome.storage.local.set({ activeProfile: msg.profile });
      return { success: true };
    case "SET_API_BASE": {
      const cleaned = (msg.apiBase || DEFAULT_API_BASE).trim().replace(/\/+$/, "");
      if (!/^https?:\/\//i.test(cleaned)) {
        throw new Error("Server URL must start with http:// or https://");
      }
      await chrome.storage.local.set({ apiBase: cleaned });
      return { success: true, apiBase: cleaned };
    }
    case "GET_STATE":
      return await getState();
    default:
      return { success: false, error: "Unknown message type" };
  }
}

// ── Login: call backend, store JWT + user ──
async function handleLogin(email, password, customApiBase) {
  if (customApiBase) {
    const cleaned = customApiBase.trim().replace(/\/+$/, "");
    if (!/^https?:\/\//i.test(cleaned)) {
      throw new Error("Server URL must start with http:// or https://");
    }
    await chrome.storage.local.set({ apiBase: cleaned });
  }
  const apiBase = await getApiBase();
  const res = await fetch(`${apiBase}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();

  if (!res.ok || !data.success) {
    throw new Error(data.message || "Login failed");
  }

  const { token, userId, fullName, email: userEmail, role } = data.data;
  await chrome.storage.local.set({
    token,
    user: { userId, fullName, email: userEmail, role },
  });

  // Auto-fetch profiles after login
  return await fetchProfiles();
}

// ── Logout: clear auth/profile data while keeping configured apiBase ──
async function handleLogout() {
  await chrome.storage.local.remove(["token", "user", "profiles", "activeProfile"]);
  return { success: true };
}

// ── Fetch profiles using stored JWT ──
async function fetchProfiles() {
  const { token } = await chrome.storage.local.get("token");
  if (!token) throw new Error("Not authenticated");

  const apiBase = await getApiBase();
  const res = await fetch(`${apiBase}/profiles`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  // Handle expired JWT
  if (res.status === 401) {
    await chrome.storage.local.remove(["token", "user", "profiles", "activeProfile"]);
    throw new Error("SESSION_EXPIRED");
  }

  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.message || "Failed to fetch profiles");

  const profiles = data.data || [];
  await chrome.storage.local.set({ profiles });

  // If no active profile set, use default or first
  const { activeProfile } = await chrome.storage.local.get("activeProfile");
  if (!activeProfile && profiles.length > 0) {
    const defaultProfile = profiles.find((p) => p.isDefault) || profiles[0];
    await chrome.storage.local.set({ activeProfile: defaultProfile });
  }

  return { success: true, profiles };
}

// ── Get current state (for popup and content script) ──
async function getState() {
  const data = await chrome.storage.local.get(["token", "user", "profiles", "activeProfile", "apiBase"]);
  return {
    success: true,
    isLoggedIn: !!data.token,
    user: data.user || null,
    profiles: data.profiles || [],
    activeProfile: data.activeProfile || null,
    apiBase: data.apiBase || DEFAULT_API_BASE,
  };
}
