"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { User } from "@supabase/supabase-js";
import { DraftReminderInput, InAppReminder } from "@/lib/aiSchemas";
import {
  advanceWeeklyRotation,
  cycleChoreStatus,
  isGarbageNight,
} from "@/lib/logic";
import { generateUuid } from "@/lib/seed";
import { getSupabaseClient } from "@/lib/supabaseClient";
import {
  advanceWeeklyRotationInDb,
  clearDishEntry,
  insertChoreInDb,
  insertDishEntry,
  insertHouseRuleInDb,
  insertRepairIssueInDb,
  insertSupplyItemInDb,
  loadUserHouseFlowState,
  markTrashDoneInDb,
  resetUserHouseFlowState,
  updateChoreStatusInDb,
  updateGarbageDayInDb,
  updateHouseRuleCheckedInDb,
  updateRepairIssueStatusInDb,
  updateSupplyItemStatusInDb,
  upsertUiPreferences,
} from "@/lib/supabaseData";
import {
  ChoreArea,
  DayOfWeek,
  HouseFlowState,
  RepairStatus,
  SupplyStatus,
  TabKey,
  UiPreferences,
} from "@/lib/types";
import AuthScreen from "./AuthScreen";
import ChoresTab from "./ChoresTab";
import DraftReminderModal from "./DraftReminderModal";
import QuickAddModal from "./QuickAddModal";
import RepairsTab from "./RepairsTab";
import SuppliesTab from "./SuppliesTab";
import TodayTab from "./TodayTab";

const TABS: { key: TabKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "supplies", label: "Supplies" },
  { key: "chores", label: "Chores" },
  { key: "repairs", label: "Repairs" },
];

