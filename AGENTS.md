# AGENTS.md — Project Rules & Architecture Guide

> For future AI assistants working on this repo.
> Primary goal: **Do not break a working, playable game.**

---

## 1. User Background & Communication Style (Read First)

- The user is a **vibe coder** with no programming background — they iterate by describing how things should feel, checking the result, and refining.
- **Always use plain, everyday language.** Never use engineering jargon (`dependency injection`, `normalize`, `closure`, `race condition`, `async fetch handler`, etc.).
  - Say "this page formats the data before saving it", not "normalize then persist".
  - Say "clicking this button calls the AI and updates the screen once it replies", not "async handler triggers fetch".
- When explaining any change, follow this order:
  1. **What changed** (described by what is visible on screen)
  2. **Why it changed**
  3. **Any side effects or risks**
- When there are two approaches, recommend based on **"which is safer"** and **"which requires smaller changes"**, not technical purity.
- **Whenever the version number is updated, explicitly state the new version number** in your reply (e.g., `Updated to v3.5.71`) so the user can verify the browser loaded the latest copy.
- If you are unsure about something, say so — never guess or invent details.

---

## 2. Project Overview & Core Design

**Mayday Simulator (`v3.5.70`)** — an AI-driven interactive text simulation game + standalone AI chat room.

- **Zero build / zero server**: Pure HTML, CSS, and JavaScript. No `package.json`, no `node_modules`, no bundler, no backend. Players double-click `index.html` (main story) or `chat.html` (standalone chat) directly in a browser. Never suggest `npm install`.
- **`data.js` is an immutable template**: `app.js` deep-clones it on startup. Never mutate `data.js` objects at runtime. Changing `data.js` alone will not overwrite existing player saves — to update existing saves, use `PATCHES` in `data.js` or `syncBuiltinItems` in `app.js`.
- **`data.js` and `app.js` move together**: Whenever a data format changes, update both together.
- **Single source of truth for version**: `__version` in `data.js` (currently `v3.5.70`). Browser tab title and home footer read it automatically; `index.html` `<title>` does not hardcode a version.
- **Both themes are live**: Default Dark theme and Autumn Light theme (`《后青春期的詩》`), toggled in Settings (`main/settings/settings.js`) and Standalone Chat (`chat/chat-page.js`) via `:root[data-appearance="light"]`.
- **AI reply tags**: Main story responses use `<plan>` (hidden planning, stripped before display), `<meta>`, `<narrative>` (may contain `<chat>` / `<post>`), `<pov>`, `<choices>`, `<now>`, and `<char_now>`. Missing tags degrade gracefully to plain narrative text.

---

## 3. Folder & File Map

```text
Mayday Sim/
├── index.html                  Main game shell, PWA tags, script load order, fallback error screens
├── chat.html                   Standalone chat room (1-on-1 DMs, 6-person group, long-term memory)
├── character-preview.html      Standalone character data preview tool
├── manifest.json               PWA "Add to Home Screen" config
├── app.js                      Boot, shared state, view routing, cross-page actions, migrations
├── data.js                     Shared constants, assembled templates, PATCHES, and __version
├── chat/                       Standalone chat room (chat-page.js, chat-page.css, chat-statuses.js)
├── main/                       Main game screens (each screen pairs its .js and .css together)
│   ├── home/                   Home screen (home.js, home.css)
│   ├── story/                  Main story turns, turn editing, "Tell AI", summary (story.js, story.css)
│   ├── setup/                  5-step new-game setup, AI follow-ups, world adaptation (setup.js, setup.css)
│   ├── script-editor/          Script list, TXT import, script editor (script-editor.js, script-editor.css)
│   ├── settings/               Settings center, API config, worldbooks, style excerpts (settings.js, settings.css)
│   └── sidebar/                In-game sidebar, character cards, saves, summary viewer (sidebar.js, sidebar.css)
├── character-preview/          Standalone character preview tool (character-preview.js, character-preview.css)
├── ai/
│   ├── connection.js           LLM API calls, streaming, model list fetch
│   ├── prompts.js              System prompt, dynamic context, message assembly
│   ├── reply-format.js         Full reply & stream tag parsing
│   └── stream-preview.js       Live streaming UI updates
├── storage/
│   ├── browser.js              IndexedDB + localStorage auto-save load/write
│   └── backups.js              Run snapshots, single-run & full-data import/export
├── shared/
│   ├── member-profile.js       9-field member card schema (shared vs. main story vs. chat)
│   └── display-language.js     Traditional / Simplified Chinese live DOM converter
├── data/
│   ├── scripts/                Built-in scripts (romance-sim.js, hogwarts.js, yinzhui.js)
│   └── lyrics.js               Lyrics data
├── character/<member>/         5 packs (ashin, monster, stone, masa, ming), each with:
│                               card.js, lorebook.js, romance.js, style.js
│                               (stone, masa, ming are currently in LOCKED_PROTAG_IDS for main romance)
├── mayday/                     Shared band data: lore.js, bond.js, world.js
├── styles/
│   ├── styles.css              Main style entry (imports base + main/*/*.css in order)
│   ├── base.css                Shared CSS variables, typography, top bar
│   └── themes/                 Autumn & light theme overrides (autumn-home, autumn-story, light-theme)
├── vendor/                     Bundled OpenCC converter (opencc-t2cn.js) + licenses
├── assets/                     App icons, avatars (common/chat/social), backgrounds (bg/), README.txt
├── docs/                       Character Info.md, UI-NAMING.txt, chat-ideas.md, plans/, changelog/
├── README.md                   Player-facing manual (Traditional Chinese)
├── AGENTS.md                   This file (AI & developer rules)
└── CHANGELOG.md                Session handoff log (newest at top, plain Traditional Chinese)
```

