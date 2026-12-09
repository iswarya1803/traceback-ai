import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  MapPin,
  Sparkles,
  UploadCloud
} from 'lucide-react';
import { apiFetch } from '../services/apiClient';
import type { Investigation, ItemCategory, LostReport, VisionAnalysisResult } from '../types/api';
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

const CAMPUS_PRESETS = [
  { label: 'College Central Library', lat: 17.4449, lng: 78.3498 },
  { label: 'Main Cafeteria & Atrium', lat: 17.4457, lng: 78.3506 },
  { label: 'Engineering Block B', lat: 17.4464, lng: 78.3489 },
  { label: 'Campus Sports Complex', lat: 17.4438, lng: 78.3518 }
];

export function ReportLostPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [lang, setLang] = useState<SupportedLanguage>('en');
  const t = REPORT_TRANSLATIONS[lang];

  const [imageDataUrl, setImageDataUrl] = useState<string>('');
  const [extracting, setExtracting] = useState(false);
  const [extractionNote, setExtractionNote] = useState('');

  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<ItemCategory>('backpack');
  const [brand, setBrand] = useState('');
  const [color, setColor] = useState('');
  const [description, setDescription] = useState('');
  const [featuresText, setFeaturesText] = useState('');
  const [locationLabel, setLocationLabel] = useState('College Central Library');
  const [lat, setLat] = useState(17.4449);
  const [lng, setLng] = useState(78.3498);
  const [lostAt, setLostAt] = useState(() => new Date(Date.now() - 3600_000).toISOString().slice(0, 16));

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState<{
    report: LostReport;
    investigations: Investigation[];
  } | null>(null);

  async function handleFile(file: File) {
    setError('');
    setExtracting(true);
    try {
      const compressed = await compressImageFile(file);
      setImageDataUrl(compressed);

      const res = await apiFetch<{ analysis: VisionAnalysisResult; mode: string }>(
        '/api/reports/analyze-image',
        {
          method: 'POST',
          body: JSON.stringify({
            imageDataUrl: compressed,
            hintCategory: category,
            hintDescription: description
          })
        }
      );

      if (!itemName) setItemName(res.analysis.itemName);
      setCategory(res.analysis.category);
      if (!brand && res.analysis.brand !== 'Unknown') setBrand(res.analysis.brand);
      if (!color) setColor(res.analysis.primaryColor);
      if (!featuresText && res.analysis.distinguishingFeatures.length > 0) {
        setFeaturesText(res.analysis.distinguishingFeatures.join(', '));
      }
      setExtractionNote(
        `AI Vision (${res.mode === 'gemini' ? 'Gemini Multimodal' : 'Simulation Mode'}) extracted attributes — review and edit below.`
      );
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
      const distinguishingFeatures = featuresText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await apiFetch<{
        report: LostReport;
        investigations: Investigation[];
      }>('/api/reports/lost', {
        method: 'POST',
        body: JSON.stringify({
          itemName,
          category,
          brand: brand || 'Unknown',
          color,
          description,
          distinguishingFeatures,
          location: { lat: Number(lat), lng: Number(lng), label: locationLabel },
          lostAt: new Date(lostAt).toISOString(),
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
            Lost Report Registered &amp; Investigation Triggered
          </h1>
          <p className="mt-2 font-mono text-sm text-[#00D9FF]">
            Case ID: {submitted.report.caseId}
          </p>
          <p className="mt-3 text-sm text-slate-300">
            Supervisor Agent screened compatible found reports and generated{' '}
            <strong>{submitted.investigations.length}</strong> active investigation(s).
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {submitted.investigations[0] && (
              <button
                type="button"
                onClick={() => navigate(`/investigations/${submitted.investigations[0]?.id}`)}
                className="rounded-xl bg-[#00D9FF] px-5 py-2.5 text-sm font-semibold text-[#060B18] hover:bg-[#33E1FF]"
              >
                Open Live Investigation Room
              </button>
            )}
            <Link
              to="/dashboard"
              className="rounded-xl border border-slate-700 bg-[#060B18] px-5 py-2.5 text-sm font-medium text-[#F8FAFC]"
            >
              Go to Dashboard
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
          <p className="font-mono text-xs uppercase tracking-widest text-[#00D9FF]">
            Evidence Intake • Lost Item
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#F8FAFC]">{t.lostHeading}</h1>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="lost-lang" className="text-xs text-slate-400">
            Language:
          </label>
          <select
            id="lost-lang"
            value={lang}
            onChange={(e) => setLang(e.target.value as SupportedLanguage)}
            className="rounded-lg border border-slate-700 bg-[#0B1426] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
          >
            <option value="en">English</option>
            <option value="te">తెలుగు</option>
            <option value="hi">हिन्दी</option>
          </select>
        </div>
      </div>

      {/* Stepper */}
      <div className="mb-6 grid grid-cols-3 gap-2" aria-label="Form Steps">
        {[
          { num: 1, label: '1. Photo & Vision AI' },
          { num: 2, label: '2. Item Attributes' },
          { num: 3, label: '3. Location & Time' }
        ].map((s) => (
          <button
            key={s.num}
            type="button"
            onClick={() => setStep(s.num as 1 | 2 | 3)}
            className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
              step === s.num
                ? 'border-[#00D9FF] bg-[#00D9FF]/15 text-[#00D9FF]'
                : 'border-slate-800 bg-[#0B1426] text-slate-400'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="glass-panel rounded-2xl p-6 space-y-6">
        {step === 1 && (
          <div className="space-y-4">
            <label
              htmlFor="lost-photo-input"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files[0];
                if (file) handleFile(file);
              }}
              className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#00D9FF]/35 bg-[#060B18]/70 p-8 text-center hover:border-[#00D9FF]"
            >
              <UploadCloud className="h-10 w-10 text-[#00D9FF]" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-[#F8FAFC]">
                Drag &amp; drop a photo of your lost item, or click to browse
              </p>
              <p className="mt-1 text-xs text-slate-400">
                JPEG, PNG, or WebP • Automatically compressed &amp; analyzed by Vision Detective
              </p>
              <input
                id="lost-photo-input"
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
              <p className="flex items-center gap-2 text-xs text-[#00D9FF]">
                <Sparkles className="h-4 w-4 animate-spin" aria-hidden="true" />
                Vision Detective analyzing visual attributes...
              </p>
            )}

            {extractionNote && (
              <p className="rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-2 text-xs text-[#10B981]">
                {extractionNote}
              </p>
            )}

            {imageDataUrl && (
              <div className="flex items-center gap-4">
                <img
                  src={imageDataUrl}
                  alt="Preview of uploaded lost item"
                  className="h-28 w-28 rounded-xl border border-slate-700 object-cover"
                />
                <button
                  type="button"
                  onClick={() => setImageDataUrl('')}
                  className="text-xs text-rose-300 hover:underline"
                >
                  Remove photo
                </button>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#00D9FF] px-5 py-2.5 text-sm font-semibold text-[#060B18]"
              >
                Next: Item Details <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="lost-name" className="block text-xs font-medium text-slate-300">
                  {t.itemName} *
                </label>
                <input
                  id="lost-name"
                  required
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="Black Wildcraft Backpack"
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060B18] px-3.5 py-2.5 text-sm text-[#F8FAFC]"
                />
              </div>

              <div>
                <label htmlFor="lost-cat" className="block text-xs font-medium text-slate-300">
                  {t.category} *
                </label>
                <select
                  id="lost-cat"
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
                <label htmlFor="lost-brand" className="block text-xs font-medium text-slate-300">
                  {t.brand}
                </label>
                <input
                  id="lost-brand"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="Wildcraft / Apple / Titan"
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060B18] px-3.5 py-2.5 text-sm text-[#F8FAFC]"
                />
              </div>

              <div>
                <label htmlFor="lost-color" className="block text-xs font-medium text-slate-300">
                  {t.color} *
                </label>
                <input
                  id="lost-color"
                  required
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  placeholder="Matte Black"
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060B18] px-3.5 py-2.5 text-sm text-[#F8FAFC]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="lost-desc" className="block text-xs font-medium text-slate-300">
                {t.description} *
              </label>
              <textarea
                id="lost-desc"
                required
                minLength={10}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe visible wear, compartments, stickers, or context where it went missing..."
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060B18] px-3.5 py-2.5 text-sm text-[#F8FAFC]"
              />
            </div>

            <div>
              <label htmlFor="lost-features" className="block text-xs font-medium text-slate-300">
                Distinguishing Characteristics (comma-separated)
              </label>
              <input
                id="lost-features"
                value={featuresText}
                onChange={(e) => setFeaturesText(e.target.value)}
                placeholder="Blue astronaut pin on strap, silver zipper scuff"
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060B18] px-3.5 py-2.5 text-sm text-[#F8FAFC]"
              />
            </div>

            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300"
              >
                <ArrowLeft className="h-4 w-4" /> Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#00D9FF] px-5 py-2.5 text-sm font-semibold text-[#060B18]"
              >
                Next: Location &amp; Time <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div>
              <span className="block text-xs font-medium text-slate-300">Quick Campus Presets</span>
              <div className="mt-2 flex flex-wrap gap-2">
                {CAMPUS_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setLocationLabel(preset.label);
                      setLat(preset.lat);
                      setLng(preset.lng);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#060B18] px-2.5 py-1.5 text-xs text-slate-300 hover:border-[#00D9FF]"
                  >
                    <MapPin className="h-3 w-3 text-[#00D9FF]" aria-hidden="true" />
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="lost-loc-label" className="block text-xs font-medium text-slate-300">
                {t.locationLabel} *
              </label>
              <input
                id="lost-loc-label"
                required
                value={locationLabel}
                onChange={(e) => setLocationLabel(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060B18] px-3.5 py-2.5 text-sm text-[#F8FAFC]"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="lost-lat" className="block text-xs font-medium text-slate-300">
                  Latitude
                </label>
                <input
                  id="lost-lat"
                  type="number"
                  step="0.0001"
                  required
                  value={lat}
                  onChange={(e) => setLat(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060B18] px-3 py-2 text-sm text-[#F8FAFC]"
                />
              </div>
              <div>
                <label htmlFor="lost-lng" className="block text-xs font-medium text-slate-300">
                  Longitude
                </label>
                <input
                  id="lost-lng"
                  type="number"
                  step="0.0001"
                  required
                  value={lng}
                  onChange={(e) => setLng(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060B18] px-3 py-2 text-sm text-[#F8FAFC]"
                />
              </div>
              <div>
                <label htmlFor="lost-at" className="block text-xs font-medium text-slate-300">
                  Lost Date &amp; Time *
                </label>
                <input
                  id="lost-at"
                  type="datetime-local"
                  required
                  value={lostAt}
                  onChange={(e) => setLostAt(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060B18] px-3 py-2 text-sm text-[#F8FAFC]"
                />
              </div>
            </div>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300"
              >
                <ArrowLeft className="h-4 w-4" /> Back
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-[#00D9FF] px-6 py-2.5 text-sm font-semibold text-[#060B18] shadow-glow hover:bg-[#33E1FF] disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {submitting ? 'Investigating...' : t.submitLost}
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
