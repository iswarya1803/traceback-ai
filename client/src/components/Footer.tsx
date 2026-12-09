import { ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="border-t border-slate-800/80 bg-[#060B18] py-10 text-sm text-slate-400">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
        <div>
          <p className="font-display text-base font-semibold text-[#F8FAFC]">
            TraceBack <span className="text-[#00D9FF]">AI</span> — Lost something? Let AI investigate.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Built for PromptWars × NIAT–Aurora • Powered by Gemini API, Cloud Firestore, Firebase Auth & Cloud Run
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-1 text-[#10B981]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Private Evidence Protected
          </span>
          <Link to="/demo" className="hover:text-[#00D9FF]">
            Interactive Demo
          </Link>
          <Link to="/dashboard" className="hover:text-[#00D9FF]">
            Investigation Hub
          </Link>
        </div>
      </div>
    </footer>
  );
}
