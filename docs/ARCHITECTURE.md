# TraceBack AI — Architecture & Agent Orchestration

## System Overview

TraceBack AI uses a unified client-server architecture packaged for single-service deployment on Google Cloud Run.

```mermaid
flowchart LR
  User["User Browser (React + R3F + Firebase Auth)"] -->|"HTTPS / REST + Bearer Token"| API["Express API Gateway (Helmet + Rate Limit + Zod)"]
  API -->|"Auth Verification"| FBAuth["Firebase Authentication"]
  API -->|"Secrets"| SecretMgr["Google Secret Manager"]
  API -->|"Orchestration"| Sup["Supervisor Agent"]
  Sup --> Vis["Vision Detective (Gemini Multimodal)"]
  Sup --> Sem["Semantic Detective (Gemini + Synonyms)"]
  Sup --> Geo["Location & Timeline Agent (Deterministic)"]
  Vis --> Match["Matching Detective (40/30/20/10 + Missing Redistribution)"]
  Sem --> Match
  Geo --> Match
  Match -->|"Persistence"| FS["Cloud Firestore"]
  Sup --> Ver["Ownership Verification Agent (Blind Private Evidence)"]
  Ver --> Rec["Recovery Coordinator (Single-Use Handover Code)"]
```

## Security Boundaries

1. **Private Evidence Isolation**: `FoundReport.privateDetails` is stripped by `sanitizePublicFoundReport()` on all list/match endpoints and never sent to claimants.
2. **Untrusted Input Fencing**: User descriptions and verification answers are sanitized and wrapped inside `<UNTRUSTED_*>` XML-style tags before prompt construction.
3. **Upload Verification**: Client-side canvas compression is paired with server-side magic-byte inspection (`FF D8 FF`, `89 50 4E 47`, `RIFF...WEBP`).
4. **Cryptographic Handover**: Single-use handover codes are hashed with SHA-256 and verified using `crypto.timingSafeEqual`.
