import { useState, useRef } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip as RechartsTooltip, ResponsiveContainer,
} from 'recharts';
import { Download, BarChart2, Table } from 'lucide-react';

// Visor de resultados: tabla + gráfica con descarga (CSV / PNG HD).
export default function MessageDataViewer({ registros, tiempos, sql_query, total_registros }) {
  const [activeView, setActiveView] = useState('table');
  const chartContainerRef = useRef(null);

  if (!registros || registros.length === 0) return null;

  const downloadCSV = async () => {
    if (sql_query && total_registros > registros.length) {
      try {
        const resp = await fetch('http://localhost:8000/api/export', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: sql_query }),
        });
        if (!resp.ok) throw new Error('Falló exportación completa');
        const blob = await resp.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `reporte_nieto_completo_${Date.now()}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return;
      } catch (err) {
        console.warn('Fallo exportación desde BD, usando fallback local', err);
      }
    }

    const keys = Object.keys(registros[0]);
    const csvContent = [
      keys.join(','),
      ...registros.map((row) =>
        keys.map((k) => {
          const val = row[k] === null ? '' : String(row[k]);
          return val.includes(',') ? `"${val}"` : val;
        }).join(',')
      ),
    ].join('\n');

    const blob = new Blob(['﻿', csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `datos_nieto_local_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const downloadPNG = () => {
    if (!chartContainerRef.current) return;
    const svgElement = chartContainerRef.current.querySelector('svg');
    if (!svgElement) return;

    try {
      const scale = 3;
      const rect = svgElement.getBoundingClientRect();
      const clone = svgElement.cloneNode(true);
      if (!clone.getAttribute('viewBox')) {
        clone.setAttribute('viewBox', `0 0 ${rect.width} ${rect.height}`);
      }
      clone.setAttribute('width', rect.width * scale);
      clone.setAttribute('height', rect.height * scale);
      clone.style.backgroundColor = '#ffffff';

      const serializer = new XMLSerializer();
      let svgString = serializer.serializeToString(clone);
      if (!svgString.includes('xmlns=')) {
        svgString = svgString.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
      }

      const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = rect.width * scale;
        canvas.height = rect.height * scale;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL('image/png', 1.0);
        const link = document.createElement('a');
        link.download = `grafica_nieto_HD_${Date.now()}.png`;
        link.href = pngUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      };
      img.src = url;
    } catch (error) {
      console.error('Error convirtiendo SVG a PNG:', error);
    }
  };

  let stringKey = null;
  let numberKey = null;
  const sample = registros.find((r) => r);
  if (sample) {
    for (const key of Object.keys(sample)) {
      if (typeof sample[key] === 'string' && !stringKey) stringKey = key;
      if (typeof sample[key] === 'number' && !numberKey) numberKey = key;
    }
  }
  const canChart = stringKey && numberKey && registros.length > 1;

  const tabBtn = (active) =>
    `flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-all ${
      active
        ? 'bg-surface2 text-accent shadow-sm'
        : 'text-muted hover:text-ink'
    }`;

  return (
    <div className="glass-card mt-4 w-full overflow-hidden rise-in">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div className="flex rounded-lg bg-black/5 p-1 dark:bg-white/5">
          <button onClick={() => setActiveView('table')} className={tabBtn(activeView === 'table')}>
            <Table className="h-3.5 w-3.5" /> Tabla
          </button>
          {canChart && (
            <button onClick={() => setActiveView('chart')} className={tabBtn(activeView === 'chart')}>
              <BarChart2 className="h-3.5 w-3.5" /> Gráfica
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="flex gap-3 text-[10px] font-bold text-faint tnum">
            {tiempos && <span>IA {tiempos.ia_segundos}s</span>}
            {tiempos && <span>BD {tiempos.bd_segundos}s</span>}
            <span>
              {total_registros && total_registros > registros.length
                ? `${total_registros} filas (Top ${registros.length})`
                : `${registros.length} filas`}
            </span>
          </div>
          <div className="h-4 w-px bg-line" />
          <button
            onClick={activeView === 'table' ? downloadCSV : downloadPNG}
            className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-bold text-ink shadow-sm transition-colors hover:text-accent"
          >
            <Download className="h-3.5 w-3.5" />
            {activeView === 'table' ? 'CSV' : 'PNG'}
          </button>
        </div>
      </div>

      <div className="relative">
        {activeView === 'table' ? (
          <div className="scrollbar-thin max-h-[300px] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 bg-surface2 text-[10px] font-bold uppercase text-muted backdrop-blur-md">
                <tr>
                  {Object.keys(registros[0]).map((k) => (
                    <th key={k} className="whitespace-nowrap border-b border-line px-4 py-3">{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {registros.slice(0, 50).map((fila, idx) => (
                  <tr key={idx} className="border-b border-line transition-colors hover:bg-accent/5">
                    {Object.values(fila).map((val, cellIdx) => (
                      <td key={cellIdx} className="max-w-[160px] truncate whitespace-nowrap px-4 py-2.5 text-ink tnum">
                        {val === null ? <span className="italic text-faint">null</span> : String(val)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div ref={chartContainerRef} className="h-[260px] w-full p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={registros.slice(0, 20)} margin={{ top: 10, right: 10, left: -18, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--o-line)" />
                <XAxis dataKey={stringKey} tick={{ fontSize: 9, fill: 'var(--o-muted)' }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 9, fill: 'var(--o-muted)' }} tickLine={false} axisLine={false} />
                <RechartsTooltip
                  cursor={{ fill: 'var(--o-accent)', fillOpacity: 0.06 }}
                  contentStyle={{
                    background: 'var(--o-surface-strong)',
                    borderRadius: '12px',
                    border: '1px solid var(--o-glass-border)',
                    fontSize: '11px',
                    color: 'var(--o-ink)',
                    backdropFilter: 'blur(12px)',
                  }}
                />
                <defs>
                  <linearGradient id="orbisBar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--o-accent)" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="var(--o-brand)" stopOpacity={0.85} />
                  </linearGradient>
                </defs>
                <Bar dataKey={numberKey} fill="url(#orbisBar)" radius={[5, 5, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
