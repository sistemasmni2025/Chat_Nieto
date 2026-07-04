import { Sun, Moon } from 'lucide-react';

// Interruptor de tema claro/oscuro con transición suave del pulgar.
export default function ThemeToggle({ isDark, onToggle }) {
  return (
    <button
      onClick={onToggle}
      title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      aria-label="Cambiar tema"
      className="relative flex h-9 w-[62px] items-center rounded-full border border-line bg-surface backdrop-blur-md shadow-sm transition-all hover:border-accent/40"
    >
      <span
        className="absolute flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-brand to-accent text-white shadow-md transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ transform: isDark ? 'translateX(30px)' : 'translateX(3px)' }}
      >
        {isDark ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
      </span>
      <Sun className="absolute left-2 h-3.5 w-3.5 text-faint" />
      <Moon className="absolute right-2 h-3.5 w-3.5 text-faint" />
    </button>
  );
}
