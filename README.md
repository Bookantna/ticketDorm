# TicketDorm

**Dorm repairs, handled.** Residents report a broken shower in thirty seconds, technicians claim and fix it, and the dorm office sees the whole building at a glance. Every step is visible to everyone who should see it, and to nobody who shouldn't.

TicketDorm started life as a university project for Software Design Principles (CP353002). Version 2 is a ground-up rebuild: a hardened Spring Boot API, a React front end, and automated tests at every layer.

---

## What it does

| Role | Can do |
| --- | --- |
| **Resident** | Join a room with its invite code, report problems, follow progress, comment, reopen if it's not actually fixed, cancel their own requests. Sees only their own rooms. |
| **Technician** | Browse every request, claim unassigned work, start and resolve it with a note, step off a job. |
| **Dorm office** (staff) | Everything above, plus assign work to a specific technician, add rooms, rotate invite codes, add teammates, delete requests. |

Also included: a dashboard with live numbers and a 14-day chart, search (including `#42`-style lookups), filters, list and board views, full activity history on every request, light and dark themes, and a layout that works on phones.

## Stack

- **API:** Java 21, Spring Boot 4.2, Spring Security 7, Spring Data JPA, Flyway, PostgreSQL (H2 in PostgreSQL mode for dev and tests), springdoc OpenAPI.
- **Web:** React 19, TypeScript, Vite 7, Tailwind CSS 4, TanStack Query, React Router 7, Motion, Phosphor icons, Geist type.
- **Tests:** JUnit 5 and MockMvc for the API (62 tests). Playwright with axe-core for end-to-end and accessibility (52 scenarios across desktop and mobile).

The React app compiles into the Spring Boot jar, so production is **one process, one origin**: no CORS, and cookies stay first-party.

```
src/main/java/com/ticketdorm
├── auth      login, register, session cookie, CSRF-aware cookie filter, login throttling
├── ticket    tickets, comments, audit events, workflow policy, search specifications
├── room      rooms, memberships, invite codes
├── user      people and roles
├── stats     dashboard numbers
├── common    RFC 9457 problem responses, paging
└── config    security, SPA routing, OpenAPI, demo data
web/
├── src       React app (routes/, components/, lib/)
└── e2e       Playwright specs
```

## Security model

- Sessions are signed JWTs (HS256) in an **HttpOnly, SameSite=Lax** cookie, so scripts never see the token. API clients can send the same token as a `Bearer` header instead.
- **CSRF protection** uses double-submit tokens (`XSRF-TOKEN` cookie, `X-XSRF-TOKEN` header) for cookie sessions. Bearer requests are exempt, because a browser can't forge that header.
- **Authorization is enforced on the server** for every action (`TicketPolicy`). Residents get a 404, not a 403, for requests outside their rooms, so the API doesn't reveal that they exist.
- Invite codes are random (8 characters from an unambiguous alphabet) and can be rotated at any time.
- Passwords are hashed with bcrypt. Sign-in failures are throttled per username and IP, and wrong usernames take as long as wrong passwords.
- A strict Content-Security-Policy, `frame-ancestors 'none'`, a referrer policy and a permissions policy are sent on every response.
- Errors are RFC 9457 problem documents with a stable `code` field, and never include stack traces.

## Run it locally

**You need:** JDK 21 or newer. Node is downloaded automatically by the Maven build.

```bash
./mvnw package            # builds the API and the web app into target/ticketdorm.jar
java -jar target/ticketdorm.jar
```

Open <http://localhost:8080>. Locally the app uses an in-memory database seeded with a demo building. Sign in with one click from the login page, or use:

| Username | Password | Role |
| --- | --- | --- |
| `maya` | `dorm1234` | Resident, Room 204 |
| `kai` | `dorm1234` | Technician |
| `noor` | `dorm1234` | Dorm office |

To try joining as a new resident, use invite code **DEMO-0101** (any demo room works: `DEMO0101` to `DEMO0304`).

### Front-end development with hot reload

```bash
./mvnw spring-boot:run -Dskip.frontend=true   # API on :8080
cd web && npm install && npm run dev          # UI on :5173, proxies /api to :8080
```

## Run in production

With Docker:

```bash
cp .env.example .env      # set JWT_SECRET and POSTGRES_PASSWORD
docker compose up --build
```

This starts PostgreSQL and the app with the `prod` profile. Flyway creates the schema on first boot.

Without Docker, run the jar with `SPRING_PROFILES_ACTIVE=prod` and these variables:

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `DATABASE_URL` | yes | | e.g. `jdbc:postgresql://db:5432/ticketdorm` |
| `DATABASE_USERNAME` / `DATABASE_PASSWORD` | yes | | |
| `JWT_SECRET` | yes | | 32+ random characters. Changing it signs everyone out. |
| `COOKIE_SECURE` | | `true` | Keep `true` behind HTTPS. |
| `SEED_DEMO` | | `false` | Loads the demo building into an empty database. |
| `API_DOCS_ENABLED` | | `false` | Serves Swagger UI at `/api/docs`. |
| `PORT` | | `8080` | |
| `DATABASE_POOL_SIZE` | | `10` | |

Health checks: `/actuator/health/liveness` and `/actuator/health/readiness`. The app honours `X-Forwarded-*` headers, so it can sit behind a TLS-terminating proxy.

## API

Interactive docs live at **`/api/docs`** (OpenAPI JSON at `/api/openapi`), enabled by default in development.

| Method | Path | Who |
| --- | --- | --- |
| `POST` | `/api/auth/login`, `/api/auth/register`, `/api/auth/logout` | anyone |
| `GET` `PATCH` | `/api/auth/me` | signed in |
| `POST` | `/api/auth/password` | signed in |
| `GET` `POST` | `/api/tickets` | signed in (filters: `status`, `priority`, `category`, `roomId`, `assignee=me\|unassigned\|{id}`, `mine`, `q`, `sort`, `page`, `size`) |
| `GET` `PATCH` `DELETE` | `/api/tickets/{id}` | per policy |
| `POST` | `/api/tickets/{id}/status`, `/assignee`, `/comments` | per policy |
| `GET` `POST` | `/api/rooms`, `/api/rooms/{id}`, `/api/rooms/join`, `/api/rooms/{id}/invite-code` | per role |
| `DELETE` | `/api/rooms/{id}/membership` | residents |
| `GET` `POST` | `/api/users` | crew / staff |
| `GET` | `/api/stats/overview` | signed in |

Writes with a session cookie need the `X-XSRF-TOKEN` header (fetch `/api/csrf` once to get the cookie). Bearer-token clients don't.

## Tests

```bash
./mvnw -Dskip.frontend=true test     # API: 62 tests (auth, tickets, rooms, people, stats, platform, policy)

./mvnw package                       # build the jar the browser tests run against
cd web && npm install
npx playwright install chromium
npm run e2e                          # 52 browser scenarios, desktop + mobile
```

The end-to-end suite starts the real jar on a fresh database and drives it as residents, technicians and the dorm office: joining with codes, the full report, claim, resolve and reopen loop, assignment, deletion, room privacy, search and filters, board view, rooms and code rotation, adding teammates, settings, theming, the mobile menu, and **axe accessibility checks in light and dark mode**. CI runs both suites on every push (`.github/workflows/ci.yml`).

## License

See [LICENSE](LICENSE).
