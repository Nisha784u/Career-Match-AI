import { motion, useReducedMotion } from 'framer-motion';

const toneColor = {
  good: 'hsl(var(--chart-5))',
  ok: 'hsl(var(--chart-3))',
  bad: 'hsl(var(--destructive))',
  primary: 'hsl(var(--primary))',
} as const;

function toneFor(score: number): keyof typeof toneColor {
  if (score >= 75) return 'good';
  if (score >= 50) return 'ok';
  return 'bad';
}

export function AnimatedScoreRing({
  score,
  label,
  size = 112,
  strokeWidth = 9,
  tone,
}: {
  score: number;
  label?: string;
  size?: number;
  strokeWidth?: number;
  tone?: keyof typeof toneColor;
}) {
  const reduce = useReducedMotion();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const color = toneColor[tone ?? toneFor(score)];

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="hsl(var(--secondary))"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference - (circumference * score) / 100 }}
          transition={{ duration: reduce ? 0 : 1, ease: [0.16, 1, 0.3, 1], delay: reduce ? 0 : 0.1 }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: reduce ? 0 : 0.5, duration: 0.3 }}
            className="font-display text-2xl font-bold"
          >
            {score}
          </motion.div>
          {label && <div className="text-[9px] uppercase tracking-wider text-muted-foreground">{label}</div>}
        </div>
      </div>
    </div>
  );
}
