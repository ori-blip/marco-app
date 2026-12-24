// Marco's voice (design/solo/VOICE.md): a friend who roasts you but always has your back.
// Spicy by default, Nice in Settings. Never about body, weight or looks; every roast ends on your side.
// A rough "How was today?" turns the roasting off for the rest of the day (see app.js: soft()).

const L = {
  // Title in Marco's big line when a habit is up next. {n} = the habit's name.
  say: {
    // Titles stay one line (about 20 letters). The longer jokes live in toasts and nudges.
    // Funny AND clear which habit it is (Ori, 2026-12-18: "jokey but super funny").
    move: { spicy: ['I have no legs. You do.', 'I’m a ball. Your excuse?', 'Gym? Gym. GYM.', 'Your couch needs a break.', 'Move. I’ll hold your phone.'],
            nice: ['Wanna move? 10 min', 'A little movement?', '10 easy minutes?'] },
    off: { spicy: ['The memes will keep.', 'Phone down. I’m yawning.', 'Your phone is tired too.', 'Doomscroll? Tomorrow.'],
           nice: ['Phone down soon?', 'Time to wind down'] },
    read: { spicy: ['Pages won’t turn themselves.', 'Book > phone. Prove it.', 'Read. Sound smart later.'],
            nice: ['A few pages?', 'Story time?', 'Time to read?'] },
    water: { spicy: ['Hydrate or I cry.', 'Be a plant. Drink water.', 'Water. It’s free.'],
             nice: ['A glass of water?', 'Sip time?'] },
    any: { spicy: ['{n}. I’m watching.', '{n}? Do it for me.', '{n}. Do it. I dare you.'],
           nice: ['{n}? Just a bit', 'Time for {n}', '{n}, when ready'] },
  },
  done: { spicy: ['LET’S GOOOOOO', 'Who even ARE you?', 'Okay, show-off. Nice one.', 'Suspiciously productive. Nice.', 'I’m telling everyone.', 'Achievement unlocked: effort.'],
          nice: ['Yes! Nice one', 'Marco is so happy', 'Proud of you'] },
  all: { spicy: ['Clean sweep. Unbearable.', 'Perfect day. Framing it.', 'Nothing left. I’m bored.', 'Legend behaviour.'],
         nice: ['All done. Perfect day.', 'All done. Rest easy.'] },
  later: { spicy: ['Fair. I’ll be here.', 'Tomorrow-you is mad.', 'Bold strategy. Respect.', 'I’ll just wait. Forever.'],
           nice: ['Okay, later then', 'No rush. I’ll be back.'] },
  todo: { spicy: ['Look at you. Adulting.', 'Crossed off'], nice: ['Done. One less thing.', 'Crossed off'] },
  undo: { spicy: ['Undone. I saw nothing.'], nice: ['Undone'] },
  back: { spicy: ['Ah. The legend returns.', 'YOU’RE BACK. I didn’t cry.'], nice: ['Welcome back!', 'Missed you. Let’s go.'] },
  sleep: [  // answers 1 rough, 2 okay, 3 great
    { spicy: ['Rough night. Easy mode.'], nice: ['Rough night. Go easy.'] },
    { spicy: ['Okay night. We’ll take it.'], nice: ['Okay night. We’ll take it.'] },
    { spicy: ['Great sleep? Show-off.'], nice: ['Great sleep! Love that.'] },
  ],
  day: [
    { spicy: ['Sorry. I’m here.'], nice: ['Sorry. I’m here.'] },
    { spicy: ['Meh days count too.'], nice: ['Meh days count too.'] },
    { spicy: ['Good day? Called it.'], nice: ['Good day! Love that.'] },
  ],
  gut: { spicy: ['Noted. Thanks.'], nice: ['Noted. Thanks.'] },
};

const last = {};
// One line from a list, never the same one twice in a row.
function pick(key, list) {
  if (list.length < 2) return list[0];
  let i;
  do i = Math.floor(Math.random() * list.length); while (i === last[key]);
  last[key] = i;
  return list[i];
}
// A line that stays the same all day for one item (so the title doesn't jump around on every tap).
function steady(seed, list) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) | 0;
  return list[Math.abs(h) % list.length];
}

export function line(key, spicy, i) {
  const set = i == null ? L[key] : L[key][i];
  return pick(key + (i ?? ''), set[spicy ? 'spicy' : 'nice']);
}
// Which set of lines: the built-in Move / Screens off keep theirs until renamed (then h.voice = 'any').
// (Older saves kept this in h.kind; h.kind is now the habit's kind, do / by / no, and app.js moves the old value over.)
const VOICES = ['move', 'off', 'any'];
export const kind = h => (VOICES.includes(h.voice) ? h.voice : VOICES.includes(h.kind) ? h.kind : h.id === 'move' || h.id === 'off' ? h.id : 'any');
// For Marco's big line only (reminders keep kind()): a habit's name picks its own jokes.
const lineKind = h => kind(h) !== 'any' ? kind(h)
  : (/\b(read|book|pages?)\b/i.test(h.name) ? 'read' : /\b(water|hydrat)/i.test(h.name) ? 'water'
  : /\b(move|gym|run|walk|workout|exercise)\b/i.test(h.name) ? 'move' : /\b(screens?|phone)\b/i.test(h.name) ? 'off' : 'any');
