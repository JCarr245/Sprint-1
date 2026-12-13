import { Session, SupabaseClient, User } from "@supabase/supabase-js";
import { generateUuid } from "@/lib/seed";

type Row = Record<string, unknown>;

export interface MockSupabaseController {
  client: SupabaseClient;
  tables: Record<string, Row[]>;
  setSignedInUser: (user: User | null) => void;
  resetTables: () => void;
}

const TABLE_NAMES = [
  "households",
  "housemates",
  "dish_entries",
  "chores",
  "supply_items",
  "repair_issues",
  "house_rules",
  "reminders",
  "ui_preferences",
] as const;

export function createTestUser(
  id = "11111111-1111-4111-8111-111111111101",
  email = "housemate1@example.test"
): User {
  return {
    id,
    email,
    app_metadata: {},
    user_metadata: {},
    aud: "authenticated",
    created_at: new Date().toISOString(),
  };
}

/** In-memory Supabase client double that mirrors auth sessions, RLS user_id scoping, and table CRUD. */
export function createMockSupabase(initialUser: User | null = null): MockSupabaseController {
  let currentUser: User | null = initialUser;
  const listeners = new Set<(event: string, session: Session | null) => void>();

  const tables: Record<string, Row[]> = {};
  for (const name of TABLE_NAMES) {
    tables[name] = [];
  }

  function makeSession(user: User | null): Session | null {
    if (!user) return null;
    return {
      access_token: "mock-access-token",
      refresh_token: "mock-refresh-token",
      expires_in: 3600,
      token_type: "bearer",
      user,
    };
  }

  function notify(event: string) {
    const session = makeSession(currentUser);
    for (const cb of listeners) {
      cb(event, session);
    }
  }

  function setSignedInUser(user: User | null) {
    currentUser = user;
    notify(user ? "SIGNED_IN" : "SIGNED_OUT");
  }

  function resetTables() {
    for (const name of TABLE_NAMES) {
      tables[name] = [];
    }
  }

  function visibleRows(tableName: string): Row[] {
    if (!currentUser) return [];
    return (tables[tableName] ?? []).filter((row) => row.user_id === currentUser!.id);
  }

  function from(tableName: string) {
    return {
      select(_columns?: string) {
        const filters: Array<[string, unknown]> = [];
        let orderBy: { column: string; ascending: boolean } | null = null;
        let limitCount: number | null = null;

        function executeSelect() {
          let rows = visibleRows(tableName).filter((row) =>
            filters.every(([col, val]) => row[col] === val)
          );
          if (orderBy) {
            const { column, ascending } = orderBy;
            rows = [...rows].sort((a, b) => {
              const av = String(a[column] ?? "");
              const bv = String(b[column] ?? "");
              return ascending ? av.localeCompare(bv) : bv.localeCompare(av);
            });
          }
          if (limitCount !== null) {
            rows = rows.slice(0, limitCount);
          }
          return rows.map((row) => ({ ...row }));
        }

        const builder = {
          eq(col: string, val: unknown) {
            filters.push([col, val]);
            return builder;
          },
          order(column: string, opts?: { ascending?: boolean }) {
            orderBy = { column, ascending: opts?.ascending ?? true };
            return builder;
          },
          limit(n: number) {
            limitCount = n;
            return builder;
          },
          async maybeSingle() {
            const rows = executeSelect();
            return { data: rows[0] ?? null, error: null };
          },
          then<TResult1 = { data: Row[]; error: null }>(
            onfulfilled?: (value: { data: Row[]; error: null }) => TResult1 | PromiseLike<TResult1>
          ) {
            const result = { data: executeSelect(), error: null as null };
            return Promise.resolve(result).then(onfulfilled);
          },
        };
        return builder;
      },

      async insert(payload: Row | Row[]) {
        if (!currentUser) {
          return { data: null, error: { message: "Not authenticated" } };
        }
        const items = Array.isArray(payload) ? payload : [payload];
        for (const item of items) {
          if (item.user_id !== currentUser.id) {
            return { data: null, error: { message: "new row violates row-level security policy" } };
          }
          tables[tableName].push({
            id: generateUuid(),
            created_at: new Date().toISOString(),
            ...item,
          });
        }
        return { data: items, error: null };
      },

      async upsert(payload: Row, opts?: { onConflict?: string }) {
        if (!currentUser) {
          return { data: null, error: { message: "Not authenticated" } };
        }
        if (payload.user_id !== currentUser.id) {
          return { data: null, error: { message: "new row violates row-level security policy" } };
        }
        const conflictCol = opts?.onConflict ?? "id";
        const existingIdx = tables[tableName].findIndex(
          (row) => row[conflictCol] === payload[conflictCol]
        );
        if (existingIdx >= 0) {
          tables[tableName][existingIdx] = {
            ...tables[tableName][existingIdx],
            ...payload,
          };
        } else {
          tables[tableName].push({
            id: generateUuid(),
            created_at: new Date().toISOString(),
            ...payload,
          });
        }
        return { data: [payload], error: null };
      },

      update(patch: Row) {
        const filters: Array<[string, unknown]> = [];
        const builder = {
          eq(col: string, val: unknown) {
            filters.push([col, val]);
            return builder;
          },
          then<TResult1 = { data: Row[]; error: null }>(
            onfulfilled?: (value: { data: Row[]; error: null }) => TResult1 | PromiseLike<TResult1>
          ) {
            if (!currentUser) {
              return Promise.resolve({ data: [], error: null }).then(onfulfilled);
            }
            const updated: Row[] = [];
            tables[tableName] = tables[tableName].map((row) => {
              const matches =
                row.user_id === currentUser!.id &&
                filters.every(([col, val]) => row[col] === val);
              if (!matches) return row;
              const next = { ...row, ...patch };
              updated.push(next);
              return next;
            });
            return Promise.resolve({ data: updated, error: null as null }).then(onfulfilled);
          },
        };
        return builder;
      },

      delete() {
        const filters: Array<[string, unknown]> = [];
        const builder = {
          eq(col: string, val: unknown) {
            filters.push([col, val]);
            return builder;
          },
          then<TResult1 = { data: null; error: null }>(
            onfulfilled?: (value: { data: null; error: null }) => TResult1 | PromiseLike<TResult1>
          ) {
            if (!currentUser) {
              return Promise.resolve({ data: null, error: null }).then(onfulfilled);
            }
            const removedIds = new Set<unknown>();
            tables[tableName] = tables[tableName].filter((row) => {
              const matches =
                row.user_id === currentUser!.id &&
                filters.every(([col, val]) => row[col] === val);
              if (matches) removedIds.add(row.id);
              return !matches;
            });

            if (tableName === "households" && removedIds.size > 0) {
              for (const childTable of TABLE_NAMES) {
                if (childTable === "households" || childTable === "ui_preferences") continue;
                tables[childTable] = tables[childTable].filter(
                  (row) => !removedIds.has(row.household_id)
                );
              }
            }
            return Promise.resolve({ data: null, error: null as null }).then(onfulfilled);
          },
        };
        return builder;
      },
    };
  }

  const auth = {
    async getSession() {
      return { data: { session: makeSession(currentUser) }, error: null };
    },
    onAuthStateChange(cb: (event: string, session: Session | null) => void) {
      listeners.add(cb);
      return {
        data: {
          subscription: {
            unsubscribe() {
              listeners.delete(cb);
            },
          },
        },
      };
    },
    async signInWithPassword({ email, password }: { email: string; password: string }) {
      if (!email.includes("@") || password.length < 6) {
        return { data: { user: null, session: null }, error: { message: "Invalid login credentials" } };
      }
      const user = createTestUser(undefined, email);
      currentUser = user;
      notify("SIGNED_IN");
      return { data: { user, session: makeSession(user) }, error: null };
    },
    async signUp({ email, password }: { email: string; password: string }) {
      if (!email.includes("@") || password.length < 6) {
        return { data: { user: null, session: null }, error: { message: "Password should be at least 6 characters" } };
      }
      const user = createTestUser(undefined, email);
      currentUser = user;
      notify("SIGNED_IN");
      return { data: { user, session: makeSession(user) }, error: null };
    },
    async signInWithOtp({ email }: { email: string }) {
      if (!email.includes("@")) {
        return { data: { user: null, session: null }, error: { message: "Invalid email" } };
      }
      return { data: { user: null, session: null }, error: null };
    },
    async signOut() {
      currentUser = null;
      notify("SIGNED_OUT");
      return { error: null };
    },
  };

  return {
    client: { auth, from } as unknown as SupabaseClient,
    tables,
    setSignedInUser,
    resetTables,
  };
}
