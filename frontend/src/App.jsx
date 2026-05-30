import { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Plus, PanelLeft, MessageSquare, Send, Zap, Bot, Database, Code, Shield, Brain,
  Globe, ChevronDown, Paperclip, ArrowUp, FileUp, HardDrive, Image as ImageIcon,
  Laptop, FileText, Check, User, Trash2, Download, BarChart2, Table, ImagePlus,
  Square, FileSpreadsheet, FileImage, FileCode, File as FileIcon, Mic, MicOff,
  Loader2, Volume2, VolumeX, Keyboard, RefreshCw, X, Clock, HelpCircle
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer } from 'recharts';
import html2canvas from 'html2canvas';

const DEFAULT_NEWS = [
  "México alcanzó cifra récord de producción automotriz en 2026.",
  "Estrategia: El sector se mueve hacia los Software-Defined Vehicles (SDVs).",
  "Tecnología: Los Smart Tires con IoT ya son prioridad para flotas logísticas.",
  "Dato Curioso: Michelin produjo su primera llanta para bicicleta en 1891.",
  "Logística: El 88% de las exportaciones automotrices de México van a Norteamérica."
];

// --- COMPONENTE DE AUDIO: CHIMES SINTETIZADOS CON WEB AUDIO API ---
const playSystemSound = (type) => {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();

    if (type === 'start') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'triangle';

      osc1.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
      osc1.frequency.exponentialRampToValueAtTime(783.99, ctx.currentTime + 0.15); // G5

      osc2.frequency.setValueAtTime(261.63, ctx.currentTime); // C4
      osc2.frequency.exponentialRampToValueAtTime(392.00, ctx.currentTime + 0.15); // G4

      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start();
      osc2.start();
      osc1.stop(ctx.currentTime + 0.35);
      osc2.stop(ctx.currentTime + 0.35);
    } else if (type === 'success') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(659.25, ctx.currentTime); // E5
      osc.frequency.setValueAtTime(880.00, ctx.currentTime + 0.08); // A5

      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    }
  } catch (e) {
    console.warn("AudioContext bloqueado o no disponible:", e);
  }
};

