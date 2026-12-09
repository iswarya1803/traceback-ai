import { motion } from 'framer-motion';

interface LoadingScreenProps {
  statusText: string;
}

export function LoadingScreen({ statusText }: LoadingScreenProps) {
  const particles = [
    { id: 1, x: '18%', y: '28%', delay: 0 },
    { id: 2, x: '78%', y: '24%', delay: 0.3 },
    { id: 3, x: '25%', y: '72%', delay: 0.6 },
    { id: 4, x: '74%', y: '68%', delay: 0.9 }
  ];

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060B18] cyber-grid px-6"
    >
      {/* Floating Evidence Particles */}
      {particles.map((p) => (
        <motion.div
          key={p.id}
          initial={{ opacity: 0.15, scale: 0.8 }}
          animate={{ opacity: [0.2, 0.7, 0.2], y: [-8, 8, -8] }}
          transition={{ duration: 2.6, repeat: Infinity, delay: p.delay }}
          style={{ left: p.x, top: p.y }}
          className="pointer-events-none absolute h-2.5 w-2.5 rounded-full bg-[#00D9FF]/60 shadow-glow"
        />
      ))}

      {/* Fingerprint Scanner + Animated Magnifying Glass */}
      <div className="relative flex h-36 w-36 items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
          className="absolute inset-0 rounded-full border border-dashed border-[#00D9FF]/50"
        />
        <motion.div
          animate={{ scale: [0.95, 1.06, 0.95], opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 1.8, repeat: Infinity }}
          className="absolute inset-3 rounded-full border-2 border-[#8B5CF6]/50"
        />

        {/* SVG Fingerprint + Magnifying Glass */}
        <svg
          viewBox="0 0 100 100"
          className="h-24 w-24 text-[#00D9FF]"
          aria-hidden="true"
        >
          <path
            d="M35 55c0-10 7-18 15-18s15 8 15 18"
            fill="none"
            stroke="#8B5CF6"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M41 58c0-6 4-11 9-11s9 5 9 11"
            fill="none"
            stroke="#00D9FF"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle
            cx="47"
            cy="47"
            r="22"
            fill="none"
            stroke="#00D9FF"
            strokeWidth="3"
          />
          <line
            x1="63"
            y1="63"
            x2="82"
            y2="82"
            stroke="#10B981"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </svg>

        {/* Scanning Beam */}
        <motion.div
          animate={{ y: [-28, 28, -28] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute left-6 right-6 h-0.5 bg-gradient-to-r from-transparent via-[#00D9FF] to-transparent"
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="mt-6 text-center"
      >
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">
          TraceBack <span className="text-[#00D9FF]">AI</span>
        </h1>
        <p className="mt-2 font-mono text-xs uppercase tracking-widest text-[#00D9FF]/90">
          {statusText}
        </p>
      </motion.div>
    </div>
  );
}
