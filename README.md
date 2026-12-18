<div align="center">

<img src="docs/logo.svg" width="72" height="72" alt="TicketDorm logo" />

# TicketDorm

**Maintenance requests for student housing**<br />
Residents report repairs, technicians track their work, and dorm staff manage rooms and assignments.

[![CI](https://github.com/Bookantna/ticketDorm/actions/workflows/ci.yml/badge.svg)](https://github.com/Bookantna/ticketDorm/actions/workflows/ci.yml)
![Java 21](https://img.shields.io/badge/Java-21-121311?logo=openjdk&logoColor=c8f04a)
![Spring Boot 4.2](https://img.shields.io/badge/Spring_Boot-4.2-121311?logo=springboot&logoColor=c8f04a)
![React 19](https://img.shields.io/badge/React-19-121311?logo=react&logoColor=c8f04a)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-121311?logo=typescript&logoColor=c8f04a)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-121311?logo=postgresql&logoColor=c8f04a)
![Tests](https://img.shields.io/badge/tests-62_backend_%2B_52_E2E-c8f04a?labelColor=121311)
[![License: MIT](https://img.shields.io/badge/license-MIT-c8f04a?labelColor=121311)](LICENSE)

[Quick start](#quick-start) · [Screenshots](#screenshots) · [Features](#features) · [Architecture](#architecture) · [API](#api) · [Testing](#testing) · [Deployment](#deployment)

<br />

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/landing-dark.png" />
  <img src="docs/screenshots/landing.png" alt="TicketDorm landing page with a resolved hot water request and its activity history" width="100%" />
</picture>

</div>

---

## Quick start

From the project root, use **JDK 21** and the included Maven wrapper. The first build downloads Maven, Node.js and the project dependencies.

```bash
./mvnw package
java -jar target/ticketdorm.jar
```

On Windows, use `.\mvnw.cmd package` for the first command.

Open [TicketDorm](http://localhost:8080) and choose a demo account on the sign-in page. The local H2 database resets on restart.

| Username | Password | Role | Try this |
| --- | --- | --- | --- |
| `maya` | `dorm1234` | Resident, Room 204 | Report a problem, comment, reopen a resolved request |
| `kai` | `dorm1234` | Technician | Claim an unassigned job, start it, resolve it with a note |
| `noor` | `dorm1234` | Dorm office | Assign work, add a room, rotate an invite code, add a teammate |

To try registration, select **Join your room** and enter `DEMO-0101` for Room 101.

**Try a repair from start to finish.** Sign in as Maya and report a leaking tap. Switch to Kai, claim the request and resolve it with a note. Sign back in as Maya to read the note or reopen the request.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/dashboard.png" alt="Dorm office dashboard with KPI tiles, 14-day chart and category breakdown" /></td>
    <td width="50%"><img src="docs/screenshots/dashboard-dark.png" alt="Technician dashboard in dark mode with their queue and unassigned work" /></td>
  </tr>
  <tr>
    <td><b>Dashboard.</b> Office staff can see active, urgent and unassigned requests.</td>
    <td><b>Dark mode.</b> Technicians see their queue alongside unclaimed work.</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/requests.png" alt="Requests list with search, status tabs and filter controls" /></td>
    <td><img src="docs/screenshots/board-dark.png" alt="Board view grouping requests into Open, In progress and Resolved columns" /></td>
  </tr>
  <tr>
    <td><b>Requests.</b> Search, status tabs and filters, all kept in the URL so views can be shared.</td>
    <td><b>Board view.</b> The same requests grouped by status.</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/request-detail.png" alt="Request detail page with actions, activity timeline, comment box and details sidebar" /></td>
    <td><img src="docs/screenshots/new-request.png" alt="New request form with category tiles, urgency options and room picker" /></td>
  </tr>
  <tr>
    <td><b>Request detail.</b> Only the actions you're allowed to take, the full history, and a comment box (<kbd>Ctrl</kbd>+<kbd>Enter</kbd> to send).</td>
    <td><b>Reporting.</b> Category tiles, plain-language urgency levels and the resident's room pre-selected.</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/rooms.png" alt="Room dialog showing invite code, New code button and residents" /></td>
    <td><img src="docs/screenshots/sign-in.png" alt="Sign-in page with one-click demo accounts" /></td>
  </tr>
  <tr>
    <td><b>Rooms.</b> Invite codes, residents, and one click to issue a new code.</td>
    <td><b>Sign in.</b> With one-click demo accounts when demo data is enabled.</td>
  </tr>
</table>

<details>
<summary><b>How it works on the landing page</b></summary>
<br />
<img src="docs/screenshots/landing-how.png" alt="Landing page section explaining the steps to join a room and track a repair" />
</details>

### On a phone

<p align="center">
  <img src="docs/screenshots/mobile-dashboard.png" alt="Resident dashboard showing two active repairs in Room 204" width="250" />
  &nbsp;
  <img src="docs/screenshots/mobile-detail.png" alt="Activity and comments on an urgent window lock repair" width="250" />
  &nbsp;
  <img src="docs/screenshots/mobile-menu.png" alt="Resident navigation drawer with Overview, Requests, Rooms and Settings" width="250" />
</p>

## Features

| Role | Capabilities |
| --- | --- |
| Resident | Join a room by invite code, report an issue with a category and priority, edit or cancel open reports, comment and reopen a repair. |
| Technician | Review assigned and unclaimed work, claim a request, start a repair, release a job or resolve it with a note. |
| Dorm office | Assign technicians, manage rooms and invite codes, add teammates and track urgent work, resolution times and 14-day activity. |

Use <kbd>/</kbd> to search the request list by title, description, room number or ticket ID. Filter the results or switch to the board to group them by status. Each request keeps a timeline of comments, assignments and status changes.

The interface supports light and dark themes, keyboard navigation and reduced motion. [Playwright tests](web/e2e/) cover desktop and mobile layouts.

## Architecture

Spring Boot serves the React app and REST API from one JAR on the same origin. Flyway manages the database schema.

```mermaid
flowchart LR
    B["Browser<br/>React SPA"] -- "HTTPS · HttpOnly session cookie<br/>+ X-XSRF-TOKEN on writes" --> S
    C["API client"] -- "Bearer token" --> S
    subgraph S["Spring Boot (single jar)"]
      direction TB
      F["Security filters<br/>JWT · CSRF · headers"] --> A["REST controllers<br/>/api/**"]
      A --> P["Services + TicketPolicy<br/>(authorization rules)"]
      P --> R["Spring Data JPA"]
      F -.-> W["Static SPA + fallback routing"]
    end
    R --> D[("PostgreSQL<br/>Flyway migrations")]
```

### Request lifecycle

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Open: resident reports
    Open --> InProgress: technician or office starts work
    Open --> Cancelled: reporter or office cancels
    InProgress --> Resolved: technician or office resolves
    InProgress --> Open: back to queue
    Resolved --> Open: reporter or office reopens
    Cancelled --> Open: office restores
    InProgress: In progress
```

[TicketPolicy](src/main/java/com/ticketdorm/ticket/TicketPolicy.java) checks each transition. Technicians can act on unassigned work and on requests they own. Only office staff can restore cancelled requests.

### Tech stack

| Layer | Technology |
| --- | --- |
| API | Java 21 · Spring Boot 4.2 · Spring Security 7 (OAuth2 resource server, HS256 JWT) · Spring Data JPA · Bean Validation |
| Data | PostgreSQL 17 in production · H2 (PostgreSQL mode) for development and tests · Flyway migrations |
| Docs | springdoc OpenAPI 3 · Swagger UI |
| Web | React 19 · TypeScript 5.9 · Vite 7 · Tailwind CSS 4 · TanStack Query 5 · React Router 7 · Motion · Phosphor Icons · Geist |
| Testing | JUnit 6 · MockMvc · Spring Security Test · Playwright · axe-core |
| Delivery | Multi-stage Docker image · Docker Compose · GitHub Actions |

### Project structure

```
ticketDorm/
├── src/main/java/com/ticketdorm/
│   ├── auth/       sign-in, registration, session cookie, CSRF-aware cookie filter, login throttling
│   ├── ticket/     tickets, comments, audit events, workflow policy, search specifications
│   ├── room/       rooms, memberships, invite codes
│   ├── user/       people and roles
│   ├── stats/      dashboard numbers
│   ├── common/     RFC 9457 problem responses, paging
│   └── config/     security, SPA routing, OpenAPI, demo data
├── src/main/resources/db/migration/   Flyway SQL migrations
├── src/test/java/                     API, policy and unit tests
├── web/
│   ├── src/routes/       pages (landing, auth, app/*)
│   ├── src/components/   UI kit, ticket components, chart
│   ├── src/lib/          API client, queries, auth, formatting, theme
│   └── e2e/              Playwright specs
├── Dockerfile
├── docker-compose.yml
└── .github/workflows/ci.yml
```

## Security

| Concern | How it's handled |
| --- | --- |
| Sessions | The web app uses an HttpOnly, SameSite=Lax cookie. Login and registration also return the signed JWT in the response body for API clients. |
| CSRF | Cookie-based writes require the `XSRF-TOKEN` cookie and matching `X-XSRF-TOKEN` header. Bearer requests are exempt. |
| Authorization | Residents can read their own reports and requests in rooms they belong to. Other ticket IDs return HTTP 404. The server checks permissions for each action. |
| Invite codes | Random, 8 characters from an unambiguous alphabet, and can be replaced at any time. |
| Passwords | Spring Security hashes passwords with bcrypt. The app limits failed attempts per username and IP pair and checks a dummy hash for unknown accounts. |
| Headers | Strict Content-Security-Policy, `frame-ancestors 'none'`, referrer policy, permissions policy. |
| Errors | RFC 9457 problem documents with a stable `code` field. Stack traces are never exposed. |

## API

Sign in to [TicketDorm](http://localhost:8080) before opening [Swagger UI](http://localhost:8080/api/docs) in the same browser. The [OpenAPI schema](http://localhost:8080/api/openapi) is available without signing in. Both are disabled by default in production.

| Method | Path | Access |
| --- | --- | --- |
| `GET` | `/api/meta` · `/api/csrf` | Public |
| `POST` | `/api/auth/login` · `/api/auth/register` · `/api/auth/logout` | Public |
| `GET` `PATCH` | `/api/auth/me` | Signed in |
| `POST` | `/api/auth/password` | Signed in |
| `GET` `POST` | `/api/tickets` | Signed in |
| `GET` `PATCH` | `/api/tickets/{id}` | Ticket policy |
| `DELETE` | `/api/tickets/{id}` | Office |
| `POST` | `/api/tickets/{id}/status` · `/api/tickets/{id}/assignee` · `/api/tickets/{id}/comments` | Ticket policy |
| `GET` | `/api/rooms` · `/api/rooms/{id}` | Room members and crew |
| `POST` | `/api/rooms` · `/api/rooms/{id}/invite-code` | Office |
| `PATCH` | `/api/rooms/{id}` | Office |
| `POST` | `/api/rooms/join` | Residents |
| `DELETE` | `/api/rooms/{id}/membership` | Room members |
| `GET` | `/api/users` | Technicians and office |
| `POST` | `/api/users` | Office |
| `GET` | `/api/stats/overview` | Signed in |

`GET /api/tickets` accepts `status`, `priority`, `category`, `roomId`, `assignee` (`me`, `unassigned` or an id), `mine`, `q` (text or `#id`), `sort` (`newest`, `oldest`, `updated`, `priority`), `page` and `size`.

<details>
<summary><b>Report a problem with a bearer token</b></summary>

Save the example as `report.mjs` and run `node report.mjs` with Node.js 22.12 or later. It creates a request in Maya's first demo room. Login requires a CSRF cookie and matching header. Subsequent requests can use the bearer token alone.

```js
const api = "http://localhost:8080/api";

async function post(path, body, headers) {
  const response = await fetch(api + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(await response.text());
  return response.json();
}

const csrf = await fetch(api + "/csrf");
const cookie = csrf.headers.getSetCookie().find(c => c.startsWith("XSRF-TOKEN="));
if (!cookie) throw new Error("Missing CSRF cookie");
const [pair] = cookie.split(";");
const { token, user } = await post("/auth/login", {
  username: "maya",
  password: "dorm1234",
}, {
  Cookie: pair,
  "X-XSRF-TOKEN": decodeURIComponent(pair.slice("XSRF-TOKEN=".length)),
});

const { ticket } = await post("/tickets", {
  roomId: user.rooms[0].id,
  title: "Shower runs cold",
  description: "Hot water lasts 30 seconds.",
  category: "PLUMBING",
  priority: "HIGH",
}, { Authorization: `Bearer ${token}` });

console.log(ticket.id, ticket.status);
```

A title shorter than three characters produces this validation error.

```json
{
  "type": "https://ticketdorm.app/problems/validation_failed",
  "title": "Bad Request",
  "status": 400,
  "detail": "Some fields need another look.",
  "code": "validation_failed",
  "errors": { "title": "Titles are 3 to 120 characters" }
}
```
</details>

Browser clients using the session cookie must send `X-XSRF-TOKEN` on writes. Call `GET /api/csrf` once to receive the cookie.

## Testing

| Suite | Scope | Count |
| --- | --- | --- |
| **Backend** (JUnit 6) | 44 API and integration tests using MockMvc, plus 18 unit tests for ticket permissions, statistics and invite codes | 62 tests |
| **End to end** (Playwright) | Chromium on desktop and an emulated Pixel 7, covering registration, the repair lifecycle, room privacy, assignment, filters, team management and settings | 52 tests |
| **Accessibility** (axe-core) | Serious and critical issues on the landing page, dashboard and list in both themes, plus sign-in, request detail, rooms and the mobile dashboard | Included in Playwright |

Run the backend suite from the project root.

```bash
./mvnw -Dskip.frontend=true test
```

For browser tests, install Node.js 22.12 or later and run these commands from the project root. Playwright starts the packaged application on port 8095 with a fresh demo database.

```bash
./mvnw package
cd web
npm ci
npx playwright install chromium
npm run e2e
```

Use `npm run e2e:ui` for the interactive runner. Set `E2E_BASE_URL` only for a disposable instance with demo data. The tests create, modify and delete records.

[GitHub Actions](.github/workflows/ci.yml) runs both suites on pull requests and pushes to `main`.

## Deployment

### Docker Compose

Copy [.env.example](.env.example) to `.env` and set `POSTGRES_PASSWORD` and `JWT_SECRET`. Generate the signing key once with `openssl rand -base64 48` and keep it across restarts.

```bash
docker compose up --build
```

Compose starts PostgreSQL 17 and TicketDorm with the `prod` profile. Flyway creates the schema on first boot. Compose supplies the database URL and credentials to the app.

> **First office account**
>
> An empty production database has no users. Provision the first `STAFF` account through your database administration process. The UI requires an existing office account to add teammates. Use `SEED_DEMO=true` only in isolated demos, since it exposes public demo credentials and disabling it leaves the seeded accounts in place.

### Standalone JAR

Build the JAR using [Quick start](#quick-start). Set the required variables below in the service environment, then start the app.

```bash
java -jar target/ticketdorm.jar --spring.profiles.active=prod
```

### Production configuration

| Variable | Required | Default | Description |
| --- | :---: | --- | --- |
| `DATABASE_URL` | ✓ | | JDBC URL, e.g. `jdbc:postgresql://db:5432/ticketdorm` |
| `DATABASE_USERNAME` | ✓ | | Database user |
| `DATABASE_PASSWORD` | ✓ | | Database password |
| `JWT_SECRET` | ✓ | | At least 32 random bytes. Changing it signs everyone out. |
| `COOKIE_SECURE` | | `true` | Keep `true` behind HTTPS |
| `SEED_DEMO` | | `false` | Load the demo building into an empty database |
| `API_DOCS_ENABLED` | | `false` | Serve Swagger UI at `/api/docs` |
| `PORT` | | `8080` | HTTP port |
| `DATABASE_POOL_SIZE` | | `10` | Connection pool size |

Health probes are at `/actuator/health/liveness` and `/actuator/health/readiness`. The app honours `X-Forwarded-*` headers, so it can sit behind a TLS-terminating proxy or load balancer.

## Development

For hot reload, run the API and the web client in separate terminals from the project root.

```bash
./mvnw spring-boot:run -Dskip.frontend=true     # API on :8080
cd web && npm ci && npm run dev                 # UI on :5173, proxies /api to :8080
```

Run `npm run typecheck` or `npm run build` from `web/` to validate the client.

## Known limitations

- Signing out clears the session cookie, but a copied token stays valid until it expires (12 hours). There is no server-side revocation list.
- Sign-in throttling is kept in memory, so it applies per instance. Use a shared store if you run several replicas.
- Notifications (email or push) aren't built yet. People see updates when they open the app.

## License

TicketDorm began as a university project for *Software Design Principles* (CP353002).

Released under the [MIT License](LICENSE).