// A habit with no joke set of its own ("{n}. Do it. I dare you."): app.js keeps those for `do` habits.
export const generic = h => lineKind(h) === 'any';
export function say(h, spicy, day) {
  const set = L.say[lineKind(h)][spicy ? 'spicy' : 'nice'];
  return steady(day + h.id, set).replace('{n}', h.name);
}

// ---------- habit-lock lines (design/solo/habit-lock-spec.md 2A-2E, build plan step 5) ----------
// Fixed words, the same in Spicy and Nice: misses and bad days always use the kind voice (2E), never a roast.
// Marco's big line stays about 28 characters (one line on the locked home); a longer candidate is dropped for a shorter one.
const MAX = 28;
const up1 = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const first = list => list.find(s => s && s.length <= MAX) ?? list[list.length - 1];
export const LOCK = {
  rep1: w => `Rep 1 ${w}.`,                                 // day 1: tonight / today / tomorrow / Monday
  miss1: w => `Missed one. ${up1(w)} counts.`,              // 1 miss: calm, the yellow subline stays
  slip1: 'One slip. Today’s clean.',                        // 1 miss of a `no` habit
  miss2: (w, t) => first([t && `Just ${t} ${w}.`, t && `Just ${t}.`, `Easy does it ${w}.`]),   // 2 in a row: the bad-day step, no count                   // 2 in a row: shrink the ask (3 in a row: nothing new)
  comeback: 'COMEBACK. The real skill.',                    // first done after a miss, once per miss (with the big burst)
  rough: t => first([t && `Go easy. Just ${t}.`, t && `Just ${t}.`, 'Go easy. Late still counts.']),                         // a low day rating or after 22:00, an open `by` habit
  late: t => `Late counts. ${t} tomorrow.`,                 // a `by` habit logged Late
  logged: spicy => (spicy ? 'Logged. I believe you.' : 'Logged'),   // "Last night?" Yes
  noted: 'Noted.',                                          // "Last night?" No after 3+ in a row, or no ask today
  quiet: 'All quiet. I’m here.',                            // only `by` / `no` habits open, nothing to push now
};
// The review's home items (spec 2F-2H, 6; build plan step 6). Fixed text; {n} = the short name ("Laptop shut").
// Lines over one row fall back to the shorter versions after them (app.js fit()); the first one is the spec's.
export const REV = {
  back: 'You’re back. New week starts now.',
  backShort: 'You’re back.', backSub: 'New week starts now.',
  fix: n => [`${n}: too big, not you.`, `${n}: too big.`, 'Too big, not you.'],
  week1: 'Week 1 too big? Not you.',
  fixed: 'Done. New plan, 2 fresh weeks.',
  kept: 'Kept. 2 fresh weeks.',
  setupSub: s => `${s}?`,
  shrinkSub: t => (t ? `Just ${t}?` : 'Just 2 minutes?'),
  moveUsual: t => `You usually do it around ${t}.`,
  moveLater: 'Try it an hour later?',
  moveBy: (t, b) => `${t} for now. Back to ${b} later.`,
  backupSub: t => `If late: just ${t}?`,
  pauseSub: 'Too much at once? No guilt.',
  // Proof in counts he can check against his own taps (the ratings' 1-3 scale is never shown as numbers).
  proof: (n, to) => (to === 'sleep' ? [`${n} nights: you sleep better.`, `${n}: you sleep better.`, `${n}: better sleep.`]
    : [`${n} days: you feel better.`, `${n}: you feel better.`, `${n}: better days.`]),
  proofSub: (w, a, b) => `${w}: ${a} of 10 vs ${b} of 10.`,
  growTiny: 'Easy now. Back to full?',
  growMove: (t, b) => `${t} is easy now. Back to ${b}?`,
  auto: n => [`${n}: autopilot yet?`, `${n}: autopilot?`, 'Autopilot yet?'],
  lock: 'It’s yours now.',
  // The comparison only while it's a win (Lally: 18-254 days); later locks get no "slower than most".
  lockSub: w => (w <= 8 ? `${w} weeks. Most take 2 months.` : `${w} weeks of reps. It stuck.`),
  work: (n, a, c) => [`${n}: ${a} of ${c}. Changing nothing.`, `${n}: ${a} of ${c}.`, `${a} of ${c}. Changing nothing.`],
  workSetup: (a, c) => `Since the setup: ${a} of ${c}.`,
  said: w => `You said: ${w}.`,
  slip: n => [`${n} slipped twice. Nudges back on.`, 'Slipped twice. Nudges back on.'],
};
export const shortName = h => bare(h?.name);
// A sub that names the habit, for a big line that doesn't ("Week 1 too big? Not you." / "Floss: just 2 minutes?").
const lc0 = s => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
// A name longer than the Add page allows (18, chat has no cap) is cut at a word, so the fix itself stays readable.
const clip18 = n => { if (n.length <= 18) return n; let o = ''; for (const w of n.split(/\s+/)) { if ((o ? o + ' ' + w : w).length > 18) break; o = o ? o + ' ' + w : w; } return o || n.slice(0, 18); };
export const named = (n, s) => `${clip18(n)}: ${lc0(String(s)).replace(/^just: /, 'just ').replace(/^(if late|since the setup|you said): /, '$1, ')}`;
// Laptop / work habits stop with a lid ("Lid at 8", "Lid down. Walk time."); the other stop habits get their own word.
const LID = /\b(laptop|claude|computer|work)\b/i;
const STOPW = [[LID, 'Lid'], [/\b(phone|scroll\w*|instagram|tiktok|social|youtube)\b/i, 'Phone down'], [/\bscreens?\b/i, 'Screens off'],
  [/\blights?\b/i, 'Lights out'], [/\b(bed|sleep)\b/i, 'Bed']];
