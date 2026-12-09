# TraceBack AI — The Autonomous Lost & Found Detective

**Tagline:** *Lost something? Let AI investigate.*  
**Event:** PromptWars × NIAT–Aurora

## Official Problem Statement

> Develop an AI-powered Lost & Found platform that intelligently matches lost and found items using images, descriptions, timestamps, and locations. The system should autonomously identify potential matches, verify ownership through relevant questions, notify users, and facilitate item recovery through an agentic workflow.

## Proposed Solution

**TraceBack AI** is not a passive lost-and-found listing board. It is an autonomous multi-agent investigation platform where seven specialized AI & deterministic detective agents analyze multimodal evidence, score matches transparently, conduct blind ownership verification against confidential finder details, and coordinate cryptographically secured public handovers.

## Key Features

- **3D Interactive Hero (TRACE):** Procedural React Three Fiber detective robot (`TRACE`) surrounded by floating holographic items (backpack, wallet, phone, keys, watch), with mouse-responsive parallax and an automatic SVG/CSS fallback when WebGL is unavailable or reduced motion is enabled.
- **Multimodal Lost & Found Intake:** Drag-and-drop image upload with browser-side compression, server-side magic-byte verification, Gemini Vision attribute extraction, user-editable fields, and English / Telugu / Hindi (`en` / `te` / `hi`) support.
- **Confidential Evidence Separation:** Finder `privateDetails` are isolated on the backend and never exposed to claimants or public list endpoints.
- **7-Agent Autonomous Investigation Pipeline:** Vision Detective, Semantic Detective, Location & Timeline Agent, Matching Detective, Ownership Verifier, Recovery Coordinator, and Supervisor Agent.
- **Signature Feature — Live AI Investigation Room:** Side-by-side item inspection, animated evidence connections, clickable Evidence Nodes, weighted score breakdown with missing-evidence redistribution, real agent execution timeline, and live verification/handover console.
- **Secure Recovery:** Single-use, 60-minute expiring, SHA-256 hashed handover codes (`TB-XXXX-XXXX`) requiring authorized finder or administrator confirmation.
- **Dashboards & Innovation:** Real-database user dashboard, Administrator audit console, Spatial Lost & Found Map with Lost-Item Heatmap toggle, and deterministic QR Recovery Tags.

## Target Users

- **Item Owners:** Students, commuters, and citizens reporting lost belongings and verifying ownership safely.
- **Item Finders & Campus Desks:** Good Samaritans, library staff, and campus security logging found items without exposing sensitive evidence.
- **Administrators:** Security officers auditing suspicious claims, disputes, and agent execution logs.

## Technology Stack

- **Frontend:** React 18, TypeScript (strict), Vite, Tailwind CSS, Framer Motion, React Three Fiber, Three.js, Lucide Icons, Firebase Web SDK
- **Backend:** Node.js 20, Express.js, TypeScript (strict), Zod, Helmet, Express Rate Limit, Compression
- **Google Cloud & AI Services:** Gemini API (`@google/genai`), Cloud Firestore (`firebase-admin`), Firebase Authentication, Google Secret Manager (`@google-cloud/secret-manager`), Google Cloud Run
- **Testing & CI:** Vitest, Supertest, ESLint, GitHub Actions

## Architecture Diagram

```mermaid
flowchart LR
  User["User Browser (React + R3F + Firebase Auth)"] -->|"HTTPS / REST + Bearer Token"| API["Express API Gateway (Helmet + Rate Limit + Zod)"]
  API -->|"Token Verify"| FBAuth["Firebase Authentication"]
  API -->|"Runtime Secrets"| SecretMgr["Google Secret Manager"]
  API -->|"Orchestration"| Sup["Supervisor Agent"]
  Sup --> Vis["Vision Detective (Gemini Multimodal)"]
  Sup --> Sem["Semantic Detective (Gemini + Synonyms)"]
  Sup --> Geo["Location & Timeline Agent (Haversine + Temporal)"]
  Vis --> Match["Matching Detective (40/30/20/10 + Redistribution)"]
  Sem --> Match
  Geo --> Match
  Match -->|"Persistence"| FS["Cloud Firestore"]
  Sup --> Ver["Ownership Verification Agent (Blind Private Evidence)"]
  Ver --> Rec["Recovery Coordinator (Single-Use Handover Code)"]
```

## AI Agent Workflow & Matching Algorithm

