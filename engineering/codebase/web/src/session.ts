// Who is signed in, remembered per browser. Only the user's id is kept; the
// API looks up their name, so a change can't be signed with a typed name
// (PRD 01, R8). The sign-in screen that sets it comes with U4 of the
// 261118-app-structure spec. localStorage can be unavailable (a private
// window, blocked storage), so every access is wrapped and failures fall
// back to "nobody signed in".

const USER_ID_KEY: string = "signedInUserId";

export function savedUserId(): string {
  try {
    return localStorage.getItem(USER_ID_KEY) ?? "";
  } catch (error: unknown) {
    return "";
  }
}

export function saveUserId(userId: string): void {
  try {
    localStorage.setItem(USER_ID_KEY, userId);
  } catch (error: unknown) {
    // Storage unavailable: the sign-in lasts until the page reloads.
  }
}

export function forgetUserId(): void {
  try {
    localStorage.removeItem(USER_ID_KEY);
  } catch (error: unknown) {
    // Nothing to forget.
  }
}
