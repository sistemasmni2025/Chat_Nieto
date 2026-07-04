import { Loader2 } from 'lucide-react';

// Burbuja de estado mientras Orbis procesa: rota facts/noticias.
export default function StatusBubble({ newsIndex, newsData }) {
  return (
    <div className="glass-card flex max-w-[300px] flex-col items-start gap-1 rounded-2xl px-4 py-2.5 shadow-md rise-in">
      <div className="flex items-center gap-1.5">
        <Loader2 className="h-3 w-3 animate-spin text-accent" />
        <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted">
          Procesando
        </span>
      </div>
      <div className="flex min-h-[24px] items-center">
        <p className="text-[11px] italic leading-tight text-muted transition-opacity duration-500">
          “{newsData[newsIndex]}”
        </p>
      </div>
    </div>
  );
}
