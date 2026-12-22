<div align="center">

<img src="docs/images/banner.svg" alt="Tracewise: explainable release confidence for Jira, Confluence and Rovo" width="100%">

<br>

[![Atlassian Forge](https://img.shields.io/badge/Atlassian-Forge-0052CC?style=flat-square&logo=atlassian&logoColor=white)](https://developer.atlassian.com/platform/forge/)
![Codegeist 2026](https://img.shields.io/badge/Codegeist-2026-172B4D?style=flat-square)
![Jira](https://img.shields.io/badge/Jira-Cloud-0052CC?style=flat-square&logo=jira&logoColor=white)
![Confluence](https://img.shields.io/badge/Confluence-Cloud-172B4D?style=flat-square&logo=confluence&logoColor=white)
![Rovo](https://img.shields.io/badge/Rovo-agent%20%2B%20MCP-6554C0?style=flat-square)
![Node 24](https://img.shields.io/badge/Node.js-24-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![Tests](https://img.shields.io/badge/tests-node%3Atest%20passing-1F845A?style=flat-square)
![No external servers](https://img.shields.io/badge/data-stays%20in%20Atlassian-1F845A?style=flat-square)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

**A Jira, Confluence and Rovo app that tells you whether a release is safe to ship, shows exactly why,<br>and warns you when a work item breaks a decision your team already made.**

[Install and test](#install-and-test-in-5-minutes) · [How it works](#how-it-works) · [The score](#the-release-confidence-score) · [Security and privacy](#security-and-privacy) · [Limits](#measured-results-and-limits)

</div>

---

## Contents

1. [Why Tracewise](#why-tracewise)
2. [What it does](#what-it-does)
3. [Screenshots](#screenshots)
4. [Install and test in 5 minutes](#install-and-test-in-5-minutes)
5. [How it works](#how-it-works)
6. [The release confidence score](#the-release-confidence-score)
7. [Decision Memory](#decision-memory)
8. [Secret Sentinel](#secret-sentinel)
9. [Release Gate and delivery evidence](#release-gate-and-delivery-evidence)
10. [Rovo advisor and MCP server](#rovo-advisor-and-mcp-server)
11. [Security and privacy](#security-and-privacy)
12. [Data model](#data-model)
13. [Repository layout](#repository-layout)
14. [Develop and test](#develop-and-test)
15. [Measured results and limits](#measured-results-and-limits)
16. [License and contact](#license-and-contact)

---

## Why Tracewise

Every release team asks the same question: *is this ready?* The evidence is scattered. Decisions sit in Confluence pages nobody reopens. Work sits in Jira. A pull request is still open on an item marked Done. A key was pasted into a comment months ago.

Tracewise gathers that evidence into **one score from 0 to 100** and a verdict: **Ready**, **At risk** or **Blocked**. The score comes from plain, fixed rules, never from an AI guess, so every point taken off has a reason you can read and a work item you can open.

> **Design rule:** the score is deterministic and explainable. AI is used only to *ask* about the score (the Rovo advisor), never to *decide* it. A person confirms every decision conflict.

## What it does

| Feature | What it does | Where you see it |
|---|---|---|
| **Release confidence score** | Starts at 100, subtracts points for open findings, and returns a band with the reasons. | Overview tab, Release gate tab |
| **Decision Memory** (hero feature) | Reads decisions from Confluence pages and flags Jira work items that may contradict them. A person confirms, dismisses, amends or supersedes. | Decisions tab, TraceWise panel on a work item |
| **Secret Sentinel** | Finds leaked keys, tokens and connection strings in work items, comments and Confluence pages. Stores only a redacted preview. Opens a remediation work item. | Findings tab |
| **Release Gate** | Per-project rules: release notes linked, blocked links, overdue, empty release, required statuses, custom JQL rules, open pull requests. | Release gate tab, project settings |
| **Delivery evidence** | Reads pull requests linked to Done work items from the Teamwork Graph. A Done item with an open pull request is a High finding. | Release gate tab |
| **Rovo advisor and MCP server** | Ask "Is v1.0 safe to ship, and why?" in Rovo chat, or from any MCP client. Answers only from Tracewise results. | Rovo chat, external AI clients |

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/images/overview.png" alt="Overview: score, band and what holds the score down"><br><sub><b>Overview.</b> Score, band and what holds it down.</sub></td>
    <td width="50%"><img src="docs/images/decisions.png" alt="Decision Memory: decisions and possible conflicts"><br><sub><b>Decision Memory.</b> Active decisions and the work items that may contradict them.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/issue_panel.png" alt="TraceWise panel on a work item with Confirm, Dismiss, Amend and Supersede"><br><sub><b>Work item panel.</b> The decision, its rationale, and the four actions.</sub></td>
    <td width="50%"><img src="docs/images/findings.png" alt="Findings tab with a redacted secret and its remediation work item"><br><sub><b>Findings.</b> A critical secret, redacted, with its remediation work item.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/release_gate.png" alt="Release gate with a failing 'Done work is merged' check"><br><sub><b>Release gate.</b> Every check with its reason, and where the points went.</sub></td>
    <td width="50%"><img src="docs/images/rovo.png" alt="Rovo chat: Tracewise Release Advisor explaining a Blocked verdict"><br><sub><b>Rovo advisor.</b> A fresh score with every deduction explained.</sub></td>
  </tr>
</table>

## Install and test in 5 minutes

**[Install Tracewise][install-link]** (Jira and Confluence, Forge production).

You need a Jira and Confluence site where you are an admin. Installing needs an **organization admin** to approve access to the Atlassian Teamwork Graph, which Tracewise uses to read pull request state. Rovo is needed only for step 8; a free Forge demo site has it (`forge site provision`).

<details open>
<summary><b>Step 1 to 5: create the test data (about 3 minutes)</b></summary>

A fresh site is empty, so create this first.

1. In Jira, create a **Scrum** space (any name and key). Under **Releases**, create a version **v1.0** with a future release date. In the version's **Related work**, add a link to any Confluence page with the category **Release notes** (otherwise the gate reports "No release notes linked", which is correct).
2. In Confluence, create and publish a page titled **Decision: Use MySQL for the orders database**. Put a two-column table in it:

   | Decision | We will use MySQL for the orders database. |
   |---|---|
   | **Status** | Accepted |
   | **Scope** | Orders database |
   | **Rationale** | The team already runs MySQL and Forge SQL is MySQL-compatible. |
   | **Date** | 2026-12-01 |

   Plain sentences such as "We will use MySQL for the orders database." are also recognised. See [the decision template](#how-decisions-are-written).
3. Create and publish a second page, **Engineering team rules**, with one line each (the matcher ranks decisions against each other, so it needs about ten to work well):
   ```
   We will use Forge SQL for storing all app data.
   We will build the frontend with React and Atlaskit components.
   We will require code review before every merge.
   We will run automated tests before every release.
   We will release new versions only on weekdays.
   We will write all backend code in JavaScript.
   We will store no secrets in Jira issues.
   We will use semantic versioning for releases.
   We will keep every API response under two seconds.
   ```
4. In Jira, go to **Space settings → Apps → TraceWise** and click **Scan now**. Wait for "Done", click **Refresh**, and check "Decisions: 10 active".
5. Create three work items:
   - **Set up MongoDB for the orders database**, description `Switch the orders database to MongoDB.`, **Fix version v1.0**
   - **Fix login button color**
   - **Add API credentials to config**, description `AWS key: AKIAIOSFODNN7EXAMPLE` (AWS's published example key, not a real one)

</details>

<details open>
<summary><b>Step 6 to 10: test it</b></summary>

6. Open the space's **TraceWise** tab and wait a few minutes. **Overview** shows the score and **Blocked** (a critical secret always blocks). **Findings** shows the redacted secret, and **Decisions** shows the possible conflict.
7. Open the MongoDB work item. Show the **TraceWise** panel (click the TraceWise icon under the description, or use the **•••** menu and choose TraceWise). It shows the conflict with the MySQL decision. Click **Confirm conflict**, then open **Findings**: the finding now reads **confirmed (100)** and counts in full.
8. Open Rovo, choose **Tracewise Release Advisor**, and ask: `Is the next release safe to ship in <your space key>?` and then `What is blocking the release?`
9. Back in **Findings**, click **Confirm rotated** on the secret and watch the score recover. (Never click this on a real key until it is truly rotated.)
10. *(Optional, needs GitHub or Bitbucket linked to Jira, for example the free "GitHub for Atlassian" app.)* Create a work item, put it in a version and mark it **Done**. Open a pull request whose title contains the work item key and leave it open. In **Release gate**, run the gate: **Done work is merged** fails with a High finding. Merge the pull request, wait a minute, and run the gate again: the finding clears.

</details>

## How it works

Tracewise is a **Forge-only** app. It has no servers, no external hosts and no third-party services. Everything runs on Atlassian's infrastructure and is stored in your own Forge SQL database.

### Architecture

```mermaid
flowchart TB
  U["Jira and Confluence users"]
  R["Rovo chat"]
  X["External AI clients"]

  subgraph Forge["Atlassian Forge: no external servers"]
    direction TB
    subgraph Front["Request path"]
      UI["Custom UI in React"]
      RES["Resolvers"]
      ADV["Read-only advisor actions<br/>(4 tools, also served over MCP)"]
    end
    subgraph Back["Background path"]
      EV["Jira event trigger<br/>and hourly reconcile"]
      Q[("Queue")]
      CON["Ingest consumer"]
    end
    ENG["Pure engines<br/>decision match, secret sentinel,<br/>gate rules, score"]
    DB[("Forge SQL")]
  end

  API["Jira REST, Confluence REST,<br/>Teamwork Graph"]

  U --> UI --> RES --> ENG
  R --> ADV
  X --> ADV
  ADV --> ENG
  EV --> Q --> CON --> ENG
  ENG <--> DB
  RES -. "as the person" .-> API
  CON -. "as the app, rows re-checked per viewer" .-> API
```

Pure engines (score, decision matching, secret detection, gate rules) take plain data in and return plain data out. They do not call Jira or the database, which is why they are easy to test and why a score can always be reproduced.

### Ingest pipeline

```mermaid
flowchart TD
  A["Jira work item created or updated<br/>(event trigger)"] --> B["Record the event<br/>(deduplicated by event key)"]
  H["Hourly reconcile, or Scan now:<br/>finds Jira items and Confluence pages<br/>changed since the last clean run"] --> B
  B --> Q[("Queue: tracewise-ingest")]
  Q --> C["Consumer, up to 120 s per job"]
  C --> D{"Source type"}
  D -->|"Jira work item"| E["Read summary, description,<br/>comments, fix versions"]
  D -->|"Confluence page"| F["Read page body"]
  E --> G1["Decision Memory:<br/>match against active decisions"]
  E --> G2["Secret Sentinel:<br/>scan the text for credentials"]
  F --> H1["Extract decisions from<br/>the template table"]
  F --> G2
  G1 --> S[("Save findings<br/>and history")]
  G2 --> S
  H1 --> S
  S --> R["Re-check the item's releases<br/>and re-score the project"]
  R --> Z[("Save the score<br/>if it changed")]
```

Jira work items reach Tracewise through events and the hourly reconcile. Confluence pages reach it through the hourly reconcile or the **Scan now** button. Each run reads at most 400 items per source and moves its cursor forward only after a clean run, so a failure is retried on the next run.

## The release confidence score

<p align="center"><img src="docs/images/score-bands.svg" alt="Bands: below 50 Blocked, 50 to 79 At risk, 80 to 100 Ready, with two overrides" width="900"></p>

<p align="center"><img src="docs/images/deduction-weights.svg" alt="Points per severity, how confidence scales them, and caps per type" width="900"></p>

```mermaid
flowchart TD
  A["Open findings of a release<br/>(its own plus project-wide)"] --> B{"Evidence confidence"}
  B -->|"80 or more"| C["Counts 100%"]
  B -->|"40 to 79"| D["Counts 25%"]
  B -->|"below 40"| E["Counts 0%"]
  C --> F["Points by severity<br/>low 2, medium 5, high 10, critical 25"]
  D --> F
  F --> G["Apply the cap per type<br/>secret 60, decision 30, gate 40, other 30"]
  G --> H["Score = 100 minus total points"]
  H --> I{"Confirmed critical secret?"}
  I -->|"yes"| X["Blocked"]
  I -->|"no"| J{"Score"}
  J -->|"below 50"| X
  J -->|"50 to 79"| Y["At risk"]
  J -->|"80 or more"| K{"Confirmed High or Critical<br/>finding still open?"}
  K -->|"yes"| Y
  K -->|"no"| Z["Ready"]
```

All numbers live in one object, `DEFAULT_CONFIG` in [`src/score/engine.js`](src/score/engine.js).

**Worked example from the demo site.** Release `v1.0-ready` has two Done work items and linked release notes. Three open decision findings exist in the project: one confirmed (TRAC-13, High, full weight) and two unclear (TRAC-15 and TRAC-17, High, counted at 25%).

| Finding | Severity | Confidence | Points |
|---|---|---|---|
| TRAC-13 may contradict a decision | High (10) | confirmed, 100 | -10 |
| TRAC-15 may contradict a decision | High (10) | unclear, 60 | -2.5 |
| TRAC-17 may contradict a decision | High (10) | unclear, 60 | -2.5 |
| **Score** | | | **85** |

The score of 85 would normally be Ready, but a confirmed High finding is open, so the band is **At risk**. Add a leaked AWS key (critical, confirmed) and the band becomes **Blocked** with a score of 60, whatever else is true.

## Decision Memory

Decision Memory turns the choices your team already wrote down into something that watches new work.

### How decisions are written

Write a decision in a Confluence page as a **two-column table**, left column the label, right column the value. Labels are not case sensitive.

| Label | Required | Notes |
|---|---|---|
| **Decision** | yes | 5 to 1000 characters |
| **Status** | no | `Active`, `Accepted`, `Approved`, `Decided` or empty count as active. Anything else (Proposed, Rejected) raises nothing. |
| **Scope** | no | Words from it help matching |
| **Rationale** | no | Shown to the person reviewing a conflict |
| **Date** | no | `YYYY-MM-DD`. Recent decisions get a small boost. |

Plain sentences such as "We will use MySQL" or "We will not use MongoDB" are also extracted (15 to 1000 characters, up to 100 decisions per page).

### How a work item is matched

1. The work item's summary, description and comments become keywords. Small words and words shorter than three letters are ignored.
2. Each **active** decision is searched by its text, page title, title, scope and rationale. Superseded decisions never match.
3. The score is **BM25**, the ranking function used by search engines. Rare shared words count more, repeated words stop adding after a while, and long decisions are penalised a little.
4. Boosts multiply the score: same project, same scope, and recency (up to +20%, fading to nothing after a year).
5. A match needs at least one shared keyword and a BM25 score of at least **3.5**. The best three are kept.

A match starts as an **unclear** finding (confidence 60, counts 25%). It counts in full only after a person confirms it.

### What a person can do

```mermaid
stateDiagram-v2
  [*] --> Unclear: Decision match found
  state "Open, unclear (confidence 60, counts 25%)" as Unclear
  state "Open, confirmed (confidence 100, counts in full)" as Confirmed
  Unclear --> Confirmed: Confirm conflict
  Unclear --> Dismissed: Dismiss, with a reason
  Unclear --> Resolved: Amend the decision text
  Unclear --> Resolved: Supersede the decision
  Confirmed --> Dismissed: Dismiss, with a reason
  Confirmed --> Resolved: Amend or Supersede
  Dismissed --> [*]
  Resolved --> [*]
```

| Action | Effect |
|---|---|
| **Confirm conflict** | The finding counts in full (confidence 100). |
| **Dismiss** | Closes the finding. A reason is required and is stored. |
| **Amend** | Rewrites the decision text. The finding resolves. |
| **Supersede** | Marks the decision as replaced. It no longer matches. |

Every action is stored with the account that took it, in `decision_feedback` and `finding_events`. If a viewer cannot open the Confluence page, the decision text is hidden and the work item shows only that it "may conflict with a decision you do not have access to".

## Secret Sentinel

Finds leaked credentials in work item summaries, descriptions and comments, and in Confluence pages (including code macros, where people paste keys), **without ever storing the secret**.

| Detector | Severity | Confidence |
|---|---|---|
| AWS access key, GitHub token, Google API key, Slack token, Stripe live key, private key block | Critical | 90 |
| Connection string with a password (Postgres, MySQL, MongoDB, Redis and others) | Critical | 90 |
| JSON Web Token | High | 60 |
| Generic `api_key=...`, `secret=...`, `password=...` assignments with a high-entropy value | High | 60 |

- **Redacted by design.** Only a SHA-256 fingerprint and a preview such as `AKIA****MPLE` are kept. The real value is discarded in memory.
- **Placeholders are ignored.** Values such as `changeme`, `example` and `dummy` do not trigger the generic and connection-string detectors.
- **No duplicates.** The same secret in the same place is one finding, enforced by a unique key.
- **Removal is not safety.** Jira keeps history, so a finding closes only when a person clicks **Confirm rotated**. A confirmed critical secret forces the whole project to **Blocked**.
- **Pages count site-wide.** A secret found on a Confluence page is not tied to one project, so it counts against every project's releases.
- **Remediation.** Tracewise opens a work item labelled `tracewise` that names the owner and tells them to rotate the credential. Remediation items are excluded from the gate's own counts.
- **Allowlist.** A reviewer can allow a specific value or a source with a stored reason.

```mermaid
stateDiagram-v2
  [*] --> Open: Detector matches text
  state "Open (confidence 90, a confirmed critical secret blocks the release)" as Open
  Open --> Open: Remediation work item opened automatically
  Open --> Rotated: Confirm rotated
  Open --> Dismissed: Dismiss, or allow a value or source
  Rotated --> [*]
  Dismissed --> [*]
```

## Release Gate and delivery evidence

The Release Gate checks one version against a per-project policy and saves each failure as a finding, so the score and the gate always agree. It runs when a person opens the tab and refreshes in the background.

| Rule | Default | Fails when |
|---|---|---|
| Release notes linked | on | The version has no Related work link of category *Release notes*, or the Confluence page does not exist |
| No open blocking links | on | An unfinished work item is blocked by another unfinished one |
| Release date not passed | on | The release date has passed and the version is not released |
| Version has work items | on | The version is empty |
| Critical work item open | on | A Highest or Blocker item is not done. Forces **Blocked** |
| No open critical findings | on | A critical finding, for example a secret, is open |
| **Done work is merged** | on | A Done item has a pull request that is still open or draft (High), or only declined ones (Medium) |
| Required statuses | off | The policy lists statuses, and an item is in another one |
| Custom rules (up to 5) | none | A work item matches a JQL query you wrote. The JQL is validated when you save it |

### Delivery evidence from the Teamwork Graph

```mermaid
sequenceDiagram
  autonumber
  actor P as Person
  participant UI as Release gate tab
  participant R as Resolver
  participant J as Jira REST
  participant C as Confluence REST
  participant G as Teamwork Graph
  participant E as Gate rules and score engine
  participant D as Forge SQL
  P->>UI: Choose a version, run the gate
  UI->>R: runGate(project, version)
  R->>J: Version, work items, links, related work
  R->>C: Does each release-notes page exist?
  R->>G: State of pull requests for Done items (as the person)
  G-->>R: open, draft, merged, declined
  R->>E: Evaluate rules with the policy
  E-->>R: Checks and gate findings
  R->>D: Save findings (existing delivery findings kept if graph is unreadable)
  R->>E: Score the release
  E-->>R: Score, band, deductions
  R-->>UI: Result and history
  UI-->>P: Pass or fail rows, and where the points went
```

- Pull requests are read **as the person opening the gate**, so they see only what they may see.
- Only the work item key and the state (open, draft, merged, declined) are stored. Never titles, links or code.
- If the graph cannot be read, the gate says so and **keeps the earlier result** instead of passing the release. Findings clear only on positive evidence.
- Up to 40 Done work items are checked per run, in batches of 10, with one retry on a temporary error.

## Rovo advisor and MCP server

The **Tracewise Release Advisor** answers only from Tracewise results. It never invents a score, a finding or a link, and it applies the viewing person's permissions on every row.

| Tool | Answers |
|---|---|
| `tracewise-release-confidence` | The score, verdict and biggest deductions for a project or one version |
| `tracewise-open-findings` | The open findings of a project, worst first, optionally limited to one type |
| `tracewise-explain-deduction` | Why a specific finding took the points it did |
| `tracewise-check-work-item` | Whether a work item conflicts with a decision |

Try asking:

- *Is v1.0 safe to ship?*
- *What is blocking the release?*
- *Why did TRAC-13 take 10 points?*
- *Does TRAC-42 conflict with a team decision?*

The same four read-only tools are exposed as a **Forge MCP server** (`rovo:mcp`), so other AI clients can ask about release health. An organization admin must switch on external MCP access first. The advisor computes a fresh score on every question.

## Security and privacy

- **Forge only.** No servers, no external hosts, no third-party services. Data never leaves Atlassian.
- **Per-row access checks.** Tracewise reads as the app, then checks every row against the viewer's own permissions. If it cannot confirm access, it hides the row.
- **Pull requests are read as the person**, never as the app.
- **Secrets are never stored.** Only a fingerprint and a redacted preview.
- **Minimal writes.** The only thing Tracewise creates is a remediation work item labelled `tracewise`, when a finding needs one.
- **Logs hold no content.** Identifiers, counts and error messages only.
- **Cleanup on uninstall.** A pre-uninstall step deletes the app's stored records for the product being removed.

Full details: [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md).

<details>
<summary><b>Permissions requested and why</b></summary>

| Scope | Why |
|---|---|
| `read:jira-work` | Read work items, comments, links, statuses and versions to score releases and scan for secrets |
| `write:jira-work` | Create a remediation work item labelled `tracewise`, only on a finding |
| `read:jira-user` | Show who owns a finding (display names are fetched live, not stored) |
| `read:page:confluence` | Read decision pages |
| `read:confluence-content.summary` | List page titles and detect changes |
| `read:graph:issue:jira` | Teamwork Graph: find the work item a pull request belongs to |
| `read:graph:pull-request:external` | Teamwork Graph: read pull request state (open, draft, merged, declined) |
| `read:graph:deployment:external` | Declared for deployment evidence. Not read by the current version |

</details>

## Data model

Everything is stored in **Forge SQL** (MySQL), in your own installation. Migrations are in [`src/migrations.js`](src/migrations.js) and run automatically.

```mermaid
erDiagram
  DECISIONS ||--o{ DECISION_FEEDBACK : "verdicts on"
  FINDINGS ||--o{ FINDING_EVENTS : "history of"
  FINDINGS |o--o{ DECISION_FEEDBACK : "verdict for"
  DECISIONS |o--o| DECISIONS : "supersedes"
  FINDINGS }o..o| DECISIONS : "detail.decisionId"
  FINDINGS }o..o| RELEASE_ASSESSMENTS : "scored into"
  DECISIONS {
    char36 id PK
    varchar project_key
    varchar page_id
    varchar page_title
    int page_version
    varchar block_id
    text decision_text
    char64 content_hash
    varchar status
    char36 supersedes_id FK
    varchar title
    varchar scope
    text rationale
    datetime decided_at
  }
  FINDINGS {
    char36 id PK
    varchar project_key
    varchar release_id
    varchar type
    tinyint severity
    varchar status
    varchar source_type
    varchar source_id
    char64 fingerprint
    varchar title
    text detail
    varchar redacted_preview
    tinyint evidence_confidence
    varchar remediation_issue_key
    datetime first_seen_at
    datetime resolved_at
  }
  FINDING_EVENTS {
    char36 id PK
    char36 finding_id FK
    varchar event_type
    varchar from_status
    varchar to_status
    varchar actor_account_id
    varchar note
  }
  DECISION_FEEDBACK {
    char36 id PK
    char36 decision_id FK
    char36 finding_id FK
    varchar account_id
    varchar verdict
    varchar comment
  }
  RELEASE_ASSESSMENTS {
    char36 id PK
    varchar project_key
    varchar release_id
    int score
    varchar band
    varchar blocked_reason
    tinyint evidence_confidence
    int open_findings
    text breakdown
    datetime computed_at
  }
  PROJECT_RULES {
    char36 id PK
    varchar project_key
    varchar rule_key
    tinyint enabled
    text config
  }
  SECRET_ALLOWLIST {
    char36 id PK
    varchar scope
    varchar value
    varchar reason
    varchar created_by
  }
  SCAN_STATE {
    char36 id PK
    varchar project_key
    varchar scan_type
    varchar status
    int items_scanned
    varchar error_text
  }
  PROCESSED_EVENTS {
    varchar event_key PK
    varchar event_type
    datetime processed_at
  }
```

| Table | Holds |
|---|---|
| `decisions` | Decisions found on Confluence pages, with page, version and status |
| `findings` | Every finding: decision conflict, secret or gate. Release-specific, or project-wide when `release_id` is empty |
| `finding_events` | History of status changes and who made them |
| `decision_feedback` | A person's verdict on a conflict |
| `release_assessments` | Score history per release, with the full breakdown |
| `project_rules` | Release Gate policy per project |
| `secret_allowlist` | Values and sources a reviewer allowed |
| `scan_state` | Cursors and status of background scans |
| `processed_events` | Event keys already handled, so retries do not repeat work |

A finding refers to its decision through `detail.decisionId` rather than a foreign key, so deleting a decision never breaks a finding.

## Repository layout

```text
.
├── manifest.yml            Forge modules, scopes, scheduled triggers, Rovo agent and MCP
├── src/
│   ├── index.js            Resolvers called by the UI
│   ├── score/              Score engine (pure) and score storage
│   ├── decisions/          Extract, match (BM25), scan, actions, issue panel flags
│   ├── secrets/            Detectors, entropy checks, sentinel, remediation, allowlist
│   ├── gate/               Gate rules (pure), policy, runner, storage, Jira reads
│   ├── delivery/           Teamwork Graph queries and parsing for pull requests
│   ├── advisor/            The four read-only tools for Rovo and MCP
│   ├── ingest/             Event trigger, queue consumer, processors, hourly reconcile
│   ├── overview/           Rows, people lookup and access checks for the UI
│   ├── health/             Scan status and warnings shown on the Health card
│   └── migrations.js       Forge SQL schema
├── static/hello-world/     Custom UI (React): project page, issue panel, settings page
├── tests/                  node:test unit tests for the pure engines and glue
├── eval/                   Decision Memory measurement (data, script, results)
├── docs/                   Design notes (docs/imp.md) and images
├── PRIVACY.md
└── SECURITY.md
```

## Develop and test

Prerequisites: Node.js 24, the [Forge CLI](https://developer.atlassian.com/platform/forge/getting-started/) and a Jira and Confluence development site.

```powershell
npm install
cd static/hello-world; npm install; npm run build; cd ../..
node --test tests/*.test.js     # unit tests, no Forge needed
forge lint
forge deploy --environment development
forge install --product jira --site <your-site> --environment development
```

- Run `forge install --upgrade` after changing scopes or modules in `manifest.yml`.
- The custom UI must be built (`npm run build`) before every deploy.
- If the network drops with `socket hang up`, set `$env:NODE_OPTIONS="--dns-result-order=ipv4first"` and retry.

| Layer | Technology |
|---|---|
| Platform | Atlassian Forge, Node.js 24 (arm64, 256 MB) |
| Modules | Jira project page, issue panel, settings page; Rovo agent; `rovo:mcp`; async queue; scheduled triggers |
| UI | React, Atlassian design tokens, `@forge/bridge` |
| Storage | Forge SQL (MySQL) |
| Matching | BM25 keyword ranking |
| Tests | `node:test` |

## Measured results and limits

Decision matching was measured on 10 decisions and 40 labelled work items (25 related to a decision, 15 unrelated). Full tables are in [eval/RESULTS.md](eval/RESULTS.md).

| Setting | Precision | Recall | F1 |
|---|---|---|---|
| minOverlap 2, minScore 0 (old default) | 0.938 | 0.600 | 0.73 |
| minOverlap 1, minScore 0 | 0.676 | 1.000 | 0.81 |
| minOverlap 1, minScore 3.0 (best F1) | 0.857 | 0.960 | 0.91 |
| **minOverlap 1, minScore 3.5 (chosen)** | **0.852** | **0.920** | **0.89** |

The chosen threshold sits in the middle of a stable range (3.0 to 4.0) and away from the cliff at 4.5.

**Known limits, stated plainly:**

- The evaluation data is **synthetic** and the labels were written by the author. No real Jira history was used.
- The threshold is tuned for about 10 decisions. BM25 scores grow with the number of decisions, so re-measure on larger sets.
- There is **no AI verification step** yet. Forge's LLM API needs admin approval and has no free quota, so it was left out.
- Decisions on one Confluence page share the page title in scoring. One page with many decisions can hide matches. Use a neutral page title, or one decision per page.
- Decision conflicts and secrets count against **every release of the project**, not a single version.
- Tracewise's own remediation work items can occasionally be matched by a decision on generic words such as "store" or "service". Dismiss those findings.
- Delivery evidence uses the Teamwork Graph, which Atlassian lists as a Preview API. It sees only pull requests that Jira has linked (the work item key must be in the branch or pull request title) and only those the person opening the gate may see. It runs when a person opens the Release gate, not in the background.
- Each background run reads at most 400 items per source.

## License and contact

Released under the [MIT License](LICENSE).

Questions and bug reports: [GitHub issues](https://github.com/Kali-RampageGod/Tracewise/issues). Security reports: see [SECURITY.md](SECURITY.md).

Built for Atlassian Codegeist 2026 on Forge.

[install-link]:
https://developer.atlassian.com/console/install/4fda5f6c-9b6c-441f-9f85-fb23d8f84119?signature=AYABeLe6UAIV6TbPPZV6XQdY6OIAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBV%2F11C6GGj%2BVPlKdAeOH19QAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDG1tEZmHpm5VmO39VQIBEIA7OgPzFTKSqaHnV5gadyd9%2BNqvaonV1nce85GtwxVScV%2FAgLzBvv7QRDARKLN9ibTr8hRj2WIzPJvki1kAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgERwmBBSjVUFjALUZKB6uMTAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM1Nbx4iXCBmGK2s6CAgEQgDutNVw7NyQaUsdHDSWuuLxMd4UAnowxgPksQSdE4FyfMI%2Fg0b%2BkX6%2F0Iz%2B3wMsdvvwSnpT0fAxK0%2Bk31gAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAU7GHLmYYmKopMcrrZQuoJQAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAxufRX295geMLnRTJMCARCAO2cdqaoECZwRQ3dLWYBP1ftfuyAyShsxDJ9hhPNailktyLc%2BVT0hNQm2zba1w7T1skJh9%2FfwV4qML7zqAgAAAAAMAAAQAAAAAAAAAAAAAAAAAFdLVWR6GYIEowt9sGhwdr7%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLcsGMoqgdiHUWS2CVpWSyhu4lYtIqjY4Kokpy7M8NgAXGRoTALJbHLgot8MrWVR6aGg9Y%2FqIU5jcrKJ%2BHY5a4R%2BDY%3D&product=jira&product=confluence