/** Root HouseFlow mobile-first app workspace backed by Supabase Auth & PostgreSQL tables. */
export default function HouseFlowApp() {
  const client = getSupabaseClient();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [state, setState] = useState<HouseFlowState | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [quickAddMode, setQuickAddMode] = useState<"dish" | "chore" | null>(null);
  const [draftTarget, setDraftTarget] = useState<DraftReminderInput | null>(
    null
  );
  const [inAppReminders, setInAppReminders] = useState<InAppReminder[]>([]);
  const activeLoadUserIdRef = useRef<string | null>(null);
  const loadedUserIdRef = useRef<string | null>(null);

  const householdId = state?.household.id;

  useEffect(() => {
    if (!householdId || typeof window === "undefined") return;
    try {
      const saved = window.localStorage.getItem(
        `houseflow_in_app_reminders_${householdId}`
      );
      if (!saved) {
        setInAppReminders([]);
        return;
      }
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        setInAppReminders(parsed as InAppReminder[]);
      }
    } catch {
      setInAppReminders([]);
    }
  }, [householdId]);

  const saveInAppReminders = useCallback(
    (next: InAppReminder[]) => {
      setInAppReminders(next);
      if (householdId && typeof window !== "undefined") {
        try {
          window.localStorage.setItem(
            `houseflow_in_app_reminders_${householdId}`,
            JSON.stringify(next)
          );
        } catch {
          // Ignore storage quota errors cleanly.
        }
      }
    },
    [householdId]
  );

  function handlePostInAppReminder(
    message: string,
    targetLabel: string,
    itemTitle: string
  ) {
    if (!state) return;
    const entry: InAppReminder = {
      id: generateUuid(),
      targetLabel,
      itemTitle,
      message,
      createdByLabel: state.preferences.activeMemberLabel,
      createdAt: new Date().toISOString(),
    };
    saveInAppReminders([entry, ...inAppReminders]);
    if (state.preferences.activeTab !== "today") {
      setTab("today");
    }
  }

  function handleDismissInAppReminder(reminderId: string) {
    saveInAppReminders(inAppReminders.filter((r) => r.id !== reminderId));
  }

  const loadForUser = useCallback(
    async (activeUser: User, force = false) => {
      if (!client) return;
      if (
        !force &&
        (activeLoadUserIdRef.current === activeUser.id ||
          loadedUserIdRef.current === activeUser.id)
      ) {
        return;
      }
      activeLoadUserIdRef.current = activeUser.id;
      setLoadingData(true);
      setSyncError(null);
      try {
        const loaded = await loadUserHouseFlowState(client, activeUser.id);
        loadedUserIdRef.current = activeUser.id;
        setState(loaded);
      } catch (err) {
        setSyncError(
          err instanceof Error ? err.message : "Failed to load household data."
        );
      } finally {
        if (activeLoadUserIdRef.current === activeUser.id) {
          activeLoadUserIdRef.current = null;
        }
        setLoadingData(false);
      }
    },
    [client]
  );

  useEffect(() => {
    if (!client) {
      setAuthReady(true);
      return;
    }

    let active = true;

    client.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setSyncError(error.message);
      }
      const sessionUser = data.session?.user ?? null;
      setUser(sessionUser);
      setAuthReady(true);
      if (sessionUser) {
        void loadForUser(sessionUser);
      }
    });

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void loadForUser(nextUser);
      } else {
        loadedUserIdRef.current = null;
        activeLoadUserIdRef.current = null;
        setState(null);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [client, loadForUser]);

  useEffect(() => {
    const isDarkTheme = state?.preferences.theme === "dark";
    document.documentElement.classList.toggle("dark", Boolean(isDarkTheme));
  }, [state?.preferences.theme]);

  function runSync(task: () => Promise<void>) {
    void task().catch((err) => {
      setSyncError(
        err instanceof Error ? err.message : "Failed to save changes to Supabase."
      );
    });
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-gray-200 px-3 py-8 text-gray-900 dark:bg-slate-950 dark:text-slate-100">
        <div className="mx-auto max-w-[390px] rounded-[28px] border border-gray-200 bg-white p-6 text-center text-xs text-gray-600 shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
          Checking session...
        </div>
      </div>
    );
  }

  if (!client || !user) {
    return <AuthScreen client={client} />;
  }

  if (loadingData && !state) {
    return (
      <div className="min-h-screen bg-gray-200 px-3 py-8 text-gray-900 dark:bg-slate-950 dark:text-slate-100">
        <div className="mx-auto max-w-[390px] rounded-[28px] border border-gray-200 bg-white p-6 text-center text-xs text-gray-600 shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
          Loading your household...
        </div>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="min-h-screen bg-gray-200 px-3 py-8 text-gray-900 dark:bg-slate-950 dark:text-slate-100">
        <div className="mx-auto max-w-[390px] space-y-3 rounded-[28px] border border-gray-200 bg-white p-6 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
          <p className="font-bold text-red-700">Could not load HouseFlow data</p>
          {syncError && <p className="text-gray-600 dark:text-slate-300">{syncError}</p>}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void loadForUser(user, true)}
              className="rounded-xl bg-teal-700 px-3 py-2 font-semibold text-white"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => void client.auth.signOut()}
              className="rounded-xl border border-gray-300 px-3 py-2 font-semibold"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeUser = user;
  const { household, preferences, dishes, chores, supplies, repairs, rules } = state;
  const activeTab = preferences.activeTab;
  const isDark = preferences.theme === "dark";
  const nowMs = Date.now() + preferences.simulatedHoursOffset * 60 * 60 * 1000;

  const garbageDue = isGarbageNight(
    household.garbageDay,
    nowMs,
    preferences.forceGarbageEve
  );

  function updatePreferences(updater: (prev: UiPreferences) => UiPreferences) {
    setState((prev) => {
      if (!prev) return prev;
      const nextPrefs = updater(prev.preferences);
      runSync(() =>
        upsertUiPreferences(client!, activeUser.id, prev.household.id, nextPrefs)
      );
      return {
        ...prev,
        preferences: nextPrefs,
      };
    });
  }

  function setTab(tab: TabKey) {
    updatePreferences((prev) => ({ ...prev, activeTab: tab }));
  }

  function toggleTheme() {
    updatePreferences((prev) => ({
      ...prev,
      theme: prev.theme === "dark" ? "light" : "dark",
    }));
  }

  function setActiveMember(memberLabel: string) {
    updatePreferences((prev) => ({ ...prev, activeMemberLabel: memberLabel }));
  }

  function handleAddDish(description: string) {
    const newDish = {
      id: generateUuid(),
      householdId: household.id,
      loggedByLabel: preferences.activeMemberLabel,
      description,
      createdAt: new Date().toISOString(),
      clearedAt: null,
    };
    setState((prev) =>
      prev ? { ...prev, dishes: [newDish, ...prev.dishes] } : prev
    );
    runSync(() => insertDishEntry(client!, activeUser.id, newDish));
  }

  function handleClearDish(dishId: string) {
    const clearedAt = new Date().toISOString();
    setState((prev) =>
      prev
        ? {
            ...prev,
            dishes: prev.dishes.map((d) =>
              d.id === dishId ? { ...d, clearedAt } : d
            ),
          }
        : prev
    );
    runSync(() => clearDishEntry(client!, dishId, clearedAt));
  }

  function handleMarkTrashDone() {
    const completedBy = preferences.activeMemberLabel;
    setState((prev) =>
      prev ? { ...prev, trashCompletedBy: completedBy } : prev
    );
    runSync(() =>
      markTrashDoneInDb(client!, activeUser.id, household.id, completedBy)
    );
  }

  function handleChangeGarbageDay(day: DayOfWeek) {
    setState((prev) =>
      prev
        ? {
            ...prev,
            household: { ...prev.household, garbageDay: day },
            trashCompletedBy: null,
          }
        : prev
    );
    runSync(() => updateGarbageDayInDb(client!, household.id, day));
  }

  function handleCycleChore(choreId: string) {
    const nowIso = new Date().toISOString();
    const targetChore = chores.find((c) => c.id === choreId);
    if (!targetChore) return;
    const nextStatus = cycleChoreStatus(targetChore.status);
    const nextCompletedAt = nextStatus === "completed" ? nowIso : null;

    setState((prev) =>
      prev
        ? {
            ...prev,
            chores: prev.chores.map((c) =>
              c.id === choreId
                ? { ...c, status: nextStatus, completedAt: nextCompletedAt }
                : c
            ),
          }
        : prev
    );
    runSync(() =>
      updateChoreStatusInDb(client!, choreId, nextStatus, nextCompletedAt)
    );
  }

  function handleAddChore(
    title: string,
    area: ChoreArea,
    assignedToLabel: string
  ) {
    const newChore = {
      id: generateUuid(),
      householdId: household.id,
      title,
      area,
      status: "open" as const,
      assignedToLabel,
      isWeeklyRotation: false,
      rotationIndex: 0,
      completedAt: null,
    };
    setState((prev) =>
      prev ? { ...prev, chores: [newChore, ...prev.chores] } : prev
    );
    runSync(() => insertChoreInDb(client!, activeUser.id, newChore));
  }

  function handleAdvanceWeek() {
    const nextChores = advanceWeeklyRotation(chores, household.memberLabels);
    const weeklyChores = nextChores.filter((c) => c.isWeeklyRotation);

    setState((prev) =>
      prev
        ? {
            ...prev,
            weekNumber: prev.weekNumber + 1,
            trashCompletedBy: null,
            chores: nextChores,
          }
        : prev
    );
    runSync(() =>
      advanceWeeklyRotationInDb(
        client!,
        activeUser.id,
        household.id,
        weeklyChores,
        preferences.activeMemberLabel
      )
    );
  }

  function handleSetSupplyStatus(supplyId: string, nextStatus: SupplyStatus) {
    const nowIso = new Date().toISOString();
    const updatedBy = preferences.activeMemberLabel;
    setState((prev) =>
      prev
        ? {
            ...prev,
            supplies: prev.supplies.map((s) =>
              s.id === supplyId
                ? {
                    ...s,
                    status: nextStatus,
                    updatedByLabel: updatedBy,
                    updatedAt: nowIso,
                  }
                : s
            ),
          }
        : prev
    );
    runSync(() =>
      updateSupplyItemStatusInDb(client!, supplyId, nextStatus, updatedBy, nowIso)
    );
  }

  function handleAddSupply(name: string, status: SupplyStatus, note: string) {
    const newSupply = {
      id: generateUuid(),
      householdId: household.id,
      name,
      status,
      note,
      updatedByLabel: preferences.activeMemberLabel,
      updatedAt: new Date().toISOString(),
    };
    setState((prev) =>
      prev ? { ...prev, supplies: [newSupply, ...prev.supplies] } : prev
    );
    runSync(() => insertSupplyItemInDb(client!, activeUser.id, newSupply));
  }

  function handleSetRepairStatus(repairId: string, nextStatus: RepairStatus) {
    const nowIso = new Date().toISOString();
    const fixedAt = nextStatus === "fixed" ? nowIso : null;
    setState((prev) =>
      prev
        ? {
            ...prev,
            repairs: prev.repairs.map((r) =>
              r.id === repairId
                ? { ...r, status: nextStatus, fixedAt }
                : r
            ),
          }
        : prev
    );
    runSync(() =>
      updateRepairIssueStatusInDb(client!, repairId, nextStatus, fixedAt)
    );
  }

  function handleAddRepair(title: string, location: string) {
    const nowIso = new Date().toISOString();
    const newRepair = {
      id: generateUuid(),
      householdId: household.id,
      title,
      location,
      status: "reported" as const,
      loggedByLabel: preferences.activeMemberLabel,
      createdAt: nowIso,
      reportedAt: nowIso,
      fixedAt: null,
    };
    setState((prev) =>
      prev ? { ...prev, repairs: [newRepair, ...prev.repairs] } : prev
    );
    runSync(() => insertRepairIssueInDb(client!, activeUser.id, newRepair));
  }

  function handleToggleRule(ruleId: string) {
    const targetRule = rules.find((r) => r.id === ruleId);
    if (!targetRule) return;
    const nextChecked = !targetRule.checked;
    const nextLastCheckedAt = nextChecked ? new Date().toISOString() : null;

    setState((prev) =>
      prev
        ? {
            ...prev,
            rules: prev.rules.map((r) =>
              r.id === ruleId
                ? {
                    ...r,
                    checked: nextChecked,
                    lastCheckedAt: nextLastCheckedAt,
                  }
                : r
            ),
          }
        : prev
    );
    runSync(() =>
      updateHouseRuleCheckedInDb(
        client!,
        ruleId,
        nextChecked,
        nextLastCheckedAt
      )
    );
  }

  function handleAddRule(title: string, subtitle: string) {
    const newRule = {
      id: generateUuid(),
      householdId: household.id,
      title,
      subtitle,
      checked: false,
      lastCheckedAt: null,
    };
    setState((prev) =>
      prev ? { ...prev, rules: [...prev.rules, newRule] } : prev
    );
    runSync(() => insertHouseRuleInDb(client!, activeUser.id, newRule));
  }

  function handleToggleSimulatedHours() {
    updatePreferences((prev) => ({
      ...prev,
      simulatedHoursOffset: prev.simulatedHoursOffset > 0 ? 0 : 3,
    }));
  }

  function handleToggleForceGarbageEve() {
    updatePreferences((prev) => ({
      ...prev,
      forceGarbageEve: !prev.forceGarbageEve,
    }));
  }

  function handleResetSampleData() {
    setLoadingData(true);
    setSyncError(null);
    void resetUserHouseFlowState(client!, activeUser.id)
      .then((freshState) => {
        setState(freshState);
      })
      .catch((err) => {
        setSyncError(
          err instanceof Error ? err.message : "Failed to reset sample data."
        );
      })
      .finally(() => {
        setLoadingData(false);
      });
  }

  function handleSignOut() {
    void client!.auth.signOut();
  }

  return (
    <div className={isDark ? "dark" : ""}>
      <div className="min-h-screen bg-gray-200 px-3 py-5 text-gray-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
        <div className="mx-auto flex min-h-[640px] max-w-[390px] flex-col overflow-hidden rounded-[28px] border border-gray-200 bg-gray-50 shadow-lg dark:border-slate-700 dark:bg-slate-900">
          {/* App Header */}
          <header className="flex items-center justify-between gap-2 border-b border-gray-200 bg-white px-4 py-3.5 dark:border-slate-700 dark:bg-slate-800">
            <div>
              <h1 className="text-base font-bold">{household.name}</h1>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-slate-400">
                <span>Invite: {household.inviteCode}</span>
                <span>·</span>
                <label className="sr-only" htmlFor="member-switcher">
                  Active housemate
                </label>
                <select
                  id="member-switcher"
                  value={preferences.activeMemberLabel}
                  onChange={(e) => setActiveMember(e.target.value)}
                  className="rounded bg-transparent font-medium text-gray-700 underline decoration-dotted focus:outline-none dark:text-slate-200"
                >
                  {household.memberLabels.map((label) => (
                    <option
                      key={label}
                      value={label}
                      className="bg-white text-gray-900 dark:bg-slate-800 dark:text-slate-100"
                    >
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleTheme}
                className="rounded-full bg-gray-100 px-2.5 py-1.5 text-[11px] font-semibold text-gray-800 hover:bg-gray-200 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600"
              >
                Mode: {isDark ? "Light" : "Dark"}
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-full border border-gray-200 px-2.5 py-1.5 text-[11px] font-semibold text-gray-600 hover:bg-gray-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                Sign Out
              </button>
            </div>
          </header>

          {syncError && (
            <div
              role="alert"
              className="flex items-center justify-between gap-2 border-b border-red-200 bg-red-50 px-4 py-2 text-[11px] text-red-800"
            >
              <span>{syncError}</span>
              <button
                type="button"
                onClick={() => setSyncError(null)}
                className="font-semibold underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Main Tab Content */}
          <main className="flex-1 p-3.5">
            {activeTab === "today" && (
              <TodayTab
                householdName={household.name}
                dishes={dishes}
                chores={chores}
                supplies={supplies}
                repairs={repairs}
                rules={rules}
                memberLabels={household.memberLabels}
                activeMemberLabel={preferences.activeMemberLabel}
                garbageDay={household.garbageDay}
                garbageDue={garbageDue}
                trashCompletedBy={state.trashCompletedBy}
                nowMs={nowMs}
                weekNumber={state.weekNumber}
                inAppReminders={inAppReminders}
                onClearDish={handleClearDish}
                onMarkTrashDone={handleMarkTrashDone}
                onCycleChore={handleCycleChore}
                onToggleRule={handleToggleRule}
                onAddRule={handleAddRule}
                onOpenQuickAdd={(mode) => setQuickAddMode(mode)}
                onDraftReminder={(target) => setDraftTarget(target)}
                onDismissInAppReminder={handleDismissInAppReminder}
              />
            )}

            {activeTab === "supplies" && (
              <SuppliesTab
                supplies={supplies}
                onSetSupplyStatus={handleSetSupplyStatus}
                onAddSupply={handleAddSupply}
                onDraftReminder={(target) => setDraftTarget(target)}
              />
            )}

            {activeTab === "chores" && (
              <ChoresTab
                chores={chores}
                memberLabels={household.memberLabels}
                weekNumber={state.weekNumber}
                garbageDay={household.garbageDay}
                onCycleChore={handleCycleChore}
                onAdvanceWeek={handleAdvanceWeek}
                onChangeGarbageDay={handleChangeGarbageDay}
                onOpenAddChore={() => setQuickAddMode("chore")}
              />
            )}

            {activeTab === "repairs" && (
              <RepairsTab
                repairs={repairs}
                simulatedHoursOffset={preferences.simulatedHoursOffset}
                forceGarbageEve={preferences.forceGarbageEve}
                onSetRepairStatus={handleSetRepairStatus}
                onAddRepair={handleAddRepair}
                onToggleSimulatedHours={handleToggleSimulatedHours}
                onToggleForceGarbageEve={handleToggleForceGarbageEve}
                onResetSampleData={handleResetSampleData}
              />
            )}
          </main>

          {/* Bottom 4-Tab Bar */}
          <nav
            aria-label="Primary tabs"
            className="grid grid-cols-4 gap-1 border-t border-gray-200 bg-white px-1.5 pb-2.5 pt-1.5 dark:border-slate-700 dark:bg-slate-800"
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setTab(tab.key)}
                  aria-current={isActive ? "page" : undefined}
                  className={
                    isActive
                      ? "rounded-xl bg-teal-100 py-2 text-[11px] font-semibold text-teal-900 dark:bg-teal-950 dark:text-teal-200"
                      : "rounded-xl py-2 text-[11px] font-semibold text-gray-500 hover:bg-gray-100 dark:text-slate-400 dark:hover:bg-slate-700"
                  }
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        {quickAddMode && (
          <QuickAddModal
            initialMode={quickAddMode}
            memberLabels={household.memberLabels}
            activeMemberLabel={preferences.activeMemberLabel}
            onClose={() => setQuickAddMode(null)}
            onAddDish={handleAddDish}
            onAddChore={handleAddChore}
          />
        )}

        {draftTarget && (
          <DraftReminderModal
            target={draftTarget}
            onClose={() => setDraftTarget(null)}
            onPostInApp={handlePostInAppReminder}
          />
        )}
      </div>
    </div>
  );
}
