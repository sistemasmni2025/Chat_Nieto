// Marquesina de noticias del sector (modo ambiente).
export default function MarqueeNews({ newsData }) {
  const items = [...newsData, ...newsData];
  return (
    <div className="w-full overflow-hidden border-y border-line bg-surface/50 py-2.5 backdrop-blur-md">
      <div className="marquee-container text-[10px] font-bold uppercase tracking-[0.2em] text-muted">
        <div className="marquee-content">
          {items.map((item, idx) => (
            <span key={idx} className="mx-6 inline-flex items-center gap-2">
              <span className="h-1 w-1 animate-ping rounded-full bg-accent" />
              {item}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
