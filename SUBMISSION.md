# TraceBack AI — Hackathon Submission Checklist

Event: **PromptWars × NIAT–Aurora**  
Project: **TraceBack AI — The Autonomous Lost & Found Detective**

## Official Pre-Submission Checklist

- [x] **Automated tests passing**: Verified via `npm test` (Vitest + Supertest)
- [x] **Successful production build**: Verified via `npm run build` (Vite client + TypeScript server)
- [x] **No exposed credentials**: Verified `.gitignore` excludes `.env`, `*serviceAccount*.json`, `*.key`, and `node_modules`
- [x] **Repository under 10 MB**: Verified Git repository footprint
- [x] **Only one Git branch (`main`)**: Initialized cleanly on `main`
- [ ] **Public GitHub repository created & pushed**: Blocked on this workstation because GitHub CLI (`gh`) / remote credentials are not installed/authenticated — push manually from an authenticated environment using URL ending in `.git`
- [ ] **Public Google Cloud Run URL deployed**: Blocked on this workstation because Google Cloud SDK (`gcloud`) and GCP project billing credentials are not installed/authenticated — deploy using `DEPLOYMENT.md`
- [ ] **Public LinkedIn post published**: Draft ready in `LINKEDIN_POST.md` (add final GitHub + Cloud Run URLs after publishing)

## Seven Evaluation Parameters Readiness

1. **Code Quality**: Strict TypeScript, ESLint, modular agents/services/routes, zero unused dependencies.
2. **Security**: Magic-byte image validation, Zod schemas, RBAC, prompt-injection fencing, `privateDetails` isolation, rate limiting, SHA-256 single-use handover codes, Secret Manager support.
3. **Efficiency**: Client image compression, `React.lazy` code-splitting, candidate pre-filtering, SHA-256 Gemini response caching, timeouts & bounded retries.
4. **Testing**: Comprehensive unit + full E2E workflow integration tests (`tests/`), CI workflow (`.github/workflows/ci.yml`).
5. **Accessibility**: WCAG 2.2 AA semantic HTML, skip links, ARIA live regions, reduced-motion support, WebGL SVG fallback, English/Telugu/Hindi forms.
6. **Alignment with Problem Statement**: Genuine 7-agent autonomous investigation pipeline with Live Investigation Room, blind ownership verification, notifications, and cryptographic recovery.
7. **Effective Use of Google Services**: Gemini API (`@google/genai`), Cloud Firestore, Firebase Authentication, Google Secret Manager, Google Cloud Run.
