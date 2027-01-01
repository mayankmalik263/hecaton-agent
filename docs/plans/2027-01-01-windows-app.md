# Agent Fleet for Windows: decisions

Date: 2027-01-01. Status: the first version is built (`apps/desktop`).

Built: window, tray, notifications, one instance, one engine process, key, clean stop, idle stop. Different from the plan: no
installer (a Start menu entry is enough for one laptop), and the engine makes the Job Object. Open: shared helper, event
stream, warm sessions, Inbox.

Goal: Agent Fleet is a normal program on the user's Windows laptop, and it is as fast and efficient as possible.

## 1. The user's decisions

| Question | Answer |
|---|---|
| Who is it for | The user's own laptop. No setup for other people now |
| Names | Plain page names, and own names for the special features |
| Design | A new design from zero. The user chooses from proposals |
| Close the window | Agents continue. An icon stays near the clock. "Quit" stops everything |
| Order | v2.1 app and speed, v2.2 trust, v2.3 queue, undo and benchmark |

## 2. Names

The product keeps its name: **Agent Fleet**.

Pages: Home, Inbox, Runs, Chats, Projects, Schedules, Accounts, Usage, Settings.

| Own name | What it is | State |
|---|---|---|
| Formation | The live graph: the planner sends out agents in front of you | Exists |
| Flight Plan | The plan with agents, files, accounts and order. You approve it | Exists |
| Wingman | A blind review by a model from another company | Exists ("second opinion") |
| Guard | Agents edit only their own files. Changes to tests are blocked or shown | v2.2 |
| Receipt | Planned, done, tested, refused, cost. One page for each run | v2.2 |
| Night Shift | A queue of runs with hard stops. You read the receipts in the morning | v2.3 |
| Rewind | Undo a run with one click | v2.3 |

Inbox is new: one list for everything that waits for the user (plans, commands, account questions, finished runs).

## 3. What the research says

### 3.1 The field

Read in the projects' own pages on 2027-01-01:

| App | Windows app | Installer | Strong points |
|---|---|---|---|
| [Orca](https://github.com/stablyai/orca) (MIT, 228k stars) | Yes | 260 MB | Many agents, worktrees, account switch, phone app, schedules |
| [T3 Code](https://github.com/pingdotgg/t3code) (MIT, 119k stars) | Yes | 415 MB | Fast chat interface, phone app |
| [Agent Orchestrator](https://github.com/OrchestratorInc/agent-orchestrator) (Apache-2.0, 16k stars) | Yes | 212 MB | From task to merged pull request, repairs failed CI, phone app |
| [Vibe Kanban](https://github.com/BloopAI/vibe-kanban) (Apache-2.0, 29k stars) | Runs with `npx` | - | Its page says that it is sunsetting |

Conclusions:

- A Windows app, many accounts, worktrees and schedules are normal now. They do not make Agent Fleet special.
- We did not find a token budget, file ownership or a test guard on these pages. This is not proof that they are missing: we
  read the main pages and did a short search in the documents, and a rate limit stopped part of it.
- So Agent Fleet should win on trust: Flight Plan, Guard, Wingman and Receipt. See also
  `docs/research/2026-12-18-findings.md`.

### 3.2 The shell

| | Tauri 2 | Electron |
|---|---|---|
| Web engine | WebView2, already in Windows 11 | Own copy of Chromium |
| Size of the app | Small (published tests: 1 to 12 MB) | Large (the three Electron-size installers above: 212 to 415 MB) |
| Memory | Published tests disagree. Do not promise a gain | |
| Start | Published tests disagree. Measure our own app | |
| Our tools | Rust 1.97 and the Microsoft build tools are installed | Node is installed |

**Decision: Tauri 2** (2.13.1 is the current version). The reasons are size, the Rust part that we want later, and the
smaller package. Memory and start time are not proven reasons.

Facts from the Tauri documents: Next.js must use a static export; the notification plugin works only for an installed
app and needs Rust 1.94 or newer.

### 3.3 Our own measurements (this laptop, 2027-01-01)

| Measurement | Result |
|---|---|
| Dashboard as static files | Builds with no code change: 2.4 MB, 24 s build |
| API start | 1.7 s, 101 MB |
| API request | 5 to 6 ms |
| Approval helper, one Python process for each agent | 1.55 s to start, 110 MB |
| Agent session, helper for each agent | 4.46 s (small Haiku call) |
| Agent session, one shared helper | 2.70 s |
| Agent session, no helper | 2.08 s |
| First answer, cold session | 1.28 s |
| First answer, session started before it is needed | 0.72 s |
| Requests from the open dashboard | About 90 each minute, from the polling timers in the code |

## 4. Architecture

```
Agent Fleet.exe (Rust, Tauri)
  window, title bar, tray icon, notifications, one instance only
  starts the engine, checks its health, stops it
        |  127.0.0.1, free port, new secret key at each start
Engine (Python, one process)
  API + runner + chat worker + shared approval helper (MCP over HTTP)
  SQLite (WAL)
        |  one process for each agent session
claude / codex / agy / dsh   (the official tools, the user's sign-ins)
```

1. **The window opens at once.** The pages are files inside the app. They show the layout while the engine starts.
2. **One engine process.** Today the API and the runner are two processes, and the runner looks for work every 2 seconds.
   In one process a new run starts at once.
3. **One shared approval helper.** Each agent session gets its own secret key. The key tells the helper which agent and
   which run calls. The key works only for that session. Guard (v2.2) needs the same rule.
4. **One event stream** replaces the polling timers. The dashboard asks again only when something changed.
5. **Warm sessions.** When a Flight Plan is ready, the engine starts the sessions of the first stage. They send no prompt
   and use no tokens before the user approves. A change of the plan stops them.
6. **Clean stop.** The engine and its agents are in one Windows Job Object. When the app ends or crashes, Windows stops all
   of them. This also ends the problem of orphaned runners.
7. **Idle.** With the window closed and no work, the engine stops. The tray icon stays.
8. **Python stays** for the engine. A full Rust rewrite gives at most 19% on our test run and replaces 13,253 lines. Look
   at it again only when the targets below are not reached.
9. **Where things are.** v2.1 uses the Python environment and the data of the present folder `agent-fleet`. A package that
   works on other computers is a later step.
10. **Development** stays: `pnpm dev` works as before. The app and `pnpm dev` refuse to run on the same data at the same time.

Security: the API stays on 127.0.0.1, checks the Host header, and now also needs the key. Only the app's own origin is
allowed. The key is never in a URL that is logged, so the event stream uses `fetch` and not `EventSource`.

## 5. Speed targets

The test run `e64fabae` took 37.5 s without the plan review. 27 s of it are the models.

| Step | Calculated gain |
|---|---|
| Shared helper (2 sessions) | 3.5 s |
| One engine process, no waiting for the timer | 1 to 1.5 s |
| Warm session for the first stage | about 0.5 s |
| **Target** | **32 to 33 s, about 13% faster** |

Other targets, measured on this laptop before v2.1 is ready:

| What | Now | Target |
|---|---|---|
| Click the icon to a visible window | - | under 1 s |
| Click the icon to a usable app | - | under 3 s |
| Memory of the engine with 6 agents, without the agent tools | about 860 MB (API, runner, 6 helpers) | under 250 MB |
| Requests while nothing happens | about 90 each minute | under 5 each minute |

The value of 860 MB assumes that the runner needs about as much as the API. We did not measure the runner.

Larger gains come from the work, not from the code: more agents at the same time, the smallest model that can do the job,
no plan for a small task, and fewer failed runs. The benchmark in v2.3 must measure these.

## 6. Design

A new design from zero. The rules for each proposal:

- The Formation is the centre: the planner sends out agents live. It has motion, and it respects "reduced motion".
- The user sees at once: what works, what waits for me, what it costs.
- It is a desktop program: own title bar, keyboard first, works from 1000 x 700 pixels, dark and light.
- Text has a contrast of 4.5:1 or more. Colour is never the only signal.
- The logo (three chevrons in formation) stays.

Proposals: see section 9.

## 7. Versions

| Version | Content |
|---|---|
| v2.1 | Windows app, new design, Inbox, one engine, shared helper, event stream, warm sessions, notifications |
| v2.2 | Guard, Receipt |
| v2.3 | Night Shift, Rewind, benchmark against plain Claude Code |

## 8. Order of work for v2.1

1. Measure the start values again with a script that stays in the repository.
2. Shared helper with a key for each session. Test: one session cannot act for another.
3. API and runner in one process. Test: stop, crash and restart during a run.
4. Event stream instead of polling.
5. Tauri shell: start, health, tray, notifications, one instance, clean stop.
6. New design, page by page. Formation first.
7. Warm sessions.
8. Compare with the targets. Installer for this laptop.

Risks: React Flow in WebView2 with many agents (test it early), a stopped engine during an open approval (approvals must
survive a restart), and Windows notifications, which can be tested only with the installed app.

## 9. Design proposals

**Decision (user, 2027-01-01): none of these. The app copies the terminal screen of OpenFactory exactly** ("simple and technical").
It is built in `apps/web`, so the window shows it as it is. The proposals below stay for reference.

Nine designs, final concepts (user decision, 2027-01-01): https://claude.ai/artifact/AreKAMXqYNoanNfew5n86y (private).
Files: `docs/design/windows-app-3d/` (`PLAN.md` has the full plans, `designs/` has one file for each design, `older/` has the
eight earlier versions). Haiku and Luna agents did the research, ChatGPT (`gpt-6-astra`) wrote the concepts, Claude built all nine.

| Type | Design | Idea | Weak |
|---|---|---|---|
| 3D | Forge | Five presses shape one piece of metal into the Agent Fleet mark | A machine line looks serial |
| 3D | Vault | Five crooked frames. Each turns straight when its agent is done, then light comes through | Inner names are small |
| 3D, logos | Forum | The company marks stand in liquid metal. Work travels under the surface | Shows little detail of the work |
| 2D | Typeset | One page of giant words. The word of a working agent grows and fills | Very loud for a whole day |
| 2D | Selvedge | The team weaves one cloth, with each name woven in. A question is a hole | Old work takes much space |
| 2D, logos | Imprint | Company marks are magnets in a field of needles. 100 needles show a limit exactly | Light ground |
| 2D + 3D | Torque | A metal ribbon beside a timeline. Each agent puts in a twist | The ribbon is small on the Run screen |
| 2D + 3D | Strata | A white block. Each added line is one groove, each passed test is one stamp | The calmest look. A large change needs a rule |
| 2D + 3D, logos | Flywheel | A bronze turbine between the marks. Work runs as light through its blades | More than 6 agents need a second layout |

Each has Home, Run and Accounts, the sample run, and the question with Allow and Deny.
Measured on the Intel UHD graphics of this laptop at 1846 x 836 (headless Chromium): 60 frames per second on every screen.
Not measured: WebView2, 4K screens, battery use. The app needs three.js as a new package.
Logos: OpenAI and Anthropic do not allow changed marks, so the marks stay flat and in their own colours. Check the brand rules
of all four companies before a public release.

Not decided. The other pages follow after the choice.
