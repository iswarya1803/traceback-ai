import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronDown,
  Clock,
  Eye,
  FileSearch,
  Lock,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { TraceRobot3D } from '../components/TraceRobot3D';

const AGENTS = [
  {
    name: 'Vision Detective',
    role: 'Gemini Multimodal Analysis',
    desc: 'Inspects uploaded photographs to extract colors, brand, silhouette, and distinguishing wear marks.',
    icon: Eye,
    accent: 'text-[#00D9FF]'
  },
  {
    name: 'Semantic Detective',
    role: 'Synonym & Contradiction Engine',
    desc: 'Compares natural-language descriptions, recognizes synonyms (e.g., rucksack/backpack), and flags conflicts.',
    icon: FileSearch,
    accent: 'text-[#8B5CF6]'
  },
  {
    name: 'Location & Timeline',
    role: 'Deterministic Geo-Temporal Check',
    desc: 'Computes Haversine proximity and rejects impossible timelines where found precedes lost.',
    icon: Clock,
    accent: 'text-[#10B981]'
  },
  {
    name: 'Matching Detective',
    role: 'Weighted Evidence Fusion',
    desc: 'Combines 40% image, 30% description, 20% location, and 10% time—redistributing missing evidence transparently.',
    icon: Sparkles,
    accent: 'text-[#00D9FF]'
  },
  {
    name: 'Ownership Verifier',
    role: 'Private Evidence Gatekeeper',
    desc: 'Generates challenge questions strictly from confidential finder details—never revealing answers or asking for PINs.',
    icon: Lock,
    accent: 'text-[#8B5CF6]'
  },
  {
    name: 'Recovery Coordinator',
    role: 'Cryptographic Handover',
    desc: 'Recommends safe public handover desks and issues short-lived, single-use handover verification codes.',
    icon: CheckCircle2,
    accent: 'text-[#10B981]'
  },
  {
    name: 'Supervisor Agent',
    role: 'Workflow Orchestrator',
    desc: 'Coordinates specialized agents, prevents duplicate notifications, handles retries, and escalates suspicious claims.',
    icon: Bot,
    accent: 'text-[#00D9FF]'
  }
];

const FAQS = [
  {
    q: 'Does TraceBack AI approve ownership automatically based on AI match scores?',
    a: 'No. Match scores (0–100) are heuristic similarity indicators only. Ownership always requires confidential verification questions plus explicit confirmation by the item finder or an administrator.'
  },
  {
    q: 'How are private identifying details protected from false claimants?',
    a: 'Confidential details entered by the finder (such as inside-pocket contents or hidden initials) are stripped from all public API responses and never sent to claimants. Verification questions only test whether the claimant knows those facts.'
  },
  {
    q: 'What happens if an uploaded photo is missing or Gemini API is unavailable?',
    a: 'The Matching Detective redistributes missing modality weights proportionally across available evidence and displays the exact Evidence Coverage percentage. When Gemini credentials are absent, the platform runs in clearly labelled Simulation Mode.'
  },
  {
    q: 'How does handover security work?',
    a: 'Once approved, TraceBack AI recommends a monitored public desk (e.g., Campus Security) and generates a cryptographically random, single-use handover code with a 60-minute expiration.'
  }
];

