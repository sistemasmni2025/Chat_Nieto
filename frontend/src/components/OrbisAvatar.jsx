import { useEffect, useRef } from 'react';
import { orbisAudio } from '../lib/audio';

// ================================================================
// OrbisAvatar — Identidad de Orbis (WebM) + reactividad de audio.
// El anillo/aura pulsan con el nivel real de voz (habla) o del micro
// (escucha), escrito como CSS var --lvl para animar sin re-render.
// ================================================================

const SIZES = {
  small: { box: 56, ring: 3 },
  medium: { box: 104, ring: 4 },
  large: { box: 208, ring: 6 },
};

// Color del aura según el estado emocional
const AURA = {
  idle: ['var(--o-brand)', 'var(--o-accent)'],
  happy: ['var(--o-accent)', 'var(--o-accent-2)'],
  listening: ['var(--o-accent-2)', 'var(--o-accent)'],
  thinking: ['var(--o-brand)', 'var(--o-accent-2)'],
  error: ['var(--o-danger)', 'var(--o-danger)'],
  sad: ['var(--o-faint)', 'var(--o-muted)'],
};

export default function OrbisAvatar({ emotion = 'idle', size = 'large' }) {
  const rootRef = useRef(null);
  const videoRef = useRef(null);
  const { box, ring } = SIZES[size] || SIZES.large;

  // Suscripción al motor de audio → escribe --lvl en el nodo raíz
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const unsub = orbisAudio.subscribe((level) => {
      el.style.setProperty('--lvl', level.toFixed(3));
    });
    return () => {
      unsub();
      el.style.setProperty('--lvl', '0');
    };
  }, []);

  // Autoplay robusto: algunos navegadores no arrancan el WebM aunque sea
  // muted. Forzamos play() al montar, al cargar datos y al recuperar foco.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = true;
    const tryPlay = () => {
      const p = v.play();
      if (p && p.catch) p.catch(() => {});
    };
    tryPlay();
    v.addEventListener('loadeddata', tryPlay);
    v.addEventListener('canplay', tryPlay);
    document.addEventListener('visibilitychange', tryPlay);
    return () => {
      v.removeEventListener('loadeddata', tryPlay);
      v.removeEventListener('canplay', tryPlay);
      document.removeEventListener('visibilitychange', tryPlay);
    };
  }, [emotion]);

  const isActive = emotion === 'happy' || emotion === 'listening';
  const dimmed = emotion === 'error' || emotion === 'sad';
  const videoFile = emotion === 'idle' ? '/orbis-idle.webm?v=3' : '/orbis-thinking.webm?v=3';
  const [c1, c2] = AURA[emotion] || AURA.idle;

  return (
    <div
      ref={rootRef}
      className="relative flex items-center justify-center animate-floating"
      style={{ width: box, height: box, '--lvl': 0 }}
    >
      {/* Aura reactiva — respira en idle, pulsa con la voz al hablar/escuchar */}
      <div
        className={emotion === 'idle' ? 'animate-breathe' : ''}
        style={{
          position: 'absolute',
          inset: '-22%',
          borderRadius: '9999px',
          background: `radial-gradient(circle, ${c1} 0%, ${c2} 45%, transparent 70%)`,
          filter: `blur(${Math.round(box * 0.14)}px)`,
          opacity: isActive
            ? 'calc(0.25 + var(--lvl) * 0.75)'
            : dimmed
            ? 0.15
            : 0.4,
          transform: 'scale(calc(1 + var(--lvl) * 0.32))',
          transition: 'opacity 0.4s ease',
          pointerEvents: 'none',
        }}
      />

      {/* Anillos orbitales — energía "viva" de la IA */}
      <svg
        viewBox="0 0 200 200"
        className="absolute inset-0 h-full w-full pointer-events-none"
        style={{ opacity: dimmed ? 0.2 : 0.55 }}
      >
        <circle
          className="animate-spin-slow origin-center"
          style={{ transformOrigin: 'center' }}
          cx="100" cy="100" r="94" fill="none"
          stroke={c2} strokeWidth="1" strokeDasharray="3 14" opacity="0.6"
        />
        <circle
          className="animate-spin-rev origin-center"
          style={{ transformOrigin: 'center' }}
          cx="100" cy="100" r="86" fill="none"
          stroke={c1} strokeWidth="1.2" strokeDasharray="2 20" opacity="0.4"
        />
      </svg>

      {/* Halo reactivo que se expande con el nivel (habla/escucha) */}
      {isActive && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '9999px',
            border: `1.5px solid ${c1}`,
            opacity: 'calc(var(--lvl) * 0.8)',
            transform: 'scale(calc(1.02 + var(--lvl) * 0.35))',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Núcleo circular con el WebM — la identidad de Orbis */}
      <div
        className="relative rounded-full overflow-hidden z-10 flex items-center justify-center"
        style={{
          width: '86%',
          height: '86%',
          border: `${ring}px solid var(--o-glass-hi)`,
          background: 'var(--o-surface-strong)',
          boxShadow: 'var(--o-shadow-float)',
          filter: dimmed ? 'grayscale(0.85) brightness(0.85)' : 'none',
          transform: isActive
            ? 'scale(calc(1 + var(--lvl) * 0.06))'
            : 'scale(1)',
        }}
      >
        <div
          className="absolute inset-0 rounded-full z-10 pointer-events-none"
          style={{ boxShadow: 'inset 0 4px 14px rgba(0,0,0,0.12)' }}
        />
        <video
          key={videoFile}
          ref={videoRef}
          src={videoFile}
          autoPlay
          loop
          muted
          playsInline
          className="w-full h-full object-cover object-center pointer-events-none"
          style={{ transform: 'scale(1.22)' }}
        />
      </div>
    </div>
  );
}