// --- VISUALIZADOR DE DATOS DE ORBIS (RECHARTS + TABLAS) ---
const MessageDataViewer = ({ registros, tiempos, sql_query, total_registros }) => {
  const [activeView, setActiveView] = useState('table');
  const chartContainerRef = useRef(null);

  if (!registros || registros.length === 0) return null;

  const downloadCSV = async () => {
    if (sql_query && total_registros > registros.length) {
      try {
        const resp = await fetch('http://localhost:8000/api/export', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: sql_query })
        });
        if (!resp.ok) throw new Error("Falló exportación completa");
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
        console.warn("Fallo exportación desde BD, usando fallback local", err);
      }
    }

    const keys = Object.keys(registros[0]);
    const csvContent = [
      keys.join(','),
      ...registros.map(row => keys.map(k => {
        const val = row[k] === null ? '' : String(row[k]);
        return val.includes(',') ? `"${val}"` : val;
      }).join(','))
    ].join('\n');

    const blob = new Blob(['\ufeff', csvContent], { type: 'text/csv;charset=utf-8;' });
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
    if (!svgElement) {
      console.error("No se encontró SVG de la gráfica");
      return;
    }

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
      console.error("Error convirtiendo SVG a PNG:", error);
    }
  };

  let stringKey = null;
  let numberKey = null;

  if (registros.length > 0) {
    const sample = registros.find(r => r);
    if (sample) {
      for (const key of Object.keys(sample)) {
        if (typeof sample[key] === 'string' && !stringKey) stringKey = key;
        if (typeof sample[key] === 'number' && !numberKey) numberKey = key;
      }
    }
  }

  const canChart = stringKey && numberKey && registros.length > 1;

  return (
    <div className="mt-4 glass-card overflow-hidden animate-in fade-in duration-300 w-full">
      <div className="px-4 py-3 border-b border-black/5 flex justify-between items-center flex-wrap gap-2 bg-black/2">
        <div className="flex bg-black/5 p-1 rounded-lg">
          <button
            onClick={() => setActiveView('table')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-all ${activeView === 'table' ? 'bg-white text-cyan-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
          >
            <Table className="w-3.5 h-3.5" /> Tabla
          </button>
          {canChart && (
            <button
              onClick={() => setActiveView('chart')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-all ${activeView === 'chart' ? 'bg-white text-cyan-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
            >
              <BarChart2 className="w-3.5 h-3.5" /> Gráfica
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="flex gap-3 text-[10px] font-bold text-slate-500">
            {tiempos && <span>IA: {tiempos.ia_segundos}s</span>}
            {tiempos && <span>DB: {tiempos.bd_segundos}s</span>}
            <span>Filas: {total_registros && total_registros > registros.length ? `${total_registros} (Top ${registros.length})` : registros.length}</span>
          </div>
          <div className="w-px h-4 bg-black/10"></div>
          {activeView === 'table' ? (
            <button onClick={downloadCSV} className="flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-cyan-500 transition-colors bg-white border border-black/10 px-2.5 py-1.5 rounded-lg shadow-sm">
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
          ) : (
            <button onClick={downloadPNG} className="flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-cyan-500 transition-colors bg-white border border-black/10 px-2.5 py-1.5 rounded-lg shadow-sm">
              <Download className="w-3.5 h-3.5" />
              PNG
            </button>
          )}
        </div>
      </div>

      <div className="bg-transparent relative">
        {activeView === 'table' ? (
          <div className="overflow-x-auto max-h-[300px] scrollbar-thin">
            <table className="w-full text-xs text-left">
              <thead className="text-[10px] uppercase bg-black/5 text-slate-500 sticky top-0 backdrop-blur-md z-10 font-bold">
                <tr>
                  {Object.keys(registros[0]).map((k) => (
                    <th key={k} className="px-4 py-3 border-b border-black/5 whitespace-nowrap">{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {registros.slice(0, 50).map((fila, idx) => (
                  <tr key={idx} className="hover:bg-cyan-500/5 transition-colors">
                    {Object.values(fila).map((val, cellIdx) => (
                      <td key={cellIdx} className="px-4 py-2.5 whitespace-nowrap text-slate-700 max-w-[150px] truncate">
                        {val === null ? <span className="text-slate-400 italic">null</span> : String(val)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="w-full h-[250px] p-4 bg-transparent" ref={chartContainerRef}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={registros.slice(0, 20)} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(0,0,0,0.05)" />
                <XAxis dataKey={stringKey} tick={{ fontSize: 9, fill: '#64748b' }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 9, fill: '#64748b' }} tickLine={false} axisLine={false} />
                <RechartsTooltip cursor={{ fill: 'rgba(0,0,0,0.02)' }} contentStyle={{ backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: '12px', border: '1px solid rgba(0,0,0,0.1)', fontSize: '10px' }} />
                <Bar dataKey={numberKey} fill="url(#colorCyanPurple)" radius={[4, 4, 0, 0]} maxBarSize={40} />
                <defs>
                  <linearGradient id="colorCyanPurple" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#a855f7" stopOpacity={0.8} />
                  </linearGradient>
                </defs>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
};

// --- BOLA DE FACTOS / NOTICIAS ---
const OrbisStatusBubble = ({ isLoading, newsIndex, newsData }) => {
  if (!isLoading) return null;

  return (
    <div className="flex flex-col items-start gap-1 px-4 py-2.5 glass-card animate-in slide-in-from-bottom-2 duration-300 max-w-[280px] shadow-md border-cyan-500/10">
      <div className="flex items-center gap-1.5">
        <Loader2 className="w-3 h-3 text-cyan-500 animate-spin" />
        <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Procesando...</span>
      </div>
      <div className="min-h-[24px] flex items-center">
        <p className="text-[10px] leading-tight text-slate-600 transition-opacity duration-500 italic">
          "{newsData[newsIndex]}"
        </p>
      </div>
    </div>
  );
};

// --- CARA DE ORBIS (RECONVERSIÓN MULTIPLATAFORMA: VIDEO 3D EN WEB / MASCOTA SVG INTERACTIVA EN MÓVIL) ---
const OrbisFace = ({ emotion, size = 'large', isMobile: isMobileProp }) => {
  const [localIsMobile, setLocalIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => {
      setLocalIsMobile(window.innerWidth < 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const activeIsMobile = isMobileProp !== undefined ? isMobileProp : localIsMobile;

  if (!activeIsMobile) {
    // === WEB / DESKTOP VERSION: RENDER THE ORIGINAL BEAUTIFUL 3D WEBM VIDEO AVATAR ===
    const isSmall = size === 'small';
    const isMedium = size === 'medium';

    // Determine which video to play based on emotion state (added ?v=2 to clear browser cache)
    const videoFile = emotion === 'idle' ? '/orbis-idle.webm?v=2' : '/orbis-thinking.webm?v=2';

    const getAnimationClass = () => {
      switch (emotion) {
        case 'idle': return 'animate-floating';
        case 'error':
        case 'sad': return 'grayscale opacity-80 scale-95';
        default: return 'scale-[1.05] drop-shadow-[0_0_20px_rgba(34,211,238,0.3)]';
      }
    };

    const containerSizeClass = isSmall ? 'w-14 h-14' : (isMedium ? 'w-24 h-24 mb-2' : 'w-48 h-48 mb-6');
    const borderClass = isSmall ? 'border-[3px]' : 'border-[6px]';
    const videoScaleClass = isSmall ? 'scale-[1.4]' : 'scale-[1.25]';

    return (
      <div className={`relative flex items-center justify-center transition-all duration-500 ease-in-out ${containerSizeClass} ${getAnimationClass()}`}>

        {/* Circular Avatar Container */}
        <div className={`relative w-full h-full rounded-full overflow-hidden ${borderClass} border-white bg-white shadow-[0_10px_25px_rgba(0,0,0,0.15)] z-10 flex items-center justify-center ring-4 ring-slate-100/50`}>

          {/* Inner shadow for slight depth */}
          <div className="absolute inset-0 shadow-[inset_0_4px_10px_rgba(0,0,0,0.05)] rounded-full z-10 pointer-events-none"></div>

          {/* The Video */}
          <video
            key={videoFile}
            src={videoFile}
            autoPlay
            loop
            muted
            playsInline
            className={`w-full h-full object-cover object-center ${videoScaleClass} z-0 pointer-events-none`}
          />
        </div>

      </div>
    );
  }

  // === MOBILE VERSION: RENDER THE SPECTACULAR SAMSUNG SMART TV VOICE ASSISTANT GLOWING ENERGY ORB ===
  const isSmall = size === 'small';
  const isMedium = size === 'medium';

  const getSizeClass = () => {
    if (isSmall) return 'w-12 h-12';
    if (isMedium) return 'w-24 h-24';
    return 'w-36 h-36 sm:w-44 sm:h-44';
  };

  const getAnimationClass = () => {
    switch (emotion) {
      case 'idle': return 'animate-floating';
      case 'listening': return 'scale-[1.08]';
      case 'thinking': return 'scale-[1.02]';
      case 'error':
      case 'sad': return 'grayscale opacity-75 scale-95';
      default: return 'scale-[1.05]';
    }
  };

  return (
    <div className={`relative flex items-center justify-center transition-all duration-500 ease-in-out ${getSizeClass()} ${getAnimationClass()}`}>
      
      {/* 1. SCI-FI RADIANT BACKDROP GLOW */}
      <div className={`absolute inset-0 rounded-full blur-[30px] opacity-70 transition-all duration-700
        ${emotion === 'listening' ? 'bg-orange-500/40 animate-pulse' :
          emotion === 'thinking' ? 'bg-purple-600/40 animate-pulse' :
          emotion === 'happy' ? 'bg-cyan-400/40' : 'bg-cyan-500/10'}`}
      ></div>

      {/* 2. THE FUTURISTIC ENERGY ORB CONTROLLER */}
      <svg 
        viewBox="0 0 200 200" 
        className="w-full h-full z-10 transition-all duration-500"
      >
        <defs>
          {/* Intense Neon Glow Filters */}
          <filter id="energyGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="8" result="blur1" />
            <feGaussianBlur stdDeviation="16" result="blur2" />
            <feMerge>
              <feMergeNode in="blur2" />
              <feMergeNode in="blur1" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* Premium Radial Energy Gradients */}
          <radialGradient id="cyanEnergy" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="25%" stopColor="#22d3ee" stopOpacity="0.95" />
            <stop offset="65%" stopColor="#0891b2" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#1e293b" stopOpacity="0" />
          </radialGradient>

          <radialGradient id="purpleEnergy" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="30%" stopColor="#c084fc" stopOpacity="0.95" />
            <stop offset="70%" stopColor="#7e22ce" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
          </radialGradient>

          <radialGradient id="listeningEnergy" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="20%" stopColor="#fdba74" stopOpacity="0.95" />
            <stop offset="60%" stopColor="#f97316" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#1e1b4b" stopOpacity="0" />
          </radialGradient>

          <radialGradient id="errorEnergy" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fee2e2" stopOpacity="1" />
            <stop offset="35%" stopColor="#f87171" stopOpacity="0.9" />
            <stop offset="75%" stopColor="#b91c1c" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#1e293b" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Orbit Ring A (Clockwise spinning particles) */}
        <circle 
          cx="100" 
          cy="100" 
          r="80" 
          fill="none" 
          stroke={
            emotion === 'listening' ? '#fdba74' : 
            emotion === 'thinking' ? '#c084fc' : '#22d3ee'
          }
          strokeWidth="1.5" 
          strokeDasharray="4 16" 
          opacity="0.5" 
          className="animate-spin origin-center" 
          style={{ animationDuration: '24s', transformOrigin: 'center' }} 
        />

        {/* Orbit Ring B (Counter-clockwise spinning particles) */}
        <circle 
          cx="100" 
          cy="100" 
          r="70" 
          fill="none" 
          stroke={
            emotion === 'listening' ? '#f97316' : 
            emotion === 'thinking' ? '#a855f7' : '#3b82f6'
          }
          strokeWidth="1" 
          strokeDasharray="2 10" 
          opacity="0.4" 
          className="animate-spin-reverse origin-center" 
          style={{ animationDuration: '18s', transformOrigin: 'center' }} 
        />

        {/* The Core Liquid Energy Orb */}
        <circle 
          cx="100" 
          cy="100" 
          r={emotion === 'listening' ? 52 : (emotion === 'thinking' ? 44 : 48)} 
          fill={
            emotion === 'error' || emotion === 'sad' ? 'url(#errorEnergy)' : 
            emotion === 'listening' ? 'url(#listeningEnergy)' :
            emotion === 'thinking' ? 'url(#purpleEnergy)' : 'url(#cyanEnergy)'
          }
          filter="url(#energyGlow)"
          className="transition-all duration-700 origin-center"
          style={{ transformOrigin: 'center' }}
        />

        {/* Morphing Nebula Layer 1 */}
        <circle 
          cx="96" 
          cy="96" 
          r="26" 
          fill={emotion === 'thinking' ? "rgba(168, 85, 247, 0.4)" : "rgba(34, 211, 238, 0.4)"} 
          style={{ mixBlendMode: 'screen' }} 
          className="animate-pulse" 
          style={{ animationDuration: '3s' }}
        />
        
        {/* Morphing Nebula Layer 2 */}
        <circle 
          cx="104" 
          cy="104" 
          r="22" 
          fill={emotion === 'listening' ? "rgba(249, 115, 22, 0.3)" : "rgba(139, 92, 246, 0.3)"} 
          style={{ mixBlendMode: 'screen' }} 
          className="animate-pulse" 
          style={{ animationDuration: '2.5s', animationDelay: '0.7s' }}
        />

        {/* Dynamic Sinusoidal Waveforms (flowing through the center when listening or active) */}
        {(emotion === 'listening' || emotion === 'happy') && (
          <g filter="url(#energyGlow)">
            {/* Wave A (Cyan Fast Wave) */}
            <path 
              d="M -40 100 Q -20 80, 0 100 T 40 100 T 80 100 T 120 100 T 160 100 T 200 100 T 240 100" 
              fill="none" 
              stroke="#22d3ee" 
              strokeWidth="2.5" 
              strokeLinecap="round" 
              className="animate-wave-flow" 
            />
            {/* Wave B (Orange/Purple Slow Wave, shifted phase) */}
            <path 
              d="M -40 100 Q -20 120, 0 100 T 40 100 T 80 100 T 120 100 T 160 100 T 200 100 T 240 100" 
              fill="none" 
              stroke={emotion === 'listening' ? '#fdba74' : '#c084fc'} 
              strokeWidth="1.5" 
              strokeLinecap="round" 
              opacity="0.8" 
              className="animate-wave-flow-reverse" 
            />
          </g>
        )}
      </svg>
    </div>
  );
};

// --- COMPONENTE DE ADJUNTOS EN CHAT ---
const AttachmentPill = ({ filePath }) => {
  const filename = filePath.split(/[/\\]/).pop();
  const ext = filename.includes('.') ? filename.split('.').pop().toLowerCase() : '';

  let Icon = FileIcon;
  let bgColor = "bg-slate-100";
  let textColor = "text-slate-700";
  let borderColor = "border-slate-200";

  if (['xls', 'xlsx', 'csv', 'ods'].includes(ext)) {
    Icon = FileSpreadsheet;
    bgColor = "bg-emerald-50";
    textColor = "text-emerald-700";
    borderColor = "border-emerald-200";
  } else if (['doc', 'docx', 'txt', 'pdf'].includes(ext)) {
    Icon = FileText;
    bgColor = "bg-blue-50";
    textColor = "text-blue-700";
    borderColor = "border-blue-200";
  } else if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) {
    Icon = FileImage;
    bgColor = "bg-purple-50";
    textColor = "text-purple-700";
    borderColor = "border-purple-200";
  }

  return (
    <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl border shadow-sm w-max ${bgColor} ${textColor} ${borderColor}`}>
      <Icon className="w-3.5 h-3.5" />
      <span className="text-[10px] font-bold truncate max-w-[120px]">{filename}</span>
    </div>
  );
};

// --- MARQUESINA ROTATIVA (NOTICIAS EN MODO AMBIENTE) ---
const MarqueeNews = ({ newsData }) => {
  return (
    <div className="w-full py-2.5 bg-white/30 backdrop-blur-md border-y border-black/5 overflow-hidden">
      <div className="marquee-container text-[10px] font-bold text-slate-500/80 tracking-widest uppercase">
        <div className="marquee-content flex gap-12">
          {newsData.map((item, idx) => (
            <span key={idx} className="flex items-center gap-2">
              <span className="w-1 h-1 bg-cyan-400 rounded-full animate-ping"></span>
              {item}
            </span>
          ))}
          {newsData.map((item, idx) => (
            <span key={`dup-${idx}`} className="flex items-center gap-2">
              <span className="w-1 h-1 bg-cyan-400 rounded-full animate-ping"></span>
              {item}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

export default function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const abortControllerRef = useRef(null);

  const [emotion, setEmotion] = useState('idle');
  const fileInputRef = useRef(null);
  const [attachedFiles, setAttachedFiles] = useState([]);

  const [showModelos, setShowModelos] = useState(false);
  const [deepThink, setDeepThink] = useState(false);
  const [modeloActual, setModeloActual] = useState('Razonamiento');
  const [newsIndex, setNewsIndex] = useState(0);
  const [newsData, setNewsData] = useState(DEFAULT_NEWS);

  // --- Voice Feedback & Synthesis ---
  const [voiceFeedbackEnabled, setVoiceFeedbackEnabled] = useState(true);
  const currentAudioRef = useRef(null);

  // --- Voice Recording (Whisper) ---
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const streamRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  // --- Clock State for Ambient Mode ---
  const [currentTime, setCurrentTime] = useState(new Date());

  // --- UI Presentation View Mode ---
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const [chatHistory, setChatHistory] = useState(() => {
    try {
      const saved = localStorage.getItem('chatNieto_history');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });
  const [currentChatId, setCurrentChatId] = useState(null);

  const modelosRef = useRef(null);
  const endOfMessagesRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const isHoldingRef = useRef(false);

  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Reloj digital
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // RSS News Ticker
  useEffect(() => {
    const fetchNews = async () => {
      try {
        const resp = await fetch('http://localhost:8000/api/news');
        if (resp.ok) {
          const data = await resp.json();
          if (data && data.length > 0) setNewsData(data);
        }
      } catch (err) {
        console.warn("No se cargaron noticias dinámicas RSS, usando fallback.");
      }
    };
    fetchNews();
  }, []);

  useEffect(() => {
    let interval;
    if (isLoading) {
      interval = setInterval(() => {
        setNewsIndex(prev => (prev + 1) % newsData.length);
      }, 8000);
    } else {
      setNewsIndex(prev => Math.floor(Math.random() * newsData.length));
    }
    return () => clearInterval(interval);
  }, [isLoading, newsData]);

  // Click outside model selector
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (modelosRef.current && !modelosRef.current.contains(event.target)) setShowModelos(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Save history to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('chatNieto_history', JSON.stringify(chatHistory));
    } catch (e) {
      console.warn("Límite de almacenamiento excedido para historial.");
    }
  }, [chatHistory]);

  // Sync current conversation back into history
  useEffect(() => {
    if (currentChatId && messages.length > 0) {
      setChatHistory(prev => prev.map(chat => {
        if (chat.id === currentChatId) {
          const cleanMsgs = messages.map(m => {
            if (m.registros && m.registros.length > 30) {
              return { ...m, registros: m.registros.slice(0, 30) }; // optimizar tamaño
            }
            return m;
          });
          return { ...chat, messages: cleanMsgs, updatedAt: Date.now() };
        }
        return chat;
      }));
    }
  }, [messages, currentChatId]);

  // Auto-scroll when messages update
  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading, isTranscribing]);

  // --- AUDIO SYNTHESIS & PLAYBACK ---
  const speakText = async (text) => {
    if (!voiceFeedbackEnabled) return;
    try {
      if (currentAudioRef.current) {
        currentAudioRef.current.pause();
      }

      // Limpieza de Markdown y Tablas para que la lectura de voz sea impecable
      const cleanText = text
        .replace(/\*\*|__/g, '')
        .replace(/#+\s/g, '')
        .replace(/`[^`]+`/g, '')
        .split('\n')
        .filter(line => !line.includes('|') && !line.includes('---'))
        .join(' ')
        .trim();

      if (!cleanText) return;

      // Usar endpoint Edge TTS de tu main.py (limitar caracteres razonablemente)
      const ttsUrl = `http://localhost:8000/api/tts?text=${encodeURIComponent(cleanText.substring(0, 400))}`;
      const audio = new Audio(ttsUrl);
      currentAudioRef.current = audio;

      audio.onplay = () => setEmotion('happy');
      audio.onended = () => setEmotion('idle');
      audio.onerror = () => setEmotion('sad');

      await audio.play();
    } catch (err) {
      console.warn("Fallo reproducción de TTS:", err);
      setEmotion('idle');
    }
  };

  // --- VOICE RECORDING PIPELINE (WHISPER) ---
  const startRecording = async () => {
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
    }

    try {
      playSystemSound('start');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        await processAudioBlob(audioBlob);
      };

      mediaRecorder.start();
      setIsRecording(true);
      setEmotion('listening');
    } catch (err) {
      console.error("Error micrófono:", err);
      alert("No se pudo acceder al micrófono. Por favor otorga los permisos necesarios.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);

      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    }
  };

  const handleMicPress = (e) => {
    if (e) {
      if (typeof e.preventDefault === 'function') e.preventDefault();
    }
    isHoldingRef.current = true;
    startRecording();
  };

  const handleMicRelease = (e) => {
    if (e) {
      if (typeof e.preventDefault === 'function') e.preventDefault();
    }
    if (isHoldingRef.current) {
      isHoldingRef.current = false;
      stopRecording();
    }
  };

  const processAudioBlob = async (audioBlob) => {
    setIsTranscribing(true);
    setEmotion('thinking');

    try {
      const formData = new FormData();
      formData.append('audio', audioBlob, 'grabacion_orbis.webm');

      const resp = await fetch('http://localhost:8000/api/transcribe', {
        method: 'POST',
        body: formData
      });

      if (!resp.ok) throw new Error("Error en transcripción");

      const data = await resp.json();
      const transcribedText = data.text?.trim();

      if (transcribedText) {
        await handleSubmit(null, transcribedText);
      } else {
        setEmotion('sad');
        setTimeout(() => setEmotion('idle'), 2000);
      }
    } catch (err) {
      console.error("Error de voz a texto:", err);
      setEmotion('error');
      setTimeout(() => setEmotion('idle'), 3000);
    } finally {
      setIsTranscribing(false);
    }
  };

  // --- SISTEMA GENERAL DE CHAT (POST A BACKEND) ---
  const handleNewChat = () => {
    if (abortControllerRef.current) abortControllerRef.current.abort();
    if (currentAudioRef.current) currentAudioRef.current.pause();
    setMessages([]);
    setCurrentChatId(null);
    setEmotion('idle');
    setIsLoading(false);
    setInput('');
    setAttachedFiles([]);
    setIsKeyboardOpen(false);
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      const newFiles = Array.from(e.target.files).map(f => ({ name: f.name, file: f }));
      setAttachedFiles(prev => [...prev, ...newFiles]);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e, directText = null) => {
    if (e?.preventDefault) e.preventDefault();
    if (currentAudioRef.current) currentAudioRef.current.pause();

    const textToSubmit = directText || input;
    if (!textToSubmit.trim() && attachedFiles.length === 0 || isLoading) return;

    setIsLoading(true);
    setEmotion('thinking');

    let uploadedPaths = [];
    if (attachedFiles.length > 0) {
      const formData = new FormData();
      attachedFiles.forEach(fileObj => {
        formData.append('files', fileObj.file);
      });

      try {
        const uploadResp = await fetch('http://localhost:8000/api/upload', {
          method: 'POST',
          body: formData
        });
        if (uploadResp.ok) {
          const uploadData = await uploadResp.json();
          uploadedPaths = uploadData.archivos_guardados || [];
        }
      } catch (err) {
        console.error("Error cargando archivos:", err);
      }
    }

    let userMessage = textToSubmit.trim();
    if (uploadedPaths.length > 0) {
      userMessage += `\n[ARCHIVOS ADJUNTOS POR EL USUARIO: ${uploadedPaths.join(', ')}]`;
    }

    if (!userMessage) userMessage = "Archivos cargados enviados.";

    if (!directText) setInput('');
    setAttachedFiles([]);

    const newMessages = [...messages, { id: Date.now(), role: 'user', content: userMessage }];
    setMessages(newMessages);

    // Crear ID de chat si no existe
    let currentId = currentChatId;
    if (!currentId) {
      currentId = Date.now().toString();
      setCurrentChatId(currentId);
      let title = userMessage.length > 25 ? userMessage.substring(0, 25) + '...' : userMessage;

      setChatHistory(prev => [{
        id: currentId,
        title: title,
        updatedAt: Date.now(),
        messages: newMessages
      }, ...prev]);
    }

    abortControllerRef.current = new AbortController();

    try {
      const response = await fetch('http://localhost:8000/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mensaje: userMessage,
          historial: messages.map(m => ({ role: m.role, content: m.content })),
          modelo: modeloActual
        }),
        signal: abortControllerRef.current.signal
      });

      if (!response.ok) throw new Error(`Error ${response.status}`);
      const data = await response.json();

      let parsedContent = data.mensaje || "Resultados listos.";
      let extractedSugerencias = data.sugerencias || [];

      // Parsear json_datos si es necesario
      let extraRegistros = [];
      const jsonRegex = /```json_datos\n([\s\S]*?)```/;
      const match = jsonRegex.exec(parsedContent);
      if (match) {
        try {
          extraRegistros = JSON.parse(match[1]);
          parsedContent = parsedContent.replace(match[0], '').trim();
        } catch (e) {
          console.error("Error parseando json_datos:", e);
        }
      }

      // Extraer sugerencias del cuerpo si vienen marcadas
      const lines = parsedContent.split('\n');
      const cleanLines = [];
      lines.forEach(line => {
        const matchSug = line.match(/^\s*(?:\*\*)?SUGERENCIA:(?:\*\*)?\s*(.*)/i);
        if (matchSug) {
          let sugText = matchSug[1].trim();
          sugText = sugText.replace(/^["*]+|["*]+$/g, '').trim();
          if (sugText) extractedSugerencias.push(sugText);
        } else {
          cleanLines.push(line);
        }
      });
      parsedContent = cleanLines.join('\n').trim();

      const finalRegistros = (data.datos && data.datos.length > 0) ? data.datos : extraRegistros;

      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        role: 'assistant',
        content: parsedContent,
        sugerencias: extractedSugerencias,
        sql: data.sql_generado,
        registros: finalRegistros,
        tiempos: data.tiempos,
        total_registros: data.total_registros || finalRegistros.length,
        isError: false
      }]);

      playSystemSound('success');

      // Activar reproducción por voz de forma automatizada
      speakText(parsedContent);

    } catch (error) {
      if (error.name === 'AbortError') {
        setEmotion('idle');
      } else {
        setEmotion('error');
        setMessages(prev => [...prev, {
          id: Date.now() + 1, role: 'assistant',
          content: `Error al procesar: ${error.message}. Verifica que el backend esté encendido.`,
          isError: true
        }]);
      }
    } finally {
      setIsLoading(false);
      if (abortControllerRef.current?.signal.aborted === false) {
        abortControllerRef.current = null;
      }
    }
  };

  const stopGenerating = () => {
    if (abortControllerRef.current) abortControllerRef.current.abort();
    if (currentAudioRef.current) currentAudioRef.current.pause();
    setIsLoading(false);
    setEmotion('idle');
  };

  const formatDaysAgo = (timestamp) => {
    if (!timestamp) return '';
    const now = new Date();
    const chatDate = new Date(timestamp);
    now.setHours(0, 0, 0, 0);
    chatDate.setHours(0, 0, 0, 0);
    const diffTime = Math.abs(now - chatDate);
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Hoy';
    if (diffDays === 1) return 'Ayer';
    if (diffDays <= 7) return `Hace ${diffDays} d`;
    return chatDate.toLocaleDateString('es-MX', { month: 'short', day: 'numeric' });
  };

  // Render variables
  const isAmbientMode = messages.length === 0;
  const formattedTime = currentTime.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: true });
  const formattedDate = currentTime.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });

  const menuModelos = [
    { key: 'Fast', label: 'Fast', desc: 'Respuestas veloces' },
    { key: 'Razonamiento', label: 'Razonamiento', desc: 'Resuelve analítica compleja' },
    { key: 'Ultra', label: 'Multillantas AI Ultra', desc: 'Acceso total a BD corporativa' },
  ];

  return (
    <div className="flex h-screen bg-transparent text-slate-800 font-sans relative overflow-hidden w-full">

      {/* --- SIDEBAR DE HISTORIAL (SLIDING DRAWER EN MÓVIL) --- */}
      <div className={`fixed inset-y-0 left-0 w-[280px] glass-panel z-50 transform ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} transition-transform duration-300 ease-in-out md:relative md:translate-x-0 md:flex flex-col border-r border-black/5 my-2 ml-2 rounded-2xl shadow-xl ${!isSidebarOpen ? 'hidden md:flex' : 'flex'}`}>
        <div className="p-4 flex items-center justify-between border-b border-black/5 bg-white/20">
          <button onClick={handleNewChat} className="flex-1 flex items-center justify-center gap-2 glass-card hover:bg-black/5 text-cyan-600 px-3 py-2.5 font-bold transition-all text-xs">
            <Plus className="w-3.5 h-3.5" />
            Nueva Consulta
          </button>
          <button onClick={() => setIsSidebarOpen(false)} className="p-2 text-slate-400 hover:text-cyan-500 rounded-lg md:hidden ml-2 transition-all">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-2 scrollbar-thin">
          {chatHistory.length > 0 && (
            <div className="text-[9px] font-bold text-slate-500/70 mb-3 ml-2 uppercase tracking-widest mt-2">Consultas Guardadas</div>
          )}

          {chatHistory.map((chat) => (
            <div key={chat.id} className="relative group mb-1.5">
              <button
                onClick={() => { setMessages(chat.messages); setCurrentChatId(chat.id); setIsSidebarOpen(false); }}
                className={`w-full flex items-center justify-between text-xs rounded-xl px-3.5 py-3 transition-all ${currentChatId === chat.id ? 'sidebar-item-active font-bold shadow-sm' : 'text-slate-600 hover:bg-black/5 bg-transparent'}`}
              >
                <div className="flex items-center gap-2 truncate max-w-[85%]">
                  <MessageSquare className={`w-3.5 h-3.5 flex-shrink-0 ${currentChatId === chat.id ? 'text-cyan-500' : 'text-slate-400/50'}`} />
                  <div className="flex flex-col items-start truncate">
                    <span className="truncate w-full text-left font-semibold">{chat.title}</span>
                    <span className="text-[8px] font-medium text-slate-500/60 mt-0.5">{formatDaysAgo(chat.updatedAt)}</span>
                  </div>
                </div>
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setChatHistory(prev => prev.filter(c => c.id !== chat.id));
                  if (currentChatId === chat.id) handleNewChat();
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-500/10 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>

        <div className="p-4 border-t border-black/5 flex items-center justify-between text-xs font-semibold text-slate-500 bg-white/20">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center text-white font-bold text-[10px]">
              MN
            </div>
            <span>Nieto Orbis v2</span>
          </div>
          <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" title="Servidor Activo"></div>
        </div>
      </div>

      {/* --- PANEL PRINCIPAL (RESPONSIVE) --- */}
      <div className="flex-1 flex flex-col relative h-full w-full overflow-hidden">

        {/* --- HEADER SUPERIOR --- */}
        <header className="px-4 py-3 bg-white/10 backdrop-blur-md border-b border-black/5 flex justify-between items-center z-40">
          <div className="flex items-center gap-2">
            <button onClick={() => setIsSidebarOpen(true)} className="p-2 text-slate-500 hover:text-cyan-600 bg-white/60 backdrop-blur-md rounded-xl transition-all shadow-sm md:hidden">
              <PanelLeft className="w-4 h-4" />
            </button>
            <div className="flex flex-col items-start leading-none ml-1">
              <span className="text-sm font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-slate-800 to-cyan-600">ORBIS</span>
              <span className="text-[7px] font-bold text-cyan-500 tracking-widest uppercase mt-0.5">Asistente de Voz</span>
            </div>
          </div>

          {/* Estado Informativo / Reloj en Header */}
          {!isAmbientMode && (
            <div className="hidden sm:flex flex-col items-center">
              <span className="text-[10px] font-bold text-slate-400 tracking-widest uppercase">{formattedDate}</span>
              <span className="text-xs font-black text-slate-600">{formattedTime}</span>
            </div>
          )}

          {/* Controles de Configuración Rápidos */}
          <div className="flex items-center gap-1.5" ref={modelosRef}>
            {/* Feedback de voz Mute/Unmute */}
            <button
              onClick={() => setVoiceFeedbackEnabled(!voiceFeedbackEnabled)}
              className={`p-2 rounded-xl transition-all shadow-sm ${voiceFeedbackEnabled ? 'bg-cyan-500/10 text-cyan-600 border border-cyan-500/10' : 'bg-white text-slate-400 border border-slate-200'}`}
              title={voiceFeedbackEnabled ? "Voz activa" : "Silenciado"}
            >
              {voiceFeedbackEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            {/* Pensamiento profundo switch */}
            <button
              onClick={() => setDeepThink(!deepThink)}
              className={`p-2 rounded-xl transition-all shadow-sm ${deepThink ? 'bg-cyan-500/10 text-cyan-600 border border-cyan-500/10' : 'bg-white text-slate-400 border border-slate-200'}`}
              title="Pensamiento Profundo"
            >
              <Brain className="w-4 h-4" />
            </button>

            {/* Selector de Modelos */}
            <button
              onClick={() => setShowModelos(!showModelos)}
              className="px-2.5 py-1.5 text-xs font-bold text-slate-600 bg-white border border-slate-200 shadow-sm rounded-xl hover:bg-slate-50 transition-all flex items-center gap-1"
            >
              {modeloActual} <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {showModelos && (
              <div className="absolute right-4 top-14 w-64 bg-white/95 backdrop-blur-2xl border border-black/10 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in slide-in-from-top-2">
                {menuModelos.map((mod) => (
                  <button
                    key={mod.key}
                    onClick={() => { setModeloActual(mod.label); setShowModelos(false); }}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-black/5 transition-colors flex items-center justify-between group"
                  >
                    <div>
                      <div className={`text-xs font-bold ${modeloActual === mod.label ? 'text-cyan-600' : 'text-slate-800'}`}>{mod.label}</div>
                      <div className="text-[9px] text-slate-400 mt-0.5">{mod.desc}</div>
                    </div>
                    {modeloActual === mod.label && <Check className="w-4 h-4 text-cyan-500" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </header>

        {/* --- CONTENIDO CENTRAL DE PANTALLA --- */}
        <main className="flex-1 overflow-y-auto px-4 py-4 flex flex-col items-center justify-between w-full scrollbar-none relative bg-transparent">

          {isAmbientMode ? (
            /* ================= MODO AMBIENTE (PANTALLA DE INICIO) ================= */
            <div className="flex-1 flex flex-col items-center justify-center gap-6 max-w-xl mx-auto text-center w-full animate-in fade-in duration-700">

              {/* Reloj y Fecha Minimalista Gigante */}
              <div className="flex flex-col items-center gap-1">
                <span className="text-3xl font-black text-slate-800 tracking-tight">{formattedTime}</span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{formattedDate}</span>
              </div>

              {/* Rostro Central Flotante de Orbis */}
              <div className="my-2 relative flex items-center justify-center">
                <div className="absolute w-56 h-56 bg-cyan-400/10 blur-[60px] rounded-full pointer-events-none"></div>
                <OrbisFace emotion={emotion} size="large" isMobile={isMobile} />
              </div>

              {isMobile ? (
                /* --- VISTA MOBILE: Botón de Voz grande + Toggle teclado modal --- */
                <div className="flex flex-col items-center gap-6 w-full animate-in fade-in">
                  {/* Botón de Grabación por Voz (Pulsante) */}
                  <div className="flex flex-col items-center gap-3 w-full">
                    <button
                      type="button"
                      onMouseDown={handleMicPress}
                      onMouseUp={handleMicRelease}
                      onMouseLeave={handleMicRelease}
                      onTouchStart={handleMicPress}
                      onTouchEnd={handleMicRelease}
                      disabled={isTranscribing || isLoading}
                      className={`w-16 h-16 rounded-full flex items-center justify-center transition-all shadow-lg border border-cyan-400/20 text-white 
                        ${isRecording
                          ? 'bg-red-500 hover:bg-red-600 animate-pulse shadow-[0_0_20px_rgba(239,68,68,0.4)]'
                          : 'bg-cyan-500 hover:bg-cyan-400 mic-pulse shadow-[0_5px_15px_rgba(34,211,238,0.4)]'}`}
                    >
                      {isRecording ? <MicOff className="w-6 h-6 animate-pulse" /> : <Mic className="w-6 h-6" />}
                    </button>
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                      {isRecording ? "Grabando... Suelta para enviar" : "Mantén presionado para hablar"}
                    </span>

                    {/* Onda de sonido en grabación */}
                    {isRecording && (
                      <div className="flex items-end justify-center gap-1 h-8 mt-2 animate-in fade-in">
                        <div className="soundwave-bar"></div>
                        <div className="soundwave-bar"></div>
                        <div className="soundwave-bar"></div>
                        <div className="soundwave-bar"></div>
                        <div className="soundwave-bar"></div>
                        <div className="soundwave-bar"></div>
                        <div className="soundwave-bar"></div>
                        <div className="soundwave-bar"></div>
                      </div>
                    )}
                  </div>

                  {/* Acceso a Teclado */}
                  <button
                    onClick={() => setIsKeyboardOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-black/5 hover:bg-black/10 rounded-full text-[10px] font-bold text-slate-500 tracking-wider transition-all"
                  >
                    <Keyboard className="w-3.5 h-3.5" /> O escribir consulta
                  </button>
                </div>
              ) : (
                /* --- VISTA DESKTOP/WEB: Caja unificada de Teclado + Micrófono --- */
                <div className="w-full max-w-xl mx-auto flex flex-col gap-3 animate-in fade-in duration-500">

                  {/* Visualización de Ondas de sonido al grabar directamente sobre la caja */}
                  {isRecording && (
                    <div className="flex items-end justify-center gap-1 h-10 mb-1 animate-in fade-in">
                      <div className="soundwave-bar"></div>
                      <div className="soundwave-bar"></div>
                      <div className="soundwave-bar"></div>
                      <div className="soundwave-bar"></div>
                      <div className="soundwave-bar"></div>
                      <div className="soundwave-bar"></div>
                      <div className="soundwave-bar"></div>
                      <div className="soundwave-bar"></div>
                    </div>
                  )}

                  {attachedFiles.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 py-1 justify-center">
                      {attachedFiles.map((file, idx) => (
                        <div key={idx} className="flex items-center gap-1 bg-cyan-500/10 text-cyan-600 px-2.5 py-1 rounded-full text-[9px] font-bold border border-cyan-500/15 animate-in scale-in">
                          <Paperclip className="w-2.5 h-2.5" />
                          <span className="truncate max-w-[100px]">{file.name}</span>
                          <button onClick={() => setAttachedFiles(prev => prev.filter((_, i) => i !== idx))} className="hover:text-red-500 ml-1">
                            <Trash2 className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-2 bg-white/70 backdrop-blur-2xl p-2.5 rounded-2xl border border-black/5 shadow-lg focus-within:border-cyan-500/30 transition-all">
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="p-2 text-slate-400 hover:text-cyan-500 transition-all hover:bg-black/5 rounded-xl flex-shrink-0"
                      title="Adjuntar archivo"
                    >
                      <Paperclip className="w-4 h-4" />
                    </button>

                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileChange}
                      className="hidden"
                      multiple
                      accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv"
                    />

                    <textarea
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSubmit();
                        }
                      }}
                      placeholder="Escribe tu consulta analítica o haz clic en el micrófono..."
                      className="flex-1 bg-transparent text-slate-700 placeholder-slate-400 text-xs resize-none focus:outline-none max-h-20 min-h-[32px] pt-1.5"
                      rows={1}
                    />

                    {/* Mic integrado en la caja */}
                    <button
                      type="button"
                      onClick={isRecording ? stopRecording : startRecording}
                      disabled={isTranscribing || isLoading}
                      className={`p-2.5 rounded-xl transition-all flex-shrink-0 
                        ${isRecording
                          ? 'bg-red-500 text-white animate-pulse shadow-md shadow-red-500/20'
                          : 'text-slate-400 hover:text-cyan-500 hover:bg-black/5'}`}
                      title={isRecording ? "Detener grabación" : "Grabar voz"}
                    >
                      {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    </button>

                    <button
                      onClick={() => handleSubmit()}
                      disabled={!input.trim() && attachedFiles.length === 0}
                      className={`p-2.5 rounded-xl transition-all flex-shrink-0 
                        ${(!input.trim() && attachedFiles.length === 0)
                          ? 'text-slate-300'
                          : 'bg-cyan-500 hover:bg-cyan-400 text-white shadow-md'}`}
                      title="Enviar consulta"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest block text-center">
                    ORBIS responde con voz ejecutiva e inmediata
                  </span>
                </div>
              )}

            </div>
          ) : (
            /* ================= MODO ACTIVO (RESPUESTA DE LA IA) ================= */
            <div className="flex-1 w-full max-w-4xl mx-auto flex flex-col justify-between py-2 space-y-4 animate-in fade-in duration-500">

              {/* Header de la Respuesta: Muestra la consulta del usuario en formato tarjeta */}
              {messages.filter(m => m.role === 'user').slice(-1).map((msg) => (
                <div key={msg.id} className="glass-card p-3 bg-slate-800/5 border-black/5 flex items-center justify-between shadow-sm animate-in slide-in-from-top-2">
                  <div className="flex items-center gap-2 truncate max-w-[85%] text-slate-700">
                    <User className="w-4 h-4 text-cyan-500 flex-shrink-0" />
                    <span className="text-xs font-bold truncate">"{msg.content.replace(/\[ARCHIVOS ADJUNTOS POR EL USUARIO:.*?\]/g, '').trim()}"</span>
                  </div>
                  <button onClick={handleNewChat} className="p-1.5 text-slate-400 hover:text-cyan-500 hover:bg-black/5 rounded-lg transition-all" title="Regresar al inicio">
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}

              {/* Área de Visualización Única (Latest Assistant Response Card) */}
              <div className="flex-grow flex flex-col justify-center w-full">
                {messages.filter(m => m.role === 'assistant').slice(-1).map((msg) => (
                  <div key={msg.id} className="glass-card p-5 border-white/80 shadow-md flex flex-col gap-4 max-h-[70vh] overflow-y-auto scrollbar-thin">

                    {/* Header del sistema y cara mini en esquina */}
                    <div className="flex justify-between items-center border-b border-black/5 pb-2.5">
                      <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 bg-cyan-400 rounded-full animate-ping"></div>
                        <span className="text-[9px] font-black uppercase tracking-widest text-cyan-500">ORBIS ANALYTICS</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <OrbisFace emotion={emotion} size="small" isMobile={isMobile} />
                        {isLoading && <OrbisStatusBubble isLoading={isLoading} newsIndex={newsIndex} newsData={newsData} />}
                      </div>
                    </div>

                    {/* Texto de la respuesta */}
                    <div className="prose prose-xs max-w-none text-slate-600 leading-relaxed font-medium">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                    </div>

                    {/* Gráficos y Tablas dinámicos de Recharts */}
                    {msg.registros && msg.registros.length > 0 && (
                      <MessageDataViewer registros={msg.registros} tiempos={msg.tiempos} sql_query={msg.sql} total_registros={msg.total_registros} />
                    )}

                    {/* Sugerencias en chips clicables */}
                    {msg.sugerencias && msg.sugerencias.length > 0 && (
                      <div className="mt-2.5">
                        <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Preguntas sugeridas:</span>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.sugerencias.map((sug, i) => (
                            <button
                              key={i}
                              onClick={() => handleSubmit(null, sug)}
                              className="px-3 py-2 text-[10px] font-bold text-cyan-500 bg-cyan-500/5 hover:bg-cyan-500/10 rounded-xl border border-cyan-500/10 transition-all text-left shadow-sm"
                            >
                              {sug}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                  </div>
                ))}

                {/* Indicador de carga cuando la IA procesa la voz o consulta */}
                {(isLoading || isTranscribing) && (
                  <div className="flex flex-col items-center justify-center p-6 gap-3 animate-in fade-in duration-300 w-full">
                    <OrbisFace emotion="thinking" size="medium" isMobile={isMobile} />
                    <OrbisStatusBubble isLoading={isLoading || isTranscribing} newsIndex={newsIndex} newsData={newsData} />
                  </div>
                )}
              </div>

            </div>
          )}

          <div ref={endOfMessagesRef} className="h-2" />
        </main>

        {/* --- NOTICIAS INFERIORES EN MODO AMBIENTE --- */}
        {isAmbientMode && <MarqueeNews newsData={newsData} />}

        {/* --- CONTENEDOR FLOTANTE PARA ENTRADA POR TECLADO (SI SE ACTIVA) --- */}
        {isKeyboardOpen && (
          <div className="absolute inset-0 bg-slate-900/10 backdrop-blur-sm z-40 flex items-end justify-center px-4 pb-8 transition-all animate-in fade-in duration-200">
            <div className="glass-panel p-4 w-full max-w-xl shadow-2xl border-white/80 flex flex-col gap-3 animate-in slide-in-from-bottom-6">

              <div className="flex justify-between items-center border-b border-black/5 pb-2">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Entrada por Teclado</span>
                <button onClick={() => setIsKeyboardOpen(false)} className="p-1 text-slate-400 hover:text-cyan-500 rounded-lg">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {attachedFiles.length > 0 && (
                <div className="flex flex-wrap gap-1.5 py-1">
                  {attachedFiles.map((file, idx) => (
                    <div key={idx} className="flex items-center gap-1 bg-cyan-500/10 text-cyan-600 px-2.5 py-1 rounded-full text-[9px] font-bold border border-cyan-500/15">
                      <Paperclip className="w-2.5 h-2.5" />
                      <span className="truncate max-w-[100px]">{file.name}</span>
                      <button onClick={() => setAttachedFiles(prev => prev.filter((_, i) => i !== idx))} className="hover:text-red-500 ml-1">
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-2 bg-black/5 p-2 rounded-2xl border border-black/5 focus-within:border-cyan-500/30 transition-all">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2 text-slate-400 hover:text-cyan-500 transition-all hover:bg-black/5 rounded-xl flex-shrink-0"
                >
                  <Paperclip className="w-4 h-4" />
                </button>

                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  className="hidden"
                  multiple
                  accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv"
                />

                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSubmit();
                      setIsKeyboardOpen(false);
                    }
                  }}
                  placeholder="Escribe tu consulta analítica..."
                  className="flex-1 bg-transparent text-slate-700 placeholder-slate-400 text-xs resize-none focus:outline-none max-h-20 min-h-[32px] pt-1.5"
                  rows={1}
                />

                <button
                  onClick={() => { handleSubmit(); setIsKeyboardOpen(false); }}
                  disabled={!input.trim() && attachedFiles.length === 0}
                  className={`p-2.5 rounded-xl transition-all flex-shrink-0 ${(!input.trim() && attachedFiles.length === 0) ? 'text-slate-300' : 'bg-cyan-500 hover:bg-cyan-400 text-white shadow-md'}`}
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
              </div>

            </div>
          </div>
        )}

        {/* --- BARRA DE ACCIÓN INFERIOR (EN MODO ACTIVO) --- */}
        {!isAmbientMode && (
          <footer className="px-4 py-3 bg-white/10 backdrop-blur-md border-t border-black/5 flex items-center justify-between gap-3 z-30">
            <button
              onClick={handleNewChat}
              className="p-2.5 text-slate-400 hover:text-cyan-500 bg-white border border-slate-200 rounded-xl transition-all shadow-sm flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider"
              title="Regresar a Inicio"
            >
              <RefreshCw className="w-3.5 h-3.5 animate-spin-hover" /> Inicio
            </button>

            {isMobile ? (
              /* Caja de Voz flotante para el siguiente query (Móvil) */
              <div className="flex-1 max-w-md mx-auto flex justify-center items-center gap-2.5">
                <button
                  type="button"
                  onClick={isRecording ? stopRecording : startRecording}
                  disabled={isTranscribing || isLoading}
                  className={`w-11 h-11 rounded-full flex items-center justify-center transition-all shadow-md border border-cyan-400/10 text-white
                    ${isRecording
                      ? 'bg-red-500 hover:bg-red-600 animate-pulse'
                      : 'bg-cyan-500 hover:bg-cyan-400 shadow-sm'}`}
                >
                  {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest hidden sm:inline">
                  {isRecording ? "Grabando..." : "Presiona el micro para responder"}
                </span>

                {/* Botón rápido para cambiar a teclado si es necesario */}
                <button
                  onClick={() => setIsKeyboardOpen(true)}
                  className="p-2.5 text-slate-400 hover:text-cyan-500 bg-white border border-slate-200 rounded-xl transition-all shadow-sm"
                  title="Escribir"
                >
                  <Keyboard className="w-4 h-4" />
                </button>
              </div>
            ) : (
              /* Caja unificada integrada de Texto + Voz (Escritorio) */
              <div className="flex-1 max-w-lg mx-auto flex flex-col gap-2">
                {attachedFiles.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 py-1 justify-center">
                    {attachedFiles.map((file, idx) => (
                      <div key={idx} className="flex items-center gap-1 bg-cyan-500/10 text-cyan-600 px-2.5 py-0.5 rounded-full text-[9px] font-bold border border-cyan-500/15 animate-in scale-in">
                        <Paperclip className="w-2.5 h-2.5" />
                        <span className="truncate max-w-[100px]">{file.name}</span>
                        <button onClick={() => setAttachedFiles(prev => prev.filter((_, i) => i !== idx))} className="hover:text-red-500 ml-1">
                          <Trash2 className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2 bg-white/70 backdrop-blur-2xl p-2 rounded-2xl border border-black/5 shadow-sm focus-within:border-cyan-500/30 transition-all">
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="p-2 text-slate-400 hover:text-cyan-500 transition-all hover:bg-black/5 rounded-xl flex-shrink-0"
                    title="Adjuntar archivo"
                  >
                    <Paperclip className="w-4 h-4" />
                  </button>

                  <textarea
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSubmit();
                      }
                    }}
                    placeholder="Escribe tu consulta o haz clic en el micrófono..."
                    className="flex-1 bg-transparent text-slate-700 placeholder-slate-400 text-xs resize-none focus:outline-none max-h-12 min-h-[24px] pt-1"
                    rows={1}
                  />

                  {/* Mic integrado en la caja */}
                  <button
                    type="button"
                    onClick={isRecording ? stopRecording : startRecording}
                    disabled={isTranscribing || isLoading}
                    className={`p-2 rounded-xl transition-all flex-shrink-0 
                      ${isRecording
                        ? 'bg-red-500 text-white animate-pulse shadow-sm shadow-red-500/10'
                        : 'text-slate-400 hover:text-cyan-500 hover:bg-black/5'}`}
                    title={isRecording ? "Detener grabación" : "Grabar voz"}
                  >
                    {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>

                  <button
                    onClick={() => handleSubmit()}
                    disabled={!input.trim() && attachedFiles.length === 0}
                    className={`p-2 rounded-xl transition-all flex-shrink-0 
                      ${(!input.trim() && attachedFiles.length === 0)
                        ? 'text-slate-300'
                        : 'bg-cyan-500 hover:bg-cyan-400 text-white shadow-sm'}`}
                    title="Enviar consulta"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Botón de detener generación activa */}
            {isLoading ? (
              <button
                onClick={stopGenerating}
                className="p-2.5 bg-red-500 hover:bg-red-600 text-white rounded-xl shadow-md border border-red-400 transition-all"
                title="Detener respuesta"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
            ) : (
              <div className="w-9 h-9"></div> // Espaciador balanceador
            )}
          </footer>
        )}

      </div>

      <audio ref={remoteAudioRef} autoPlay />
    </div>
  );
}