export function LandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="relative overflow-hidden">
      {/* Hero Section */}
      <section className="relative cyber-grid border-b border-slate-800/80 py-14 sm:py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-[#00D9FF]/30 bg-[#0B1426]/80 px-3.5 py-1.5 text-xs font-medium text-[#00D9FF]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              PromptWars × NIAT–Aurora • Autonomous Lost &amp; Found Detective
            </div>

            <h1 className="mt-5 font-display text-4xl font-bold leading-tight tracking-tight text-[#F8FAFC] sm:text-5xl lg:text-6xl">
              Every Lost Item Has a Story.{' '}
              <span className="bg-gradient-to-r from-[#00D9FF] via-[#8B5CF6] to-[#10B981] bg-clip-text text-transparent">
                Let AI Find Yours.
              </span>
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              An intelligent AI detective that connects multimodal evidence, discovers potential
              matches, verifies ownership through confidential questions, and helps reunite people
              with their belongings safely.
            </p>

            <div className="mt-8 flex flex-wrap gap-3.5">
              <Link
                to="/report-lost"
                className="inline-flex items-center gap-2 rounded-xl bg-[#00D9FF] px-5 py-3 text-sm font-semibold text-[#060B18] shadow-glow transition hover:bg-[#33E1FF]"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                I Lost Something
              </Link>
              <Link
                to="/report-found"
                className="inline-flex items-center gap-2 rounded-xl border border-[#10B981]/50 bg-[#10B981]/10 px-5 py-3 text-sm font-semibold text-[#10B981] transition hover:bg-[#10B981]/20"
              >
                <MapPin className="h-4 w-4" aria-hidden="true" />
                I Found Something
              </Link>
              <Link
                to="/demo"
                className="inline-flex items-center gap-2 rounded-xl border border-[#8B5CF6]/50 bg-[#8B5CF6]/15 px-5 py-3 text-sm font-semibold text-[#E9D5FF] transition hover:bg-[#8B5CF6]/25"
              >
                Watch AI Investigate
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-5"
          >
            <div className="glass-panel rounded-3xl p-4 shadow-glow">
              <TraceRobot3D />
            </div>
          </motion.div>
        </div>
      </section>

      {/* How TraceBack AI Works */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="max-w-2xl">
          <p className="font-mono text-xs uppercase tracking-widest text-[#00D9FF]">
            Autonomous Pipeline
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold text-[#F8FAFC]">
            From Evidence Intake to Verified Handover
          </h2>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-4">
          {[
            {
              step: '01',
              title: 'Multimodal Intake',
              desc: 'Upload a photo; Vision Detective extracts brand, color, and distinguishing cues automatically.'
            },
            {
              step: '02',
              title: 'Cross-Agent Matching',
              desc: 'Vision, Semantic, and Geo-Temporal agents evaluate candidate pairs and flag contradictions.'
            },
            {
              step: '03',
              title: 'Blind Verification',
              desc: 'Ownership Verifier quizzes claimants using confidential finder evidence without leaking secrets.'
            },
            {
              step: '04',
              title: 'Secure Recovery',
              desc: 'Finder or admin confirms the claim and validates a single-use cryptographic handover code.'
            }
          ].map((item) => (
            <div key={item.step} className="glass-panel glass-panel-hover rounded-2xl p-6">
              <span className="font-mono text-xs font-semibold text-[#00D9FF]">STEP {item.step}</span>
              <h3 className="mt-2 font-display text-lg font-semibold text-[#F8FAFC]">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Meet the AI Agents */}
      <section className="border-y border-slate-800/80 bg-[#0B1426]/40 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-[#8B5CF6]">
                Multi-Agent Architecture
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold text-[#F8FAFC]">
                Meet the 7 Specialized Detective Agents
              </h2>
            </div>
            <Link
              to="/demo"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#00D9FF] hover:underline"
            >
              Inspect live agent execution <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {AGENTS.map((agent) => {
              const Icon = agent.icon;
              return (
                <article
                  key={agent.name}
                  className="glass-panel glass-panel-hover rounded-2xl p-5"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#060B18] border border-slate-700">
                      <Icon className={`h-5 w-5 ${agent.accent}`} aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="font-display text-base font-semibold text-[#F8FAFC]">
                        {agent.name}
                      </h3>
                      <p className="font-mono text-[11px] text-slate-400">{agent.role}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-300">{agent.desc}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Interactive Investigation Preview & Security */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="glass-panel rounded-2xl p-7">
            <p className="font-mono text-xs uppercase tracking-widest text-[#10B981]">
              Signature Investigation Room
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold text-[#F8FAFC]">
              Transparent Evidence Graphs, Never a Black Box
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Click any evidence node to inspect exact visual traits, description synonyms,
              Haversine distance, timeline compatibility, and score weight redistribution.
            </p>
            <div className="mt-5 space-y-2.5 font-mono text-xs">
              <div className="flex items-center justify-between rounded-lg bg-[#060B18] px-3.5 py-2.5 border border-slate-800">
                <span className="text-slate-300">Image Similarity (40% base)</span>
                <span className="text-[#00D9FF]">Multimodal Vision</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[#060B18] px-3.5 py-2.5 border border-slate-800">
                <span className="text-slate-300">Description Semantics (30% base)</span>
                <span className="text-[#8B5CF6]">Synonym &amp; Conflict Check</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[#060B18] px-3.5 py-2.5 border border-slate-800">
                <span className="text-slate-300">Location &amp; Timeline (20% + 10%)</span>
                <span className="text-[#10B981]">Deterministic Math</span>
              </div>
            </div>
            <Link
              to="/demo"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#00D9FF] px-4 py-2.5 text-xs font-semibold text-[#060B18] hover:bg-[#33E1FF]"
            >
              Launch Backpack Demo Case <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="glass-panel rounded-2xl p-7">
            <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-[#00D9FF]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Security &amp; Privacy Architecture
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold text-[#F8FAFC]">
              Built for Real-World Campus &amp; Civic Trust
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-slate-300">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
                <span>
                  <strong>Confidential Evidence Isolation:</strong> Private finder notes never leave
                  the backend verification boundary.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
                <span>
                  <strong>Anti-Social-Engineering Guardrails:</strong> Agents are blocked from asking
                  for passwords, PINs, or financial card numbers.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
                <span>
                  <strong>Upload &amp; Prompt Hardening:</strong> Magic-byte image verification, Zod
                  schemas, rate limiting, and prompt-injection delimiters.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
                <span>
                  <strong>Single-Use Handover Codes:</strong> Cryptographic SHA-256 hashed codes
                  expire automatically after 60 minutes.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-4xl px-4 pb-20 sm:px-6">
        <h2 className="text-center font-display text-2xl font-bold text-[#F8FAFC]">
          Frequently Asked Questions
        </h2>
        <div className="mt-8 space-y-3">
          {FAQS.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={faq.q} className="glass-panel rounded-xl">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-semibold text-[#F8FAFC]"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#00D9FF] transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-slate-800 px-5 py-3.5 text-sm leading-relaxed text-slate-300">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
