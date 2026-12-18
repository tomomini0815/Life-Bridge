// Demo (guest) login uses a fake user with this id and no real
// Supabase session (see AuthContext.signInAsGuest), so anything
// that needs the server — Gemini proxy (Verify JWT), push
// registration, row-level-security tables — cannot work for it.
// Keep the id in one place so every guard agrees on who is a guest.
export const GUEST_USER_ID = 'guest-user';

export function isGuestUserId(userId: string | null | undefined): boolean {
    return userId === GUEST_USER_ID;
}
