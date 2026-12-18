import { supabase } from '@/lib/supabase';
import { isGuestUserId } from '@/lib/guest';

// Cross-device sync for state that used to live only in
// localStorage (procedure completion checks, urgent/star marks,
// priority/hidden events, memo color/archive overlay).
//
// The server copy is one JSON blob per user in public.user_state
// (see supabase/migrations/create_user_state.sql). Callers keep
// writing localStorage immediately as before and additionally
// patch() the changed top-level keys here; patches are debounced
// and upserted. On flush the latest server blob is re-fetched and
// only the dirty keys are applied on top, so one device does not
// clobber unrelated keys another device changed meanwhile.
//
// If the table does not exist yet (migration not run) or any
// request fails, sync silently disables itself for the session
// and the app behaves exactly as the localStorage-only version.

export type UserState = Record<string, unknown>;

const DEBOUNCE_MS = 600;

class UserStateService {
  private userId: string | null = null;
  private cache: UserState = {};
  private dirtyKeys = new Set<string>();
  private loadPromise: Promise<UserState | null> | null = null;
  private loaded = false;
  private available = true;
  private timer: number | null = null;

  setUser(userId: string | null) {
    // Demo (guest) has no server row; localStorage only.
    const effectiveUserId = isGuestUserId(userId) ? null : userId;
    if (this.userId === effectiveUserId) return;
    this.userId = effectiveUserId;
    this.cache = {};
    this.dirtyKeys.clear();
    this.loadPromise = null;
    this.loaded = false;
    this.available = true;
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
  }

  /**
   * Fetch the server blob once per user. Resolves to the state
   * object, or null when there is no row yet / sync is
   * unavailable (table missing, offline, ...). Never rejects.
   */
  load(): Promise<UserState | null> {
    if (!this.userId) return Promise.resolve(null);
    if (this.loadPromise) return this.loadPromise;
    const userId = this.userId;
    this.loadPromise = (async () => {
      try {
        const { data, error } = await supabase
          .from('user_state')
          .select('state')
          .eq('user_id', userId)
          .maybeSingle();
        if (error) throw error;
        const state =
          data && typeof data.state === 'object' && data.state !== null
            ? (data.state as UserState)
            : null;
        // Keep any keys patched before the load finished; they
        // are newer than the server copy.
        const pending: UserState = {};
        for (const key of this.dirtyKeys) pending[key] = this.cache[key];
        this.cache = { ...(state ?? {}), ...pending };
        this.loaded = true;
        if (this.dirtyKeys.size > 0) this.scheduleFlush();
        return state;
      } catch (e) {
        // Table not created yet or request failed: local-only.
        console.warn('User state sync unavailable, using local only', e);
        this.available = false;
        this.loaded = true;
        return null;
      }
    })();
    return this.loadPromise;
  }

  /** Merge top-level keys and schedule a debounced upsert. */
  patch(partial: UserState) {
    if (!this.userId) return;
    for (const [key, value] of Object.entries(partial)) {
      this.cache[key] = value;
      this.dirtyKeys.add(key);
    }
    if (!this.loaded) {
      // Never write before the initial fetch resolves, or an
      // empty/partial state could overwrite the server copy.
      void this.load();
      return;
    }
    this.scheduleFlush();
  }

  private scheduleFlush() {
    if (!this.available || !this.userId) return;
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.timer = null;
      void this.flush();
    }, DEBOUNCE_MS);
  }

  private async flush() {
    if (!this.available || !this.userId || this.dirtyKeys.size === 0) return;
    const userId = this.userId;
    const dirty = Array.from(this.dirtyKeys);
    this.dirtyKeys.clear();
    try {
      // Re-fetch so unrelated keys changed on another device
      // since this session loaded are preserved.
      const { data, error } = await supabase
        .from('user_state')
        .select('state')
        .eq('user_id', userId)
        .maybeSingle();
      if (error) throw error;
      const latest =
        data && typeof data.state === 'object' && data.state !== null
          ? (data.state as UserState)
          : {};
      const merged: UserState = { ...latest };
      for (const key of dirty) merged[key] = this.cache[key];
      // Refresh cache with other devices' keys, keeping any
      // values patched while the fetch was in flight.
      const inFlight: UserState = {};
      for (const key of this.dirtyKeys) inFlight[key] = this.cache[key];
      this.cache = { ...merged, ...inFlight };

      const { error: upsertError } = await supabase
        .from('user_state')
        .upsert(
          {
            user_id: userId,
            state: merged,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        );
      if (upsertError) throw upsertError;
    } catch (e) {
      console.warn('User state sync failed, keeping local copy', e);
      this.available = false;
    }
  }
}

export const userStateService = new UserStateService();
