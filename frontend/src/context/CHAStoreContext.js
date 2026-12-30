"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { apiRequest, buildQueryString } from "@/lib/apiClient";
import { getDelayInfo } from "@/lib/delay";
import { toSafeIsoString } from "@/lib/formatters";

export { getDelayInfo };

const BROADCAST_CHANNEL_NAME = "clearport_cha_events_v3";

const EMPTY_STORE = {
  users: [],
  shippingCompanies: [],
  containers: [],
  trackingHistory: [],
  rpaJobs: [],
  clearanceTrend: [],
};

const EMPTY_STATS = {
  totalContainers: 0,
  activeCount: 0,
  arrivedCount: 0,
  arrivedDelayedCount: 0,
  archivedCount: 0,
  delayedCount: 0,
  delayedList: [],
  statusCounts: {
    YetToStart: 0,
    InTransit: 0,
    Arrived: 0,
    Delivered: 0,
    Archived: 0,
  },
  agingBuckets: {
    "On Schedule": 0,
    "1–2 Days Delay": 0,
    "3–5 Days Delay": 0,
    "6–10 Days Delay": 0,
    "10+ Days Critical": 0,
  },
  totalUsers: 0,
  activeUsers: 0,
  adminCount: 0,
  omCount: 0,
  totalCompanies: 0,
  activeCompanies: 0,
  trackableCompanies: 0,
  rpaJobCount: 0,
  syncSuccessRatePct: 100,
  scheduleHealthPct: 100,
  autoTrackedUpdates: 0,
  manualUpdates: 0,
  liveTrend: [],
  carrierLoad: [],
  portWorkload: [],
  recentCarriers: [],
  recentUsers: [],
  recentUpdates: [],
};

const CHAStoreContext = createContext(null);