// The name without its time ("Laptop shut by 8pm" → "Laptop shut").
const bare = n => String(n ?? '').replace(/\s*\b(by|before|till|until|at|after)\s*\d.*$/i, '').replace(/\s*\d{1,2}(:\d\d)?\s*[ap]\.?m\.?\s*$/i, '').trim() || String(n ?? '').trim();
// The ifThen's action, as short as it goes: "Mid-task: write first line, then shut" → "First line, shut".
const action = t => { const s = String(t ?? '').trim(); if (!s) return '';
  const a = (s.includes(':') ? s.slice(s.indexOf(':') + 1) : s).replace(/^\s*write\s+/i, '').replace(/\b(then|just)\s+/gi, '').replace(/[\s.!]+$/, '').trim();
  return up1(a); };
// Done with a swap: Marco rotates 3 lines (n = how many dones came before). Swap "Walk" on a laptop habit:
// "Lid down. Walk time." / "Shut. Go outside." / "Done. Walk’s yours."
export function swapLine(h, n = 0) {
  const s = String(h?.swap ?? '').trim(); if (!s) return null;
  const S1 = up1(s), lid = LID.test(h.name ?? ''), one = !/\s/.test(s);
  const set = [`${lid ? 'Lid down' : 'Done'}. ${S1} time.`, `${lid ? 'Shut' : 'Done'}. ${/^walk$/i.test(s) ? 'Go outside' : 'Now: ' + s.toLowerCase()}.`,
    one ? `Done. ${S1}’s yours.` : `Done. ${S1} next.`].filter(x => x.length <= MAX);
  return set.length ? set[((n % set.length) + set.length) % set.length] : null;
}
// The hour before the cue (2C): Marco's big line says what's next and the plan, never a lecture.
// kind = do / by / no; t = the time as "8" or "8:30"; when = "at 8" or the cue label ("after dinner").
export function cueLine(h, { kind, t, when }) {
  const act = action(h.ifThen), swap = String(h.swap ?? '').trim().toLowerCase();
  if (kind === 'no') return first([act && `Risky hour. ${act}.`, `${up1(bare(h.name))}: risky hour.`, 'Risky hour. Stay clean.'].filter(Boolean));
  if (kind === 'by') {
    const word = STOPW.find(([re]) => re.test(h.name ?? ''))?.[1], head = word ? `${word} at ${t}` : `${up1(bare(h.name))} by ${t}`;
    return first([act && `${head}. ${act}.`, swap && `${head}. Then: ${swap}.`, `${head}.`].filter(Boolean));
  }
  const name = up1(h.shrunk && h.tiny ? String(h.tiny).trim() : bare(h.name));
  return first([`${name} ${when}. Two minutes counts.`, `${name} ${when}.`]);
}
// The data health alert (spec 5d; build plan step 7): Marco's line + the one fix button. Fixed words, the waiting face.
export const HEALTH = {
  blind: ['I’m blind on your days.', 'Check in'],
  backup: ['Backup’s stuck.', 'Back up now'],
  blocked: ['My nudges can’t reach you.', 'How to fix'],
  nudge: ['My nudges can’t reach you.', 'Retry'],
  brain: ['My pattern brain hit a snag.', 'Retry'],
  howTo: 'Phone settings › Marco › Notifications on',   // How to fix: the one-line how-to, in the sub
  chat: 'Chat’s resting. Taps still work.',             // rule 5, only inside chat
  flat: (n, all) => (all ? `${n}: every day. Nothing to compare.` : `${n}: too few ticks to compare.`),   // rule 6, What's working
  backingUp: 'Backing up…', backedUp: 'Backed up. Safe.', backupFail: 'Still stuck. I’ll retry.',
  retrying: 'Trying again…', nudgeOk: 'Fixed. Nudges are back.', nudgeFail: 'Still stuck. Try later.',
  brainOk: 'Back on it.', brainFail: 'Still stuck. I’ll retry.',   // the sub already says "Your data is safe"
};
