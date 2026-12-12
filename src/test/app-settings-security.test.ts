import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { loadEnv } from "vite";

// Opt-in live regression tests: supply a short-lived test session, never a
// committed token. Run with RUN_CLOUD_SECURITY_TESTS=1 and TEST_SESSION_FILE.
const enabled = process.env["RUN_CLOUD_SECURITY_TESTS"] === "1";

describe.skipIf(!enabled)("Internal application settings access", () => {
  const env = loadEnv("development", process.cwd(), "");

  function client(token?: string) {
    const url = process.env["SUPABASE_URL"] ?? env["VITE_SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? env["VITE_SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) throw new Error("Cloud test configuration is missing.");
    return createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: token ? { headers: { Authorization: `Bearer ${token}` } } : {},
    });
  }

  it("denies anonymous readers access to internal settings", async () => {
    const { data, error } = await client().from("app_settings").select("key,value");
    expect(error?.code).toBe("42501");
    expect(data).toBeNull();
  });

  it("denies signed-in readers access to internal settings", async () => {
    const path = process.env["TEST_SESSION_FILE"];
    if (!path) throw new Error("A temporary test session file is required.");
    const saved = JSON.parse(readFileSync(path, "utf8")) as { session?: { access_token?: string } };
    const token = saved.session?.access_token;
    if (!token) throw new Error("The temporary test session is missing.");
    const signedIn = client(token);
    const identity = await signedIn.auth.getUser(token);
    expect(identity.error).toBeNull();
    expect(identity.data.user?.id).toBeTruthy();
    const { data, error } = await signedIn.from("app_settings").select("key,value");
    expect(error?.code).toBe("42501");
    expect(data).toBeNull();
  });
});