1. **Candidate Pre-Filtering (`isCompatibleCandidate`)**: Filters by category, excludes recovered/closed reports, checks 90-day compatibility window, and isolates demo data (`isDemo`).
2. **Weighted Scoring Formula**:
   `Match Score = Image × 0.40 + Description × 0.30 + Location × 0.20 + Time × 0.10`
3. **Missing Evidence Redistribution**: When an evidence modality (e.g., item photo) is absent, its weight is redistributed proportionally across available modalities and reported via `evidenceCoveragePercent`.
4. **Heuristic Thresholds**:
   - **85–100:** Strong Candidate
   - **65–84:** Possible Candidate
   - **Below 65:** Low Similarity
   *(Displayed explicitly as heuristic similarity indicators, never as verified ownership probabilities.)*
5. **Impossible Timeline Guardrail**: If `foundAt` precedes `lostAt` by more than 15 minutes, the match is flagged and capped at `<= 40`.

## Folder Structure

```text
traceback-ai/
  client/
    src/
      components/     # LoadingScreen, TraceRobot3D, Navbar, Footer, CampusMap, ProtectedRoute
      pages/          # LandingPage, AuthPage, ReportLostPage, ReportFoundPage, InvestigationRoomPage, DashboardPage, AdminPage, DemoPage
      hooks/          # useAuth, useWebGLSupport
      services/       # apiClient, firebaseClient
      types/          # Shared frontend API types
      utils/          # Client image compression, en/te/hi translations
  server/
    src/
      agents/         # visionAgent, semanticAgent, locationTimelineAgent, matchingAgent, verificationAgent, recoveryAgent, supervisorAgent
      routes/         # health, auth, reports, investigations, notifications, dashboard, demo
      services/       # geminiClient (live + simulation), repository (Firestore + Memory)
      middleware/     # auth (Firebase + RBAC), errorHandler
      schemas/        # Zod domain schemas
      config/         # env, Secret Manager loader, firebase initialization
      utils/          # security (magic bytes, prompt fencing, crypto), geoTime (Haversine)
  tests/              # Vitest + Supertest unit and end-to-end integration tests
  docs/               # ARCHITECTURE.md
  .github/workflows/  # ci.yml
  Dockerfile
  .dockerignore
  .gcloudignore
  .gitignore
  .env.example
  package.json
  README.md
  DEPLOYMENT.md
  SUBMISSION.md
  LINKEDIN_POST.md
```

## Installation & Local Execution

```bash
npm install --workspaces --include-workspace-root
cp .env.example .env
npm run dev
```

- Frontend Dev Server: `http://localhost:5173`
- Backend API Server: `http://localhost:8080`

### Environment Variables

See [`.env.example`](.env.example) for all supported variables (`PORT`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `GOOGLE_CLOUD_PROJECT`, `FIRESTORE_PROJECT_ID`, `FIREBASE_SERVICE_ACCOUNT_JSON`, `USE_SECRET_MANAGER`, `VITE_FIREBASE_*`).

## API Documentation

| Method | Endpoint | Auth / Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Live service status (`geminiMode`, `storageBackend`, `uptimeSeconds`) |
| `GET` | `/api/auth/me` | Authenticated | Returns current user profile & role |
| `POST` | `/api/auth/profile` | Authenticated | Updates profile (`admin` self-escalation blocked in production) |
| `POST` | `/api/reports/analyze-image` | Authenticated | Multimodal Vision extraction from uploaded image |
| `POST` | `/api/reports/lost` | Authenticated | Creates lost report & launches autonomous investigations |
| `GET` | `/api/reports/lost` | Optional Auth | Paginated, searchable lost reports |
| `POST` | `/api/reports/found` | Authenticated | Creates found report with isolated `privateDetails` & auto-matches |
| `GET` | `/api/reports/found` | Optional Auth | Public found reports (`privateDetails` stripped) |
| `GET` | `/api/investigations` | Authenticated / Demo | Lists relevant investigations |
| `GET` | `/api/investigations/:id` | Participant / Admin | Full Investigation Room evidence & claims |
| `POST` | `/api/investigations/:id/claims` | Claimant | Generates non-sensitive verification questions |
| `POST` | `/api/investigations/:id/claims/verify` | Claimant (Rate-limited) | Evaluates claimant answers against `privateDetails` |
| `POST` | `/api/investigations/:id/approve` | Finder / Admin | Approves ownership & generates single-use handover code |
| `POST` | `/api/investigations/:id/recover` | Finder / Admin | Confirms handover using single-use code |
| `GET` | `/api/notifications` | Authenticated | User notifications & unread count |
| `GET` | `/api/dashboard/stats` | Optional Auth | Real database metrics & spatial map points |
| `GET` | `/api/dashboard/admin/overview` | Admin Only | Reports, suspicious claims, agent audit logs |
| `POST` | `/api/demo/run` | Public (Demo) | Runs isolated Campus Backpack recovery scenario |
| `POST` | `/api/demo/reset` | Public (Demo) | Clears all `isDemo: true` records |

