# TraceBack AI — Google Cloud Run Deployment Guide

TraceBack AI is packaged as a **single Google Cloud Run service** using a multi-stage `Dockerfile` that builds both the React + Vite frontend and the Express + TypeScript backend, serving the static SPA and `/api/*` endpoints from port `8080` bound to `0.0.0.0`.

## Prerequisites

1. A Google Cloud Project with **Billing enabled**.
2. Google Cloud CLI (`gcloud`) installed and authenticated:
   ```bash
   gcloud auth login
   gcloud config set project YOUR_PROJECT_ID
   ```
3. Enable required APIs:
   ```bash
   gcloud services enable \
     run.googleapis.com \
     cloudbuild.googleapis.com \
     firestore.googleapis.com \
     secretmanager.googleapis.com \
     firebase.googleapis.com
   ```
4. Provision a **Cloud Firestore** database in Native mode (`asia-south1` recommended) and configure **Firebase Authentication** (Google + Email/Password providers).

## Store Secrets in Google Secret Manager

Never hardcode API keys or commit `.env` files. Store `GEMINI_API_KEY` in Secret Manager:

```bash
echo -n "YOUR_GEMINI_API_KEY" | gcloud secrets create GEMINI_API_KEY --data-file=-
```

Grant the Cloud Run runtime service account access to read the secret and write to Firestore:

```bash
PROJECT_NUMBER=$(gcloud projects describe YOUR_PROJECT_ID --format="value(projectNumber)")
RUNTIME_SA="${PROJECT_NUMBER}-compute@developer.gserviceaccount.com"

gcloud secrets add-iam-policy-binding GEMINI_API_KEY \
  --member="serviceAccount:${RUNTIME_SA}" \
  --role="roles/secretmanager.secretAccessor"

gcloud projects add-iam-policy-binding YOUR_PROJECT_ID \
  --member="serviceAccount:${RUNTIME_SA}" \
  --role="roles/datastore.user"
```

## Deploy to Cloud Run

Run from the repository root (`traceback-ai/`):

```bash
gcloud run deploy traceback-ai \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --set-env-vars "NODE_ENV=production,ALLOW_DEMO_AUTH=true,GEMINI_MODEL=gemini-2.5-flash,USE_SECRET_MANAGER=true,GOOGLE_CLOUD_PROJECT=YOUR_PROJECT_ID,FIRESTORE_PROJECT_ID=YOUR_PROJECT_ID" \
  --set-secrets "GEMINI_API_KEY=GEMINI_API_KEY:latest"
```

## Verify Public Deployment

After deployment completes, verify the public health endpoint without IAM authentication:

```bash
curl https://YOUR_CLOUD_RUN_URL/api/health
```

Expected response includes `"status":"ok"`, `"storageBackend":"firestore"`, and `"geminiMode":"gemini"`.
