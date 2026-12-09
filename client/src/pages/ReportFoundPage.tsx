import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Lock, MapPin, Sparkles, UploadCloud } from 'lucide-react';
import { apiFetch } from '../services/apiClient';
import type {
  CustodyStatus,
  FoundReport,
  Investigation,
  ItemCategory,
  VisionAnalysisResult
} from '../types/api';
import { REPORT_TRANSLATIONS, type SupportedLanguage } from '../utils/i18n';
import { compressImageFile } from '../utils/imageCompress';

const CATEGORIES: ItemCategory[] = [
  'backpack',
  'wallet',
  'phone',
  'keys',
  'watch',
  'electronics',
  'documents',
  'accessories',
  'other'
];

export function ReportFoundPage() {
  const navigate = useNavigate();
  const [lang, setLang] = useState<SupportedLanguage>('en');
  const t = REPORT_TRANSLATIONS[lang];

  const [imageDataUrl, setImageDataUrl] = useState('');
  const [extracting, setExtracting] = useState(false);

  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<ItemCategory>('backpack');
  const [brand, setBrand] = useState('');
  const [color, setColor] = useState('');
  const [description, setDescription] = useState('');
  const [privateDetails, setPrivateDetails] = useState('');
  const [custodyStatus, setCustodyStatus] = useState<CustodyStatus>('campus_security');
  const [locationLabel, setLocationLabel] = useState('Library Cafe Bench');
  const [lat, setLat] = useState(17.4454);
  const [lng, setLng] = useState(78.3502);
  const [foundAt, setFoundAt] = useState(() => new Date().toISOString().slice(0, 16));

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState<{
    report: FoundReport;
    investigations: Investigation[];
  } | null>(null);

  async function handleFile(file: File) {
    setError('');
    setExtracting(true);
    try {
      const compressed = await compressImageFile(file);
      setImageDataUrl(compressed);
      const res = await apiFetch<{ analysis: VisionAnalysisResult }>('/api/reports/analyze-image', {
        method: 'POST',
        body: JSON.stringify({ imageDataUrl: compressed, hintCategory: category })
      });
      if (!itemName) setItemName(res.analysis.itemName);
      setCategory(res.analysis.category);
      if (!brand && res.analysis.brand !== 'Unknown') setBrand(res.analysis.brand);
      if (!color) setColor(res.analysis.primaryColor);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setExtracting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        report: FoundReport;
        investigations: Investigation[];
      }>('/api/reports/found', {
        method: 'POST',
        body: JSON.stringify({
          itemName,
          category,
          brand: brand || 'Unknown',
          color,
          description,
          privateDetails,
          custodyStatus,
          location: { lat: Number(lat), lng: Number(lng), label: locationLabel },
          foundAt: new Date(foundAt).toISOString(),
          imageDataUrl: imageDataUrl || undefined,
          language: lang
        })
      });
      setSubmitted(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="glass-panel rounded-2xl p-8 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-[#10B981]" aria-hidden="true" />
          <h1 className="mt-4 font-display text-2xl font-bold text-[#F8FAFC]">
            Found Item Logged &amp; Matching Complete
          </h1>
          <p className="mt-2 font-mono text-sm text-[#10B981]">
            Case ID: {submitted.report.caseId}
          </p>
          <p className="mt-3 text-sm text-slate-300">
            Your confidential identifying details are stored securely and hidden from claimants.
            Auto-matching created <strong>{submitted.investigations.length}</strong> candidate investigation(s).
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {submitted.investigations[0] && (
              <button
                type="button"
                onClick={() => navigate(`/investigations/${submitted.investigations[0]?.id}`)}
                className="rounded-xl bg-[#10B981] px-5 py-2.5 text-sm font-semibold text-[#060B18]"
              >
                Inspect Match Investigation
              </button>
            )}
            <Link
              to="/dashboard"
              className="rounded-xl border border-slate-700 bg-[#060B18] px-5 py-2.5 text-sm font-medium text-[#F8FAFC]"
            >
              Return to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[#10B981]">
            Evidence Intake • Found Item
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#F8FAFC]">{t.foundHeading}</h1>
        </div>
        <select
          aria-label="Form language"
          value={lang}
          onChange={(e) => setLang(e.target.value as SupportedLanguage)}
          className="rounded-lg border border-slate-700 bg-[#0B1426] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
        >
          <option value="en">English</option>
          <option value="te">తెలుగు</option>
          <option value="hi">हिन्दी</option>
        </select>
      </div>

      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="glass-panel rounded-2xl p-6 space-y-5">
        <label
          htmlFor="found-photo"
          className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#10B981]/35 bg-[#060B18]/70 p-6 text-center hover:border-[#10B981]"
        >
          <UploadCloud className="h-8 w-8 text-[#10B981]" aria-hidden="true" />
          <span className="mt-2 text-sm font-medium text-[#F8FAFC]">
            Upload Found Item Photograph (Optional, Recommended)
          </span>
          <span className="mt-1 text-xs text-slate-400">
            Avoid showing sensitive ID numbers in the public photo.
          </span>
          <input
            id="found-photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
          />
        </label>

        {extracting && (
          <p className="text-xs text-[#00D9FF]">Analyzing uploaded photograph...</p>
        )}

        {imageDataUrl && (
          <img
            src={imageDataUrl}
            alt="Found item preview"
            className="h-24 w-24 rounded-xl border border-slate-700 object-cover"
          />
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="fnd-name" className="block text-xs font-medium text-slate-300">
              {t.itemName} *
            </label>
            <input
              id="fnd-name"
              required
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Black Backpack"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060B18] px-3.5 py-2.5 text-sm text-[#F8FAFC]"
            />
          </div>

          <div>
            <label htmlFor="fnd-cat" className="block text-xs font-medium text-slate-300">
              {t.category} *
            </label>
            <select
              id="fnd-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as ItemCategory)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060B18] px-3.5 py-2.5 text-sm text-[#F8FAFC]"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.charAt(0).toUpperCase() + c.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="fnd-brand" className="block text-xs font-medium text-slate-300">
              {t.brand}
            </label>
            <input
              id="fnd-brand"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="Wildcraft"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060B18] px-3.5 py-2.5 text-sm text-[#F8FAFC]"
            />
          </div>

          <div>
            <label htmlFor="fnd-color" className="block text-xs font-medium text-slate-300">
              {t.color} *
            </label>
            <input
              id="fnd-color"
              required
              value={color}
              onChange={(e) => setColor(e.target.value)}
              placeholder="Black"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060B18] px-3.5 py-2.5 text-sm text-[#F8FAFC]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="fnd-desc" className="block text-xs font-medium text-slate-300">
            Public Description (Visible for AI Matching) *
          </label>
          <textarea
            id="fnd-desc"
            required
            minLength={10}
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="General outward appearance without revealing inside contents or hidden marks..."
            className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060B18] px-3.5 py-2.5 text-sm text-[#F8FAFC]"
          />
        </div>

        {/* Confidential Evidence Box */}
        <div className="rounded-xl border border-[#8B5CF6]/45 bg-[#8B5CF6]/10 p-4">
          <label
            htmlFor="fnd-private"
            className="flex items-center gap-2 text-xs font-semibold text-[#E9D5FF]"
          >
            <Lock className="h-4 w-4 text-[#8B5CF6]" aria-hidden="true" />
            {t.privateEvidenceLabel} *
          </label>
          <p className="mt-1 text-[11px] text-slate-300">
            Used solely by the Ownership Verification Agent to quiz claimants. Never disclosed publicly.
          </p>
          <textarea
            id="fnd-private"
            required
            minLength={8}
            rows={2}
            value={privateDetails}
            onChange={(e) => setPrivateDetails(e.target.value)}
            placeholder="e.g., Front pocket has a spiral physics notebook with initials A.K. and a green USB drive..."
            className="mt-2 w-full rounded-xl border border-[#8B5CF6]/40 bg-[#060B18] px-3.5 py-2.5 text-sm text-[#F8FAFC]"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="fnd-custody" className="block text-xs font-medium text-slate-300">
              Current Custody Status
            </label>
            <select
              id="fnd-custody"
              value={custodyStatus}
              onChange={(e) => setCustodyStatus(e.target.value as CustodyStatus)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060B18] px-3.5 py-2.5 text-sm text-[#F8FAFC]"
            >
              <option value="campus_security">Deposited at Campus Security</option>
              <option value="lost_and_found_desk">Central Lost &amp; Found Desk</option>
              <option value="with_finder">Safe with Finder</option>
              <option value="police_station">Local Police Helpdesk</option>
            </select>
          </div>

          <div>
            <label htmlFor="fnd-loc" className="block text-xs font-medium text-slate-300">
              {t.locationLabel} *
            </label>
            <div className="relative mt-1">
              <MapPin className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#10B981]" />
              <input
                id="fnd-loc"
                required
                value={locationLabel}
                onChange={(e) => setLocationLabel(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060B18] pl-9 pr-3.5 py-2.5 text-sm text-[#F8FAFC]"
              />
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="fnd-lat" className="block text-xs font-medium text-slate-300">
              Latitude
            </label>
            <input
              id="fnd-lat"
              type="number"
              step="0.0001"
              value={lat}
              onChange={(e) => setLat(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060B18] px-3 py-2 text-sm text-[#F8FAFC]"
            />
          </div>
          <div>
            <label htmlFor="fnd-lng" className="block text-xs font-medium text-slate-300">
              Longitude
            </label>
            <input
              id="fnd-lng"
              type="number"
              step="0.0001"
              value={lng}
              onChange={(e) => setLng(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060B18] px-3 py-2 text-sm text-[#F8FAFC]"
            />
          </div>
          <div>
            <label htmlFor="fnd-at" className="block text-xs font-medium text-slate-300">
              Found Date &amp; Time *
            </label>
            <input
              id="fnd-at"
              type="datetime-local"
              required
              value={foundAt}
              onChange={(e) => setFoundAt(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060B18] px-3 py-2 text-sm text-[#F8FAFC]"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-[#10B981] px-6 py-2.5 text-sm font-semibold text-[#060B18] hover:bg-[#34D399] disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {submitting ? 'Searching Matches...' : t.submitFound}
          </button>
        </div>
      </form>
    </div>
  );
}