## Security & Accessibility Features

- **Security:** Helmet CSP headers, Zod input validation, rate limiting on API & verification endpoints, prompt-injection delimiters (`<UNTRUSTED_*>`), JPEG/PNG/WebP magic-byte validation, max 3 MB upload limit, strict `privateDetails` stripping, SHA-256 single-use handover codes, and Secret Manager integration.
- **Accessibility (WCAG 2.2 AA):** Semantic landmarks, skip-to-content link, visible focus rings, ARIA live regions, keyboard-accessible interactive evidence nodes, `prefers-reduced-motion` support, and automatic SVG fallback when WebGL is unavailable.

## Testing & Verification

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

**Actual Observed Test Results (Vitest v2.1.9):**
- `tests/securityAndValidation.test.ts`: **6 passed** (magic bytes, size limits, prompt injection, credential guardrails, Zod validation, handover cryptography)
- `tests/matchingGeoTime.test.ts`: **5 passed** (40/30/20/10 weights, missing evidence redistribution, Haversine distance, impossible timeline cap)
- `tests/agentsAndGemini.test.ts`: **4 passed** (Gemini failure fallback, notification deduplication, 3-attempt verification limit, single-use & expired handover code enforcement)
- `tests/apiAndWorkflow.integration.test.ts`: **3 passed** (Auth & RBAC 401/403/200, full Lost → Found → Match → Notify → Verify → Approve → Recover integration flow with `privateDetails` protection, Demo run/reset)
- **Total:** **4 test files passed, 18/18 tests passed**.

## Google Cloud Deployment

See [`DEPLOYMENT.md`](DEPLOYMENT.md) for Cloud Run, Secret Manager, Firestore, and Firebase Authentication setup.

## Evaluation Parameter Evidence Matrix

| Criterion | Implementation Evidence |
| --- | --- |
| **1. Code Quality** | Strict TypeScript across `client/` & `server/`, ESLint (`eslint .` passing), modular 7-agent architecture, centralized `errorHandler.ts`, zero unused dependencies |
| **2. Security** | Magic-byte upload check (`validateImageBuffer`), Zod schemas, `privateDetails` stripping, prompt-injection wrapping, RBAC (`requireRole`), rate limiting, SHA-256 timing-safe handover codes |
| **3. Efficiency** | Client canvas image compression, `React.lazy` route splitting, category/date pre-filtering, SHA-256 Gemini response cache, API timeouts & bounded retries |
| **4. Testing** | 18/18 passing Vitest + Supertest tests covering matching, missing evidence, security, resilience, and full E2E workflow + GitHub Actions CI |
| **5. Accessibility** | WCAG 2.2 AA semantic HTML, skip link, ARIA attributes, `MotionConfig reducedMotion="user"`, WebGL SVG fallback, English/Telugu/Hindi forms |
| **6. Problem Statement Alignment** | Autonomous 7-agent investigation pipeline, Live AI Investigation Room, blind ownership verification, deduplicated notifications, and cryptographic recovery |
| **7. Effective Use of Google Services** | Gemini API (`@google/genai`), Cloud Firestore (`FirestoreRepository`), Firebase Authentication, Google Secret Manager, single-service Cloud Run `Dockerfile` |

## Known Limitations & Future Enhancements

- **Known Limitations:** Live Gemini, Cloud Firestore, Firebase Auth, and Cloud Run deployment require active GCP project credentials and billing; without `GEMINI_API_KEY` or Firebase credentials, the server runs in clearly labelled `Simulation Mode` and `MemoryRepository` for safe local evaluation.
- **Future Enhancements:** Real-time Firestore `onSnapshot` WebSocket streaming for multi-user Investigation Rooms and automated Campus Security SSO integration.
