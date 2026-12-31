/* public.js - Settings that are NOT secret, so they can live in GitHub and the whole team gets them.
   Google OAuth "Client ID" is public (every visitor's browser sees it). The Client SECRET is not used here
   and must never be written in any file. A value in server/.env (GOOGLE_CLIENT_ID) still wins over this one. */
export const PUBLIC_GOOGLE_CLIENT_ID = "324379366052-rmnp5rriahrn6cect0fbsnb550etntpd.apps.googleusercontent.com";   // e.g. "324379366052-xxxxxxxx.apps.googleusercontent.com"