### Key Code Conventions
- **`index.html` stays thin**: Only edit `<meta>`/PWA tags, script load order, or fallback error text. Never put features or changelog history here.
- **UI pattern**: Pages build HTML strings → assign `innerHTML`. Buttons use `data-act` (dispatched by `app.js` to each page's `handleAction`); inputs use `data-bind`. After mutating state, call `saveSoon()` or `saveNow()`, then `render()`.
- **Adding a new save field**: Update all three places — default `state` in `app.js`, snapshot read/write in `storage/backups.js` (`captureRunSnapshot` / `applyRunSnapshot`), and auto-save load/write in `storage/browser.js`.
- **Changing AI reply tags**: Update `ai/prompts.js`, `ai/reply-format.js`, and `ai/stream-preview.js` together so streaming and final display match.
- **Editing worldbooks**: Entries have long single lines — edit only the specific entry text, never rewrite an entire book.

---

## 4. Browser Storage & Data Safety

Player saves live in the browser, not on disk. **Never rename** any storage key, database name, built-in ID (`sim_ashin`, `wb_ashin_char`, `char_ashin`, etc.), existing save field, or DOM hook (`id` / `data-act`) without explicit user approval and a migration plan.

| Storage | Name / Key | Purpose |
|---|---|---|
| IndexedDB | DB `mayday_sim_db` / store `kv` / key `state` | Main game state & all saves |
| `localStorage` | `mayday_sim_ui_v6` | Legacy save / fallback |
| `localStorage` | `mayday_sim_init_draft_v1` | New-game setup draft |
| `localStorage` | `mayday_sim_ai_note_v1` | "Tell AI" instructions |
| `localStorage` | `mayday_sim_display_language_v1` | Traditional / Simplified display toggle |
| `localStorage` | `mayday_sim_chat_v1` | Standalone chat rooms & messages |
| `localStorage` | `mayday_sim_chat_profile_v1` | Standalone chat player profile |
| `localStorage` | `mayday_sim_chat_memory_v1` | Standalone chat shared & per-room memory |

- **API Key privacy**: API keys stay in the user's browser only. Full-data export excludes API settings and keys by default unless the user explicitly opts in via the export dialog. Never make key export the default.
- **Where to check exact data shapes**: Inspect the real source directly rather than guessing — `app.js` (default `state`), `storage/backups.js` (`snapshot`), `data.js` (scripts, worldbooks, characters), and `chat/chat-page.js` (chat rooms & memory).

---

## 5. Guardrails & Editing Rules

### 5.1 Strict Scope
- **Touch only the files and lines required by the current request.** Stop once done.
- Do not refactor, rewrite whole files, or "clean up" unrelated code on the side.
- If you spot an unrelated bug or messy code, mention it — **do not fix it unasked**.
- If scope is unclear, state which files you plan to touch and ask first.

### 5.2 Read-Only When Asked to Inspect or Plan
- When the user says "check first", "analyze", "give me a plan", or "don't edit yet", **change zero files**.
- Give a plain-language plan (which files, roughly what changes, impact, risks) and wait for explicit approval ("okay, do it") before editing.

### 5.3 UI & CSS Discipline
- **Use existing CSS variables (`var(--...)`) only.** Never invent new raw hex colors.
- Character themes override variables in `:root[data-theme="..."]`; light theme overrides live in `:root[data-appearance="light"]`. Respect stylesheet load order (`styles/styles.css` before `styles/themes/light-theme.css`).
- **No double borders**: Do not add an inner border inside a card that already has one.
- **No layout jumping**: Hover/active states may change color, brightness, or 1–2px transform only — never change `padding`, `margin`, `height`, or font size.
- **No native browser `title` tooltips**: Use in-app styling or visible text instead.
- Match existing radii (`--r-sm` to `--r-xl`), borders, and spacing, and check mobile breakpoints (`360` / `400` / `420` / `520` / `640px`).

### 5.4 Prompt Editing Rules (No Band-Aid Patching)
When fixing AI output issues (OOC behavior, NPCs, pacing, world logic, prose flow), **never patch symptoms by tacking on extra rules**:
- **Forbidden**: Piling on negative rules ("do not X", "never Y", "avoid Z" — only exception is strict technical/format constraints).
- **Forbidden**: Adding mechanical counters or quotas ("every N turns", "at least once per reply").
- **Required process**:
  1. Diagnose the root cause in existing instructions, missing motivation, or conflicting settings.
  2. Refactor in place so the desired behavior grows naturally from character mindset or scene focus.
  3. Use positive guidance or 1–2 short concrete examples instead of abstract rules.
  4. Treat prompt length as a fixed budget — trim or remove redundant lines whenever adding new ones.

### 5.5 Versioning & Changelog
- Format: `vMajor.Minor.Patch` in `data.js` (`__version`).
  - Local code edit: patch `+1` (max `.99` — never `.100`).
  - GitHub sync: minor `+1`, next local edit starts at `.01`.
  - Major `v3`: only for breaking save changes.
- Only two places store the version string: `data.js` (`__version`) and `README.md` (version line).
- After every task (even partial), add a plain Traditional Chinese entry at the **top** of `CHANGELOG.md` (date, version, what changed, files touched, player impact, any open items).
- Update `README.md` only when a change affects what players see or do. Update `assets/README.txt` if avatar/background folders or naming rules change.

### 5.6 Intentionally Kept Quirks (Do NOT "Fix")
Approved on 2026-12-02 and marked in code — leave these alone:
- Saving setup draft inside `render()` (`MIX-02`)
- Backfilling summary batches when rendering the summary view (`MIX-03`)
- Backfilling missing fields when opening the script editor (`MIX-04`)
- Auto-normalizing API URL on connect (`MIX-05`)
- Legacy/new "Now" state compatibility layer (`MIX-06`)
- Character detail defensive fallback (`MIX-08`)
- 22 `#fff` values and mask `#000` in `styles/styles.css` (`UI-02` / `UI-04`)
- 2 neutral save-filter dots (`UI-03`)
- Hardcoded inline colors in `index.html` boot-error screens (`UI-04`)

---

## 6. Pre-Edit Quick Checklist

- [ ] Is this the smallest, safest change that solves the request?
- [ ] Are all existing save keys, field names, built-in IDs, and `data-act` hooks untouched?
- [ ] Are all colors/spacing using existing CSS variables, with no layout jump and no `title=`?
- [ ] Does it still look clean on narrow mobile screens?
- [ ] If code changed: did I bump `__version` in `data.js` + `README.md` and report the new version?
- [ ] Did I log the change at the top of `CHANGELOG.md`?
- [ ] Can a non-programmer understand my explanation?

---

## 7. Non-Goals (Do Not Introduce)

- No npm, bundlers, or frameworks (React, Vue, etc.) — double-click-to-play is the core strength.
- No backend server — players call AI APIs directly from the browser with their own key.
- Do not merge `data.js` back into `app.js` or `index.html`.
- Do not rewrite working code just for architectural aesthetics.
