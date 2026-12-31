// Solo Marco's cloud: the Marco Supabase project, but only its solo_* tables and the solo-nudges function.
// Empty = no cloud yet: the app works fully on this phone, only nudges are off.
// The anon/publishable key is public by design; never put a service or secret key here.
export const CLOUD = {
  url: 'https://tuzpclofiakkoyxuteae.supabase.co',
  key: 'sb_publishable_ySLoZW8tMNbtflEjxf09qQ_UJjl1_qt',   // public by design (same as the Marco app)
};
export const FN = CLOUD.url ? `${CLOUD.url}/functions/v1/solo-nudges` : '';
export const FN_BACKUP = CLOUD.url ? `${CLOUD.url}/functions/v1/solo-backup` : '';
export const FN_ACCOUNT = CLOUD.url ? `${CLOUD.url}/functions/v1/solo-account` : '';
export const FN_CHAT = CLOUD.url ? `${CLOUD.url}/functions/v1/solo-chat` : '';
export const FN_FRIENDS = CLOUD.url ? `${CLOUD.url}/functions/v1/solo-friends` : '';
// Friends (src/friends.js). 'off' = nobody sees any of it. 'invite' = it opens on a phone once a friend's code, or the word RACE, is
// used there. 'all' = everybody; for that CONTACT must be filled in: where people write to about privacy and photos (privacy.html).
export const FRIENDS = 'invite';
export const CONTACT = '';
// Linking a real Marco (solo/PLAN-marco-mode.md). Off = nobody sees any of it and none of it runs. On at the switch (step 5).
export const LINK = true;
// Accounts (src/account.js, design/solo/account/BUILD.md): sign in with a name and a password, and a new phone gets everything back. 'off' = nobody sees
// any of it, and none of it loads or runs. On only after the steps in solo/README.md, Accounts.
export const ACCOUNTS = 'on';
// This version's number, the same as in sw.js (solo/tools/build.mjs fills both in). A phone with reminders on tells the cloud,
// so after a publish it can be checked that every phone really has it.
export const VERSION = '20261231051902';
