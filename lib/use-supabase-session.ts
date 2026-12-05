"use client";
import { useCallback, useEffect, useState } from "react";
import { adminCheck, adminRefresh, adminSignIn, adminSignOut } from "./orders-remote";
import { forgetSession, readSession, writeSession } from "./admin-session";
import { useAdminStore } from "./admin-store";

/** Shown when a real Supabase account signs in that is not the shop's owner. */
export const NOT_ADMIN_MSG = "החשבון הזה אינו מנהל החנות";
const CHECK_FAILED_MSG = "לא הצלחנו לוודא שזה חשבון המנהל. נסה שוב בעוד רגע.";

/**
 * The owner's sign-in, shared by every tab that touches private data.
 *
 * Orders and expenses are two views of the same thing — the shop's own books —
 * so signing in twice to see them would be theatre. The access token lives in
 * the admin store for the life of the tab, the refresh token on the device, and
 * whichever tab is opened first is the one that restores the session.
 *
 * A session is not enough on its own: any account on the Supabase project has
 * one. Before a token reaches the store it goes through `adminCheck`
 * (`public.is_admin()`), so every tab that reads the token inherits the check.
 * Until that function is deployed the check answers "legacy" and lets the
 * session through, as before.
 */
export function useSupabaseSession() {
  const token = useAdminStore((s) => s.sbToken);
  const setToken = useAdminStore((s) => s.setSbToken);

  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Whether the remembered sign-in has been tried, so a form never flashes over
  // a session that is about to open by itself.
  const [tried, setTried] = useState(false);

  useEffect(() => {
    let alive = true;
    const saved = readSession();
    // Already signed in on another tab of the admin — nothing to restore.
    const opening = token || !saved ? Promise.resolve(null) : adminRefresh(saved.refresh);
    void opening.then(async (s) => {
      if (!alive) return;
      if (saved) setEmail((e) => e || saved.email);
      if (saved && !token && !s) forgetSession();
      if (saved && s) {
        // Supabase rotated the refresh token; keep the new one whatever the
        // check says, so a transient failure does not cost the saved sign-in.
        writeSession(saved.email, s.refresh || saved.refresh);
        const verdict = await adminCheck(s.access);
        if (!alive) return;
        if (verdict === "not-admin") {
          forgetSession();
          void adminSignOut(s.access);
          setError(NOT_ADMIN_MSG);
        } else if (verdict === "error") {
          setError(CHECK_FAILED_MSG);
        } else {
          setToken(s.access);
        }
      }
      setTried(true);
    });
    return () => { alive = false; };
  }, [token, setToken]);

  const signIn = useCallback(async (mail: string, password: string) => {
    setBusy(true);
    setError("");
    const s = await adminSignIn(mail.trim(), password);
    if (!s) { setBusy(false); setError("המייל או הסיסמה לא נכונים."); return false; }
    const verdict = await adminCheck(s.access);
    setBusy(false);
    if (verdict === "not-admin") {
      void adminSignOut(s.access);
      setError(NOT_ADMIN_MSG);
      return false;
    }
    if (verdict === "error") {
      void adminSignOut(s.access);
      setError(CHECK_FAILED_MSG);
      return false;
    }
    writeSession(mail.trim(), s.refresh);
    setToken(s.access);
    setEmail(mail.trim());
    return true;
  }, [setToken]);

  /**
   * Out here and at Supabase both.
   *
   * This used to clear the device and nothing else, which left the refresh
   * token valid on the server: anyone holding a copy of it could go on trading
   * it for access tokens after the owner had pressed "יציאה".
   *
   * The local clear happens whatever the server says. A logout that cannot
   * reach the network still has to let go of the device.
   */
  const signOut = useCallback(() => {
    const access = token;
    forgetSession();
    setToken("");
    if (access) void adminSignOut(access);
  }, [setToken, token]);

  return { token, email, setEmail, busy, error, setError, tried, signIn, signOut };
}
