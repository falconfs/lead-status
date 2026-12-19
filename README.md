# Lead-Status

An OpenChamber extension that shows what your **lead sessions** are doing: progress per session, what is blocked, what waits for you, and which sessions just finished. It appears in three places:

- **Work Status** of a session: a short status view for the session you are in.
- **Extension panel** (flag icon in the extension rail): all lead sessions across your projects, as cards, a list or columns.
- **Sidebar marks**: a small flag next to each lead session, red when blocked, yellow when waiting for you, blue when running, a green check when it has just finished.

Everything is configurable in **Settings → Extensions → Lead-Status**.

> Status: early version (0.6.0). Tested with unit tests and against the OpenChamber extension schema. It has been checked in a browser preview with real data, but not yet with every combination of OpenChamber version and theme.

## What counts as a lead session

A session becomes a lead session as soon as it reports its state with the `lead_status` tool. Nothing else needs to be configured. The extension adds one instruction to every session that tells the agent when to call the tool.

Only **main sessions** may report. Subagent sessions (sessions with a parent) are refused by the tool and hidden in the panel.

As a fallback, a plan in Project Knowledge that has been sent to a session counts as that session's lead. Its todos give the progress. Todos starting with `[Du]` are shown as "waiting for you".

## Reporting: the `lead_status` tool

The extension ships an OpenCode plugin that adds one tool to the agents:

| Field | Type | Meaning |
|---|---|---|
| `title` | text | Short name of the work, e.g. "Example pilot". |
| `summary` | text, optional | One sentence on where things stand now. |
| `phases` | list | Each phase: `title`, `state` (`done`, `running`, `open`), `detail` (optional, max. 200 characters). |
| `waiting` | list of texts, optional | Things only the user can decide or do. |
| `blockers` | list of texts, optional | Problems that stop the work. |

Each call **replaces** the previous report of that session. The tool checks the input and answers with what to fix if it is invalid. The session is identified automatically, and the message it was called from is stored, so the panel can jump back to the question or blocker.

## Settings

The settings appear under **Settings → Extensions → Lead-Status**. Changes take effect immediately.

### Panel

| Setting | Options | Default |
|---|---|---|
| Panel: view | Cards, List, Columns by state | Cards |
| Panel: group by | State, Project, No groups | State |
| Panel: sort within groups | Last reported, Progress (least first), Alphabetical | Last reported |
| Panel: progress bar | Continuous, In segments, Off | Continuous |
| Panel: "Zur Session" button | With text, Icon only | With text |
| Panel: wrap long titles | on/off | off |
| Panel: expand blocked and waiting | on/off | off |
| Panel: only these projects | comma-separated names, empty = all | empty |
| Panel: content | 13 toggles (flag, session name, project name, count, percent, age, summary, waiting, blockers, phases, phase detail, open button, jump button) | all on except project name |

### Session (Work Status)

| Setting | Options | Default |
|---|---|---|
| Session: progress bar | Continuous, In segments, Off | Continuous |
| Session: content | 9 toggles (count, percent, age, summary, waiting, blockers, phases, phase detail, jump button) | all on |

### Grouping and order

Within the panel, groups are always shown in this order: **Blocked**, **Waiting for you**, **Newly finished**, **Running**, and at the end **Finished** (collapsed). The chosen sort only applies inside a group, so a blocked lead stays on top.

## Newly finished leads

A lead that reaches all phases `done` is marked **Newly finished** until you have looked at it. "Zur Session" and "Gesehen" count as looked at. Seen leads move into the collapsed **Finished** group. They are never hidden completely. A lead that reports again after you looked at it counts as new again.

The seen state is stored in the extension's data folder, so it is shared across devices that use the same OpenChamber server.

## Progress bar in segments

With "In Abschnitte geteilt", the progress bar shows one segment per phase:

- done: fully colored
- running: half colored
- open: gray

## Data and privacy

Everything stays on your machine, in the data folder OpenChamber provides for the extension:

- `leads/<session-id>.json`: the report of each session, with its time and the jump message.
- `seen.json`: the time each finished lead was last marked as seen.

Nothing is sent to any external server by the extension itself. The only network traffic is between OpenChamber and the extension's local service on `127.0.0.1`.

The panel reads your project list and session list (titles, project names, parent sessions) through OpenChamber. It reads Project Knowledge plans and todos only for the fallback described above.

## Requirements

- OpenChamber **2.10.2** or newer (`engines.openchamber` in `package.json`).
- For development: [Bun](https://bun.sh) and Node.js 20+.

## Install

1. Clone or download this repository.
2. Build the bundles (see Development).
3. In OpenChamber, open **Settings → Extensions**, add the folder, and allow the requested permissions.

The permissions shown at install:

- **Knowledge and sessions**: read projects, sessions and plans, open sessions.
- **Service**: a local process on `127.0.0.1` that stores the reports.
- **Sidebar marks**: small flags on sessions.
- **Plugin**: the `lead_status` tool runs inside OpenCode with your full access, as with any OpenCode plugin.

## Development

```sh
bun install            # or: npm install
bun run build          # builds panel, status view, service and plugin
bun run check          # openchamber-guest-check: validates the package
npm test               # unit tests (node --test)
```

Source layout:

| Path | Content |
|---|---|
| `plugin/source.js` | The `lead_status` tool and its checks |
| `service/server.js` | Local service: stores reports, builds the status view and marks |
| `panel/main.ts` | Panel: cards, list, columns, settings handling |
| `status/main.ts` | Work Status section of a session |
| `src/` | Pure logic (attention, grouping, settings, age, marks, storage) and rendering |
| `test/` | Unit tests |

Built files (`*.js` next to the sources in `panel/`, `status/`, `service/`, `plugin/index.js`) are committed, because OpenChamber installs without building.

## Troubleshooting

- **Panel is empty:** the panel shows the data folder it reads from when no lead is found. Check that this folder contains a `leads/` subfolder.
- **No "Zur Frage" button:** the session has not reported an open question or blocker with the current version yet.
- **A subagent appears:** the session list is read when the panel refreshes. Click Aktualisieren.
- **Icons look slightly different from the sidebar:** the extension draws its own flag icon. The sidebar uses OpenChamber's icon set.

## License

MIT. See [LICENSE](LICENSE).