function makeTabId() {
  return `tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function CHAStoreProvider({ children }) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [nowMs, setNowMs] = useState(null);
  const [store, setStore] = useState(EMPTY_STORE);
  const [session, setSession] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [serverStats, setServerStats] = useState(EMPTY_STATS);
  const [publicOverview, setPublicOverview] = useState(null);
  const [automationEnabled, setAutomationEnabled] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [activeSyncJobs, setActiveSyncJobs] = useState({});

  const tabIdRef = useRef(null);
  const channelRef = useRef(null);
  const currentUserRef = useRef(null);

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  const notify = useCallback((message, type = "success", title = "") => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message, type, title }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const broadcastEvent = useCallback((type) => {
    try {
      channelRef.current?.postMessage({
        type,
        originTabId: tabIdRef.current,
        at: Date.now(),
      });
    } catch {
      // Ignore unavailable BroadcastChannel
    }
  }, []);

  const clearClientState = useCallback(() => {
    setCurrentUser(null);
    currentUserRef.current = null;
    setSession(null);
    setStore(EMPTY_STORE);
    setServerStats(EMPTY_STATS);
    setActiveSyncJobs({});
  }, []);

  const loadWorkspaceData = useCallback(async (activeUser) => {
    if (!activeUser) return;
    setIsRefreshing(true);
    setNowMs(Date.now());

    try {
      const requests = [
        apiRequest("/shipping-companies"),
        apiRequest("/containers"),
        apiRequest("/tracking?limit=300"),
        apiRequest("/dashboard/summary"),
      ];

      if (activeUser.role === "Admin") {
        requests.push(
          apiRequest("/users"),
          apiRequest("/dashboard/admin"),
          apiRequest("/carrier-sync/jobs")
        );
      } else {
        requests.push(apiRequest("/dashboard/operations"));
      }

      const results = await Promise.all(requests);
      const [companiesRes, containersRes, trackingRes, summaryRes] = results;

      // If any authenticated call returned 401, session was revoked server-side
      if (results.some((r) => r.status === 401)) {
        clearClientState();
        return;
      }

      const failed = results.find((r) => !r.ok);
      if (failed) {
        notify(
          failed.error || "Some workspace data could not be loaded. Please refresh.",
          "error",
          "Sync Issue"
        );
      }

      if (activeUser.role === "Admin") {
        const [, , , , usersRes, adminDashRes, syncJobsRes] = results;
        setStore({
          users: usersRes?.ok ? usersRes.data : [],
          shippingCompanies: companiesRes.ok ? companiesRes.data : [],
          containers: containersRes.ok ? containersRes.data : [],
          trackingHistory: trackingRes.ok ? trackingRes.data : [],
          rpaJobs: syncJobsRes?.ok ? syncJobsRes.data?.jobs || [] : [],
          clearanceTrend: adminDashRes?.ok ? adminDashRes.data?.liveTrend || [] : [],
        });
        if (syncJobsRes?.ok) {
          setAutomationEnabled(Boolean(syncJobsRes.data?.automationEnabled));
        }
        setServerStats({
          ...EMPTY_STATS,
          ...(summaryRes.ok ? summaryRes.data : {}),
          ...(adminDashRes?.ok ? adminDashRes.data : {}),
        });
      } else {
        const [, , , , opsDashRes] = results;
        setStore((prev) => ({
          users: [],
          shippingCompanies: companiesRes.ok ? companiesRes.data : [],
          containers: containersRes.ok ? containersRes.data : [],
          trackingHistory: trackingRes.ok ? trackingRes.data : [],
          rpaJobs: prev.rpaJobs,
          clearanceTrend: opsDashRes?.ok ? opsDashRes.data?.liveTrend || [] : [],
        }));
        setServerStats({
          ...EMPTY_STATS,
          ...(summaryRes.ok ? summaryRes.data : {}),
          ...(opsDashRes?.ok ? opsDashRes.data : {}),
        });
      }
    } finally {
      setIsRefreshing(false);
    }
  }, [clearClientState, notify]);

  const loadPublicOverview = useCallback(async () => {
    const res = await apiRequest("/public/overview");
    if (res.ok && res.data) {
      setPublicOverview(res.data);
      setAutomationEnabled(Boolean(res.data.automationEnabled));
    }
  }, []);

  const refreshSessionAndData = useCallback(async () => {
    const sessionRes = await apiRequest("/auth/session");
    if (!sessionRes.ok) {
      if (sessionRes.status === 0 || sessionRes.status >= 500) {
        notify(
          sessionRes.error || "Unable to verify session right now. Please try again.",
          "error",
          "Service Unavailable"
        );
        return { status: "error", user: currentUserRef.current };
      }
      clearClientState();
      return { status: "unauth", user: null };
    }
    if (!sessionRes.data?.authenticated || !sessionRes.data?.user) {
      clearClientState();
      return { status: "unauth", user: null };
    }
    setCurrentUser(sessionRes.data.user);
    currentUserRef.current = sessionRes.data.user;
    setSession(sessionRes.data.session || null);
    await loadWorkspaceData(sessionRes.data.user);
    return { status: "ok", user: sessionRes.data.user };
  }, [clearClientState, loadWorkspaceData, notify]);

  // Initial session hydration from HttpOnly cookie + non-PII public overview + cross-tab sync events
  useEffect(() => {
    tabIdRef.current = makeTabId();
    let mounted = true;

    (async () => {
      try {
        await Promise.all([refreshSessionAndData(), loadPublicOverview()]);
      } finally {
        if (mounted) {
          setIsHydrated(true);
        }
      }
    })();

    if (typeof window !== "undefined" && typeof window.BroadcastChannel === "function") {
      try {
        const bc = new window.BroadcastChannel(BROADCAST_CHANNEL_NAME);
        bc.addEventListener("message", (event) => {
          const msg = event?.data;
          if (!msg || msg.originTabId === tabIdRef.current) return;
          if (msg.type === "SESSION_CLEARED") {
            clearClientState();
            notify("You were signed out from another tab.", "info", "Signed Out");
          } else if (msg.type === "DATA_CHANGED" || msg.type === "SESSION_CHANGED") {
            refreshSessionAndData();
          }
        });
        channelRef.current = bc;
      } catch {
        channelRef.current = null;
      }
    }

    return () => {
      mounted = false;
      channelRef.current?.close();
      channelRef.current = null;
    };
  }, [clearClientState, loadPublicOverview, notify, refreshSessionAndData]);

  // ========================================================================
  // AUTHENTICATION (HttpOnly JWT Cookie + Server-Backed Session)
  // ========================================================================

  const login = useCallback(
    async (identifier, password, options = {}) => {
      const res = await apiRequest("/auth/login", {
        method: "POST",
        body: {
          identifier: String(identifier || "").trim(),
          password: String(password || ""),
          remember: options.remember !== false,
        },
      });
      if (!res.ok) {
        return { ok: false, code: res.code, error: res.error };
      }

      const user = res.data.user;
      setCurrentUser(user);
      currentUserRef.current = user;
      setSession(res.data.session || null);
      await loadWorkspaceData(user);
      broadcastEvent("SESSION_CHANGED");
      notify(`Signed in as ${user.name}`, "success", "Welcome Back");
      return { ok: true, user, session: res.data.session };
    },
    [broadcastEvent, loadWorkspaceData, notify]
  );

  const register = useCallback(
    async (payload, options = {}) => {
      const res = await apiRequest("/auth/register", {
        method: "POST",
        body: {
          name: String(payload?.name || "").trim(),
          employeeId: String(payload?.employeeId || "").trim().toUpperCase(),
          email: String(payload?.email || "").trim().toLowerCase(),
          role: "OperationManager",
          department: String(payload?.department || "").trim(),
          phone: String(payload?.phone || "").trim(),
          password: String(payload?.password || ""),
          remember: options.remember !== false,
        },
      });
      if (!res.ok) {
        return { ok: false, code: res.code, error: res.error };
      }

      const user = res.data.user;
      setCurrentUser(user);
      currentUserRef.current = user;
      setSession(res.data.session || null);
      await loadWorkspaceData(user);
      broadcastEvent("SESSION_CHANGED");
      notify(`Account created for ${user.name}`, "success", "Registration Complete");
      return { ok: true, user, session: res.data.session };
    },
    [broadcastEvent, loadWorkspaceData, notify]
  );

  const logout = useCallback(async () => {
    await apiRequest("/auth/logout", { method: "POST" });
    clearClientState();
    broadcastEvent("SESSION_CLEARED");
    notify("You have been signed out.", "info", "Signed Out");
  }, [broadcastEvent, clearClientState, notify]);

  // ========================================================================
  // ADMIN: USERS CRUD
  // ========================================================================

  const fetchNextEmployeeId = useCallback(async (role = "OperationManager") => {
    const res = await apiRequest(`/users/next-employee-id${buildQueryString({ role })}`);
    return res.ok ? res.data?.employeeId || "" : "";
  }, []);

  const addUser = useCallback(
    async (payload) => {
      const res = await apiRequest("/users", {
        method: "POST",
        body: {
          name: String(payload?.name || "").trim(),
          employeeId: String(payload?.employeeId || "").trim().toUpperCase(),
          email: String(payload?.email || "").trim().toLowerCase(),
          role: payload?.role || "OperationManager",
          department: String(payload?.department || "").trim(),
          phone: String(payload?.phone || "").trim(),
          password: String(payload?.password || ""),
          isActive: payload?.isActive !== undefined ? Boolean(payload.isActive) : true,
        },
      });
      if (!res.ok) {
        return { ok: false, code: res.code, error: res.error };
      }
      await loadWorkspaceData(currentUserRef.current);
      broadcastEvent("DATA_CHANGED");
      notify(`Added ${res.data.name} (${res.data.role})`, "success", "User Added");
      return { ok: true, user: res.data };
    },
    [broadcastEvent, loadWorkspaceData, notify]
  );

  const updateUser = useCallback(
    async (id, updates) => {
      const body = {};
      if (updates.name !== undefined) body.name = String(updates.name).trim();
      if (updates.employeeId !== undefined)
        body.employeeId = String(updates.employeeId).trim().toUpperCase();
      if (updates.email !== undefined) body.email = String(updates.email).trim().toLowerCase();
      if (updates.role !== undefined) body.role = updates.role;
      if (updates.department !== undefined) body.department = String(updates.department).trim();
      if (updates.phone !== undefined) body.phone = String(updates.phone).trim();
      if (updates.isActive !== undefined) body.isActive = Boolean(updates.isActive);
      if (updates.newPassword && String(updates.newPassword).length > 0) {
        body.newPassword = String(updates.newPassword);
      }

      const res = await apiRequest(`/users/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body,
      });
      if (!res.ok) {
        notify(res.error, "error", "Cannot Update User");
        return { ok: false, code: res.code, error: res.error };
      }

      const previousUserId = currentUserRef.current?.id;
      const isSelfEdit = previousUserId === id;
      const refreshResult = await refreshSessionAndData();
      await loadPublicOverview();
      broadcastEvent("DATA_CHANGED");
      if (isSelfEdit && refreshResult.status === "unauth") {
        notify(
          "Your security details changed — please sign in again.",
          "info",
          "Re-Authentication Required"
        );
      } else {
        notify("Team member details saved.", "success", "Profile Updated");
      }
      return { ok: true, user: res.data };
    },
    [broadcastEvent, loadPublicOverview, notify, refreshSessionAndData]
  );

  const deleteUser = useCallback(
    async (id) => {
      const res = await apiRequest(`/users/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        notify(res.error, "error", "Cannot Delete User");
        return { ok: false, code: res.code, error: res.error };
      }
      await loadWorkspaceData(currentUserRef.current);
      broadcastEvent("DATA_CHANGED");
      const deleted = res.data?.deletedUser;
      notify(
        deleted ? `Removed ${deleted.name} (${deleted.employeeId})` : "User removed.",
        "info",
        "User Deleted"
      );
      return { ok: true };
    },
    [broadcastEvent, loadWorkspaceData, notify]
  );

  // ========================================================================
  // ADMIN: SHIPPING COMPANIES CRUD
  // ========================================================================

  const addShippingCompany = useCallback(
    async (payload) => {
      const res = await apiRequest("/shipping-companies", {
        method: "POST",
        body: {
          name: String(payload?.name || "").trim(),
          onlineTrackingAvailable: Boolean(payload?.onlineTrackingAvailable),
          onlineTrackingUrl: payload?.onlineTrackingAvailable
            ? String(payload?.onlineTrackingUrl || "").trim()
            : "",
          status: payload?.status === "Inactive" ? "Inactive" : "Active",
        },
      });
      if (!res.ok) return { ok: false, code: res.code, error: res.error };
      await loadWorkspaceData(currentUserRef.current);
      await loadPublicOverview();
      broadcastEvent("DATA_CHANGED");
      notify(`Added carrier ${res.data.name}`, "success", "Shipping Company Added");
      return { ok: true, company: res.data };
    },
    [broadcastEvent, loadPublicOverview, loadWorkspaceData, notify]
  );

  const updateShippingCompany = useCallback(
    async (id, updates) => {
      const body = {};
      if (updates.name !== undefined) body.name = String(updates.name).trim();
      if (updates.onlineTrackingAvailable !== undefined) {
        body.onlineTrackingAvailable = Boolean(updates.onlineTrackingAvailable);
      }
      if (updates.onlineTrackingUrl !== undefined) {
        body.onlineTrackingUrl = String(updates.onlineTrackingUrl || "").trim();
      }
      if (updates.status !== undefined) body.status = updates.status;

      const res = await apiRequest(`/shipping-companies/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body,
      });
      if (!res.ok) return { ok: false, code: res.code, error: res.error };
      await loadWorkspaceData(currentUserRef.current);
      await loadPublicOverview();
      broadcastEvent("DATA_CHANGED");
      notify("Shipping company details updated.", "success", "Carrier Updated");
      return { ok: true, company: res.data };
    },
    [broadcastEvent, loadPublicOverview, loadWorkspaceData, notify]
  );

  const deleteShippingCompany = useCallback(
    async (id, reassignToCompanyId = null) => {
      const res = await apiRequest(`/shipping-companies/${encodeURIComponent(id)}`, {
        method: "DELETE",
        body: reassignToCompanyId ? { reassignToCompanyId } : {},
      });
      if (!res.ok) {
        notify(res.error, "error", "Cannot Delete Carrier");
        return res;
      }
      await loadWorkspaceData(currentUserRef.current);
      await loadPublicOverview();
      broadcastEvent("DATA_CHANGED");
      const extra =
        res.data?.reassignedCount > 0
          ? ` and reassigned ${res.data.reassignedCount} shipment(s)`
          : "";
      notify(
        `Removed ${res.data?.deletedCompanyName || "carrier"}${extra}.`,
        "info",
        "Carrier Deleted"
      );
      return res;
    },
    [broadcastEvent, loadPublicOverview, loadWorkspaceData, notify]
  );

  // ========================================================================
  // OPERATION MANAGER: CONTAINERS & TRACKING CRUD
  // ========================================================================

  const fetchContainerDetail = useCallback(async (containerId) => {
    return apiRequest(`/containers/${encodeURIComponent(containerId)}`);
  }, []);

  const addContainer = useCallback(
    async (payload) => {
      const safeEta = toSafeIsoString(payload?.eta);
      if (safeEta === null) {
        return {
          ok: false,
          code: "INVALID_ETA",
          error: "Please provide a valid ETA date and time.",
        };
      }
      const res = await apiRequest("/containers", {
        method: "POST",
        body: {
          containerId: String(payload?.containerId || "").trim().toUpperCase(),
          sourcePort: String(payload?.sourcePort || "").trim(),
          destinationPort: String(payload?.destinationPort || "").trim(),
          eta: safeEta,
          shippingCompanyId: String(payload?.shippingCompanyId || "").trim(),
          customerName: String(payload?.customerName || "").trim(),
          itemName: String(payload?.itemName || "").trim(),
          address: String(payload?.address || "").trim(),
          customerPhone: String(payload?.customerPhone || "").trim(),
          customerEmail: String(payload?.customerEmail || "").trim(),
          status: payload?.status || "YetToStart",
          initialComment: String(payload?.initialComment || "").trim(),
        },
      });
      if (!res.ok) return { ok: false, code: res.code, error: res.error };
      await loadWorkspaceData(currentUserRef.current);
      await loadPublicOverview();
      broadcastEvent("DATA_CHANGED");
      notify(
        `Container ${res.data.container.containerId} added to active shipments.`,
        "success",
        "Container Saved"
      );
      return { ok: true, container: res.data.container, trackingEntry: res.data.trackingEntry };
    },
    [broadcastEvent, loadPublicOverview, loadWorkspaceData, notify]
  );

  const updateContainer = useCallback(
    async (containerId, updates) => {
      const body = {};
      if (updates.sourcePort !== undefined) body.sourcePort = String(updates.sourcePort).trim();
      if (updates.destinationPort !== undefined)
        body.destinationPort = String(updates.destinationPort).trim();
      if (updates.eta !== undefined) {
        const safeEta = toSafeIsoString(updates.eta);
        if (safeEta === null) {
          return {
            ok: false,
            code: "INVALID_ETA",
            error: "Please provide a valid ETA date and time.",
          };
        }
        body.eta = safeEta;
      }
      if (updates.shippingCompanyId !== undefined)
        body.shippingCompanyId = String(updates.shippingCompanyId).trim();
      if (updates.customerName !== undefined)
        body.customerName = String(updates.customerName).trim();
      if (updates.itemName !== undefined) body.itemName = String(updates.itemName).trim();
      if (updates.address !== undefined) body.address = String(updates.address).trim();
      if (updates.customerPhone !== undefined)
        body.customerPhone = String(updates.customerPhone).trim();
      if (updates.customerEmail !== undefined)
        body.customerEmail = String(updates.customerEmail).trim();
      if (updates.status !== undefined) body.status = updates.status;
      if (updates.statusComment !== undefined)
        body.statusComment = String(updates.statusComment).trim();

      const res = await apiRequest(`/containers/${encodeURIComponent(containerId)}`, {
        method: "PATCH",
        body,
      });
      if (!res.ok) return { ok: false, code: res.code, error: res.error };
      await loadWorkspaceData(currentUserRef.current);
      await loadPublicOverview();
      broadcastEvent("DATA_CHANGED");
      notify(`Updated details for ${containerId}`, "success", "Container Updated");
      return { ok: true, container: res.data.container };
    },
    [broadcastEvent, loadPublicOverview, loadWorkspaceData, notify]
  );

  const updateContainerStatus = useCallback(
    async (containerId, newStatus, comment, milestoneMeta = {}) => {
      const res = await apiRequest(
        `/containers/${encodeURIComponent(containerId)}/status`,
        {
          method: "PATCH",
          body: {
            newStatus,
            comment: String(comment || "").trim(),
            location: String(milestoneMeta.location || "").trim(),
            milestoneTitle: String(milestoneMeta.milestoneTitle || "").trim(),
            vesselName: String(milestoneMeta.vesselName || "").trim(),
          },
        }
      );
      if (!res.ok) return { ok: false, code: res.code, error: res.error };
      await loadWorkspaceData(currentUserRef.current);
      await loadPublicOverview();
      broadcastEvent("DATA_CHANGED");
      notify(`${containerId} moved to ${newStatus}`, "success", "Status Updated");
      return { ok: true, container: res.data.container, trackingEntry: res.data.trackingEntry };
    },
    [broadcastEvent, loadPublicOverview, loadWorkspaceData, notify]
  );

  const deleteContainer = useCallback(
    async (containerId) => {
      const res = await apiRequest(`/containers/${encodeURIComponent(containerId)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        notify(res.error, "error", "Delete Failed");
        return res;
      }
      await loadWorkspaceData(currentUserRef.current);
      await loadPublicOverview();
      broadcastEvent("DATA_CHANGED");
      notify(
        `Deleted ${containerId} (${res.data.removedTracking} ${
          res.data.removedTracking === 1 ? "log" : "logs"
        } & ${res.data.removedSyncJobs} ${
          res.data.removedSyncJobs === 1 ? "sync record" : "sync records"
        } removed).`,
        "info",
        "Container Deleted"
      );
      return res;
    },
    [broadcastEvent, loadPublicOverview, loadWorkspaceData, notify]
  );

  const deleteTrackingLog = useCallback(
    async (trackingId) => {
      const res = await apiRequest(`/tracking/${encodeURIComponent(trackingId)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        notify(res.error, "error", "Delete Failed");
        return res;
      }
      await loadWorkspaceData(currentUserRef.current);
      await loadPublicOverview();
      broadcastEvent("DATA_CHANGED");
      notify(`Deleted tracking entry ${trackingId}.`, "info", "Tracking Entry Removed");
      return res;
    },
    [broadcastEvent, loadPublicOverview, loadWorkspaceData, notify]
  );

  const deleteSyncJob = useCallback(
    async (jobId) => {
      const res = await apiRequest(`/carrier-sync/jobs/${encodeURIComponent(jobId)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        notify(res.error, "error", "Delete Failed");
        return res;
      }
      await loadWorkspaceData(currentUserRef.current);
      await loadPublicOverview();
      broadcastEvent("DATA_CHANGED");
      notify(`Removed sync record ${jobId}.`, "info", "Sync Record Deleted");
      return res;
    },
    [broadcastEvent, loadPublicOverview, loadWorkspaceData, notify]
  );

  // ========================================================================
  // AUTOMATED CARRIER SYNC (DISABLED / COMMENTED BACKEND INTEGRATION)
  // ========================================================================

  const runCarrierSync = useCallback(
    async (containerId) => {
      setActiveSyncJobs((prev) => ({
        ...prev,
        [containerId]: {
          jobId: "PENDING",
          stage: "Checking carrier sync availability...",
          progress: 35,
          running: true,
        },
      }));

      const res = await apiRequest("/carrier-sync/jobs", {
        method: "POST",
        body: { containerId },
      });

      if (!res.ok) {
        setActiveSyncJobs((prev) => ({
          ...prev,
          [containerId]: {
            jobId: "",
            stage: res.error,
            progress: 0,
            running: false,
          },
        }));
        notify(
          res.error,
          res.code === "AUTOMATION_NOT_ENABLED" ? "info" : "error",
          res.code === "AUTOMATION_NOT_ENABLED" ? "Auto-Sync Disabled" : "Sync Unavailable"
        );
        return res;
      }

      await loadWorkspaceData(currentUserRef.current);
      await loadPublicOverview();
      broadcastEvent("DATA_CHANGED");
      setActiveSyncJobs((prev) => ({
        ...prev,
        [containerId]: {
          jobId: res.data?.jobId || "",
          stage: "Completed — Latest carrier status synced",
          progress: 100,
          running: false,
        },
      }));
      notify(`Carrier sync completed for ${containerId}.`, "success", "Sync Complete");
      return res;
    },
    [broadcastEvent, loadPublicOverview, loadWorkspaceData, notify]
  );

  const stats = useMemo(() => serverStats, [serverStats]);

  const value = {
    store,
    currentUser,
    session,
    isHydrated,
    isRefreshing,
    automationEnabled,
    publicOverview,
    nowMs,
    toasts,
    activeSyncJobs,
    stats,
    notify,
    dismissToast,
    refreshData: () => loadWorkspaceData(currentUserRef.current),
    fetchNextEmployeeId,
    fetchContainerDetail,
    login,
    register,
    logout,
    addUser,
    updateUser,
    deleteUser,
    addShippingCompany,
    updateShippingCompany,
    deleteShippingCompany,
    addContainer,
    updateContainer,
    updateContainerStatus,
    deleteContainer,
    deleteTrackingLog,
    deleteSyncJob,
    runCarrierSync,
  };

  return (
    <CHAStoreContext.Provider value={value}>{children}</CHAStoreContext.Provider>
  );
}

export function useCHAStore() {
  const ctx = useContext(CHAStoreContext);
  if (!ctx) {
    throw new Error("useCHAStore must be used inside CHAStoreProvider");
  }
  return ctx;
}
