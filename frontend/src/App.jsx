import { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Plus, PanelLeft, MessageSquare, Brain, ChevronDown, Paperclip, ArrowUp,
  Check, User, Trash2, Mic, MicOff, Volume2, VolumeX, Keyboard, RefreshCw,
  X, Square, Sparkles,
} from 'lucide-react';

import OrbisAvatar from './components/OrbisAvatar';
import MessageDataViewer from './components/MessageDataViewer';
import MarqueeNews from './components/MarqueeNews';
import StatusBubble from './components/StatusBubble';
import AttachmentPill from './components/AttachmentPill';
import ThemeToggle from './components/ThemeToggle';
import { orbisAudio, playSystemSound } from './lib/audio';
import { useTheme } from './lib/theme';

const API = 'http://localhost:8000';

const DEFAULT_NEWS = [
  'México alcanzó cifra récord de producción automotriz en 2026.',
  'Estrategia: el sector se mueve hacia los Software-Defined Vehicles (SDVs).',
  'Tecnología: los Smart Tires con IoT ya son prioridad para flotas logísticas.',
  'Dato: Michelin produjo su primera llanta para bicicleta en 1891.',
  'Logística: el 88% de las exportaciones automotrices de México van a Norteamérica.',
];

const Soundwave = () => (
  <div className="flex h-9 items-end justify-center gap-1">
    {Array.from({ length: 8 }).map((_, i) => (
      <div key={i} className="soundwave-bar" />
    ))}
  </div>
);

export default function App() {
  const { isDark, toggleTheme } = useTheme();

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

  const [voiceFeedbackEnabled, setVoiceFeedbackEnabled] = useState(true);

  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const streamRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const isHoldingRef = useRef(false);

  const [currentTime, setCurrentTime] = useState(new Date());
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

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

  // ── Responsivo ──
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // ── Reloj ──
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // ── Noticias RSS ──
  useEffect(() => {
    (async () => {
      try {
        const resp = await fetch(`${API}/api/news`);
        if (resp.ok) {
          const data = await resp.json();
          if (data && data.length > 0) setNewsData(data);
        }
      } catch (err) {
        console.warn('Sin noticias RSS dinámicas, usando fallback.');
      }
    })();
  }, []);

  useEffect(() => {
    let interval;
    if (isLoading) {
      interval = setInterval(() => setNewsIndex((p) => (p + 1) % newsData.length), 8000);
    } else {
      setNewsIndex(Math.floor(Math.random() * newsData.length));
    }
    return () => clearInterval(interval);
  }, [isLoading, newsData]);

  // ── Cerrar selector de modelo al hacer clic fuera ──
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (modelosRef.current && !modelosRef.current.contains(e.target)) setShowModelos(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // ── Persistir historial ──
  useEffect(() => {
    try {
      localStorage.setItem('chatNieto_history', JSON.stringify(chatHistory));
    } catch (e) {
      console.warn('Límite de almacenamiento excedido.');
    }
  }, [chatHistory]);

  // ── Sincronizar conversación al historial ──
  useEffect(() => {
    if (currentChatId && messages.length > 0) {
      setChatHistory((prev) =>
        prev.map((chat) => {
          if (chat.id === currentChatId) {
            const cleanMsgs = messages.map((m) =>
              m.registros && m.registros.length > 30 ? { ...m, registros: m.registros.slice(0, 30) } : m
            );
            return { ...chat, messages: cleanMsgs, updatedAt: Date.now() };
          }
          return chat;
        })
      );
    }
  }, [messages, currentChatId]);

  // ── Auto-scroll ──
  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading, isTranscribing]);

  // ── Habla (TTS reactivo) ──
  const speakText = (text) => {
    if (!voiceFeedbackEnabled) return;
    orbisAudio.stopSpeak();
    const cleanText = text
      .replace(/\*\*|__/g, '')
      .replace(/#+\s/g, '')
      .replace(/`[^`]+`/g, '')
      .split('\n')
      .filter((line) => !line.includes('|') && !line.includes('---'))
      .join(' ')
      .trim();
    if (!cleanText) return;

    const ttsUrl = `${API}/api/tts?text=${encodeURIComponent(cleanText.substring(0, 400))}`;
    orbisAudio.speak(ttsUrl, {
      onStart: () => setEmotion('happy'),
      onEnd: () => setEmotion('idle'),
      onError: () => setEmotion('idle'),
    });
  };

  // ── Grabación de voz (Whisper) ──
  const startRecording = async () => {
    orbisAudio.stopSpeak();
    try {
      playSystemSound('start');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };
      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        await processAudioBlob(audioBlob);
      };

      mediaRecorder.start();
      orbisAudio.listen(stream);
      setIsRecording(true);
      setEmotion('listening');
    } catch (err) {
      console.error('Error micrófono:', err);
      alert('No se pudo acceder al micrófono. Otorga los permisos necesarios.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      orbisAudio.stopListen();
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
    }
  };

  const handleMicPress = (e) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    isHoldingRef.current = true;
    startRecording();
  };
  const handleMicRelease = (e) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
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
      const resp = await fetch(`${API}/api/transcribe`, { method: 'POST', body: formData });
      if (!resp.ok) throw new Error('Error en transcripción');
      const data = await resp.json();
      const transcribedText = data.text?.trim();
      if (transcribedText) {
        await handleSubmit(null, transcribedText);
      } else {
        setEmotion('sad');
        setTimeout(() => setEmotion('idle'), 2000);
      }
    } catch (err) {
      console.error('Error de voz a texto:', err);
      setEmotion('error');
      setTimeout(() => setEmotion('idle'), 3000);
    } finally {
      setIsTranscribing(false);
    }
  };

  // ── Chat ──
  const handleNewChat = () => {
    if (abortControllerRef.current) abortControllerRef.current.abort();
    orbisAudio.stopSpeak();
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
      const newFiles = Array.from(e.target.files).map((f) => ({ name: f.name, file: f }));
      setAttachedFiles((prev) => [...prev, ...newFiles]);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e, directText = null) => {
    if (e?.preventDefault) e.preventDefault();
    orbisAudio.stopSpeak();

    const textToSubmit = directText || input;
    if ((!textToSubmit.trim() && attachedFiles.length === 0) || isLoading) return;

    setIsLoading(true);
    setEmotion('thinking');

    let uploadedPaths = [];
    if (attachedFiles.length > 0) {
      const formData = new FormData();
      attachedFiles.forEach((fileObj) => formData.append('files', fileObj.file));
      try {
        const uploadResp = await fetch(`${API}/api/upload`, { method: 'POST', body: formData });
        if (uploadResp.ok) {
          const uploadData = await uploadResp.json();
          uploadedPaths = uploadData.archivos_guardados || [];
        }
      } catch (err) {
        console.error('Error cargando archivos:', err);
      }
    }

    let userMessage = textToSubmit.trim();
    if (uploadedPaths.length > 0) {
      userMessage += `\n[ARCHIVOS ADJUNTOS POR EL USUARIO: ${uploadedPaths.join(', ')}]`;
    }
    if (!userMessage) userMessage = 'Archivos cargados enviados.';

    if (!directText) setInput('');
    setAttachedFiles([]);

    const newMessages = [...messages, { id: Date.now(), role: 'user', content: userMessage }];
    setMessages(newMessages);

    let currentId = currentChatId;
    if (!currentId) {
      currentId = Date.now().toString();
      setCurrentChatId(currentId);
      const title = userMessage.length > 25 ? userMessage.substring(0, 25) + '…' : userMessage;
      setChatHistory((prev) => [
        { id: currentId, title, updatedAt: Date.now(), messages: newMessages },
        ...prev,
      ]);
    }

    abortControllerRef.current = new AbortController();

    try {
      const response = await fetch(`${API}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mensaje: userMessage,
          historial: messages.map((m) => ({ role: m.role, content: m.content })),
          modelo: modeloActual,
        }),
        signal: abortControllerRef.current.signal,
      });

      if (!response.ok) throw new Error(`Error ${response.status}`);
      const data = await response.json();

      let parsedContent = data.mensaje || 'Resultados listos.';
      let extractedSugerencias = data.sugerencias || [];

      let extraRegistros = [];
      const jsonRegex = /```json_datos\n([\s\S]*?)```/;
      const match = jsonRegex.exec(parsedContent);
      if (match) {
        try {
          extraRegistros = JSON.parse(match[1]);
          parsedContent = parsedContent.replace(match[0], '').trim();
        } catch (e) {
          console.error('Error parseando json_datos:', e);
        }
      }

      const lines = parsedContent.split('\n');
      const cleanLines = [];
      lines.forEach((line) => {
        const matchSug = line.match(/^\s*(?:\*\*)?SUGERENCIA:(?:\*\*)?\s*(.*)/i);
        if (matchSug) {
          let sugText = matchSug[1].trim().replace(/^["*]+|["*]+$/g, '').trim();
          if (sugText) extractedSugerencias.push(sugText);
        } else {
          cleanLines.push(line);
        }
      });
      parsedContent = cleanLines.join('\n').trim();

      const finalRegistros = data.datos && data.datos.length > 0 ? data.datos : extraRegistros;

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'assistant',
          content: parsedContent,
          sugerencias: extractedSugerencias,
          sql: data.sql_generado,
          registros: finalRegistros,
          tiempos: data.tiempos,
          total_registros: data.total_registros || finalRegistros.length,
          isError: false,
        },
      ]);

      playSystemSound('success');
      speakText(parsedContent);
    } catch (error) {
      if (error.name === 'AbortError') {
        setEmotion('idle');
      } else {
        setEmotion('error');
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now() + 1,
            role: 'assistant',
            content: `No pude procesar la consulta: ${error.message}. Verifica que el backend esté encendido.`,
            isError: true,
          },
        ]);
      }
    } finally {
      setIsLoading(false);
      if (abortControllerRef.current?.signal.aborted === false) abortControllerRef.current = null;
    }
  };

  const stopGenerating = () => {
    if (abortControllerRef.current) abortControllerRef.current.abort();
    orbisAudio.stopSpeak();
    setIsLoading(false);
    setEmotion('idle');
  };

  const formatDaysAgo = (timestamp) => {
    if (!timestamp) return '';
    const now = new Date();
    const chatDate = new Date(timestamp);
    now.setHours(0, 0, 0, 0);
    chatDate.setHours(0, 0, 0, 0);
    const diffDays = Math.floor(Math.abs(now - chatDate) / 86400000);
    if (diffDays === 0) return 'Hoy';
    if (diffDays === 1) return 'Ayer';
    if (diffDays <= 7) return `Hace ${diffDays} d`;
    return chatDate.toLocaleDateString('es-MX', { month: 'short', day: 'numeric' });
  };

  // ── Derivados ──
  const isAmbientMode = messages.length === 0;
  const formattedTime = currentTime.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: true });
  const formattedDate = currentTime.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
  const hour = currentTime.getHours();
  const saludo = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';

  const menuModelos = [
    { key: 'Fast', label: 'Fast', desc: 'Respuestas veloces' },
    { key: 'Razonamiento', label: 'Razonamiento', desc: 'Resuelve analítica compleja' },
    { key: 'Ultra', label: 'Multillantas AI Ultra', desc: 'Acceso total a BD corporativa' },
  ];

  const proseCls =
    'prose prose-sm max-w-none leading-relaxed prose-p:text-ink prose-li:text-ink prose-headings:text-ink ' +
    'prose-strong:text-ink prose-td:text-ink prose-th:text-ink prose-a:text-accent ' +
    'prose-code:text-accent prose-hr:border-line prose-table:border-line';

  return (
    <div className="relative flex h-screen w-full overflow-hidden text-ink">
      {/* ══════════ SIDEBAR ══════════ */}
      <div
        className={`fixed inset-y-0 left-0 z-50 my-2 ml-2 flex w-[280px] flex-col rounded-3xl glass-panel transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:relative md:my-2 md:ml-2 md:translate-x-0 ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-[110%] md:translate-x-0'
        }`}
      >
        <div className="flex items-center gap-2 border-b border-line p-4">
          <button
            onClick={handleNewChat}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-brand to-accent px-3 py-2.5 text-xs font-bold text-white shadow-md transition-all hover:brightness-110"
          >
            <Plus className="h-4 w-4" /> Nueva Consulta
          </button>
          <button
            onClick={() => setIsSidebarOpen(false)}
            className="rounded-xl p-2 text-faint transition-all hover:text-accent md:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="scrollbar-thin flex-1 overflow-y-auto px-3 py-2">
          {chatHistory.length > 0 && (
            <div className="mb-3 ml-2 mt-2 text-[9px] font-bold uppercase tracking-[0.2em] text-faint">
              Consultas guardadas
            </div>
          )}
          {chatHistory.map((chat) => (
            <div key={chat.id} className="group relative mb-1.5">
              <button
                onClick={() => {
                  setMessages(chat.messages);
                  setCurrentChatId(chat.id);
                  setIsSidebarOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-3 text-xs transition-all ${
                  currentChatId === chat.id
                    ? 'sidebar-item-active font-bold shadow-sm'
                    : 'text-muted hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                <div className="flex max-w-[85%] items-center gap-2 truncate">
                  <MessageSquare
                    className={`h-3.5 w-3.5 flex-shrink-0 ${currentChatId === chat.id ? 'text-accent' : 'text-faint'}`}
                  />
                  <div className="flex flex-col items-start truncate">
                    <span className="w-full truncate text-left font-semibold">{chat.title}</span>
                    <span className="mt-0.5 text-[8px] font-medium text-faint">{formatDaysAgo(chat.updatedAt)}</span>
                  </div>
                </div>
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setChatHistory((prev) => prev.filter((c) => c.id !== chat.id));
                  if (currentChatId === chat.id) handleNewChat();
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-faint opacity-0 transition-all hover:bg-danger/10 hover:text-danger group-hover:opacity-100"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between border-t border-line p-4 text-xs font-semibold text-muted">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-brand to-accent text-[10px] font-black text-white">
              MN
            </div>
            <span>Nieto · Orbis v2</span>
          </div>
          <div className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent-2" title="Servidor activo" />
        </div>
      </div>

      {/* Backdrop móvil */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* ══════════ PANEL PRINCIPAL ══════════ */}
      <div className="relative flex h-full w-full flex-1 flex-col overflow-hidden">
        {/* HEADER */}
        <header className="z-30 flex items-center justify-between border-b border-line bg-surface/40 px-4 py-3 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="rounded-xl bg-surface p-2 text-muted shadow-sm transition-all hover:text-accent md:hidden"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
            <div className="ml-1 flex flex-col items-start leading-none">
              <span className="orbis-wordmark text-base font-bold">ORBIS</span>
              <span className="mt-0.5 text-[7px] font-bold uppercase tracking-[0.3em] text-accent">
                Asistente Analítico
              </span>
            </div>
          </div>

          {!isAmbientMode && (
            <div className="hidden flex-col items-center sm:flex">
              <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-faint">{formattedDate}</span>
              <span className="text-xs font-black tnum text-muted">{formattedTime}</span>
            </div>
          )}

          <div className="flex items-center gap-1.5" ref={modelosRef}>
            <ThemeToggle isDark={isDark} onToggle={toggleTheme} />
            <button
              onClick={() => setVoiceFeedbackEnabled(!voiceFeedbackEnabled)}
              className={`rounded-xl p-2 shadow-sm transition-all ${
                voiceFeedbackEnabled ? 'bg-accent/10 text-accent' : 'bg-surface text-faint'
              }`}
              title={voiceFeedbackEnabled ? 'Voz activa' : 'Silenciado'}
            >
              {voiceFeedbackEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <button
              onClick={() => setDeepThink(!deepThink)}
              className={`hidden rounded-xl p-2 shadow-sm transition-all sm:block ${
                deepThink ? 'bg-accent/10 text-accent' : 'bg-surface text-faint'
              }`}
              title="Pensamiento profundo"
            >
              <Brain className="h-4 w-4" />
            </button>
            <button
              onClick={() => setShowModelos(!showModelos)}
              className="flex items-center gap-1 rounded-xl border border-line bg-surface px-2.5 py-2 text-xs font-bold text-muted shadow-sm transition-all hover:text-ink"
            >
              {modeloActual} <ChevronDown className="h-3 w-3 text-faint" />
            </button>

            {showModelos && (
              <div className="glass-panel absolute right-4 top-16 z-50 w-64 rounded-2xl p-2 rise-in">
                {menuModelos.map((mod) => (
                  <button
                    key={mod.key}
                    onClick={() => {
                      setModeloActual(mod.label);
                      setShowModelos(false);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                  >
                    <div>
                      <div className={`text-xs font-bold ${modeloActual === mod.label ? 'text-accent' : 'text-ink'}`}>
                        {mod.label}
                      </div>
                      <div className="mt-0.5 text-[9px] text-faint">{mod.desc}</div>
                    </div>
                    {modeloActual === mod.label && <Check className="h-4 w-4 text-accent" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </header>

        {/* CONTENIDO */}
        <main className="scrollbar-none relative flex w-full flex-1 flex-col items-center justify-between overflow-y-auto px-4 py-4">
          {isAmbientMode ? (
            /* ═════ MODO AMBIENTE ═════ */
            <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-6 text-center rise-in">
              <div className="flex flex-col items-center gap-1">
                <span className="font-display text-5xl font-bold tnum text-ink">{formattedTime}</span>
                <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-faint">{formattedDate}</span>
              </div>

              <div className="relative my-2 flex items-center justify-center">
                <OrbisAvatar emotion={emotion} size="large" />
              </div>

              <div className="flex flex-col items-center gap-0.5">
                <h1 className="font-display text-xl font-semibold text-ink">
                  {saludo}, soy <span className="text-accent">Orbis</span>
                </h1>
                <p className="text-xs text-muted">Tu inteligencia analítica de Multillantas Nieto</p>
              </div>

              {isMobile ? (
                <div className="flex w-full flex-col items-center gap-6 rise-in">
                  <div className="flex flex-col items-center gap-3">
                    <button
                      type="button"
                      onMouseDown={handleMicPress}
                      onMouseUp={handleMicRelease}
                      onMouseLeave={handleMicRelease}
                      onTouchStart={handleMicPress}
                      onTouchEnd={handleMicRelease}
                      disabled={isTranscribing || isLoading}
                      className={`flex h-16 w-16 items-center justify-center rounded-full text-white shadow-lg transition-all ${
                        isRecording
                          ? 'animate-pulse bg-danger'
                          : 'mic-pulse bg-gradient-to-br from-brand to-accent'
                      }`}
                    >
                      {isRecording ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
                    </button>
                    <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-faint">
                      {isRecording ? 'Grabando… suelta para enviar' : 'Mantén presionado para hablar'}
                    </span>
                    {isRecording && <Soundwave />}
                  </div>
                  <button
                    onClick={() => setIsKeyboardOpen(true)}
                    className="flex items-center gap-1.5 rounded-full bg-black/5 px-3 py-1.5 text-[10px] font-bold tracking-wider text-muted transition-all hover:text-accent dark:bg-white/5"
                  >
                    <Keyboard className="h-3.5 w-3.5" /> O escribir consulta
                  </button>
                </div>
              ) : (
                <div className="mx-auto flex w-full max-w-xl flex-col gap-3 rise-in">
                  {isRecording && <Soundwave />}
                  {attachedFiles.length > 0 && (
                    <div className="flex flex-wrap justify-center gap-1.5 py-1">
                      {attachedFiles.map((file, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-1 rounded-full border border-accent/20 bg-accent/10 px-2.5 py-1 text-[9px] font-bold text-accent"
                        >
                          <Paperclip className="h-2.5 w-2.5" />
                          <span className="max-w-[100px] truncate">{file.name}</span>
                          <button
                            onClick={() => setAttachedFiles((prev) => prev.filter((_, i) => i !== idx))}
                            className="ml-1 hover:text-danger"
                          >
                            <Trash2 className="h-2.5 w-2.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="glass-input flex items-center gap-2 p-2.5">
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="flex-shrink-0 rounded-xl p-2 text-faint transition-all hover:bg-black/5 hover:text-accent dark:hover:bg-white/5"
                      title="Adjuntar archivo"
                    >
                      <Paperclip className="h-4 w-4" />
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
                      placeholder="Escribe tu consulta analítica o usa el micrófono…"
                      className="max-h-20 min-h-[32px] flex-1 resize-none bg-transparent pt-1.5 text-sm text-ink placeholder-faint focus:outline-none"
                      rows={1}
                    />
                    <button
                      type="button"
                      onClick={isRecording ? stopRecording : startRecording}
                      disabled={isTranscribing || isLoading}
                      className={`flex-shrink-0 rounded-xl p-2.5 transition-all ${
                        isRecording ? 'animate-pulse bg-danger text-white' : 'text-faint hover:bg-black/5 hover:text-accent dark:hover:bg-white/5'
                      }`}
                      title={isRecording ? 'Detener grabación' : 'Grabar voz'}
                    >
                      {isRecording ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                    </button>
                    <button
                      onClick={() => handleSubmit()}
                      disabled={!input.trim() && attachedFiles.length === 0}
                      className={`flex-shrink-0 rounded-xl p-2.5 transition-all ${
                        !input.trim() && attachedFiles.length === 0
                          ? 'text-faint'
                          : 'bg-gradient-to-br from-brand to-accent text-white shadow-md hover:brightness-110'
                      }`}
                      title="Enviar consulta"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <span className="flex items-center justify-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.2em] text-faint">
                    <Sparkles className="h-3 w-3" /> Orbis responde con voz ejecutiva e inmediata
                  </span>
                </div>
              )}
            </div>
          ) : (
            /* ═════ MODO ACTIVO ═════ */
            <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-between space-y-4 py-2 rise-in">
              {messages
                .filter((m) => m.role === 'user')
                .slice(-1)
                .map((msg) => (
                  <div
                    key={msg.id}
                    className="glass-card flex items-center justify-between p-3 shadow-sm"
                  >
                    <div className="flex max-w-[85%] items-center gap-2 truncate text-muted">
                      <User className="h-4 w-4 flex-shrink-0 text-accent" />
                      <span className="truncate text-xs font-bold text-ink">
                        “{msg.content.replace(/\[ARCHIVOS ADJUNTOS POR EL USUARIO:.*?\]/g, '').trim()}”
                      </span>
                    </div>
                    <button
                      onClick={handleNewChat}
                      className="rounded-lg p-1.5 text-faint transition-all hover:bg-black/5 hover:text-accent dark:hover:bg-white/5"
                      title="Regresar al inicio"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}

              <div className="flex w-full flex-grow flex-col justify-center">
                {messages
                  .filter((m) => m.role === 'assistant')
                  .slice(-1)
                  .map((msg) => (
                    <div
                      key={msg.id}
                      className="glass-card scrollbar-thin flex max-h-[70vh] flex-col gap-4 overflow-y-auto p-5"
                    >
                      <div className="flex items-center justify-between border-b border-line pb-2.5">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-1.5 animate-ping rounded-full bg-accent" />
                          <span className="text-[9px] font-black uppercase tracking-[0.2em] text-accent">
                            Orbis Analytics
                          </span>
                        </div>
                        <OrbisAvatar emotion={emotion} size="small" />
                      </div>

                      <div className={proseCls}>
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                      </div>

                      {msg.registros && msg.registros.length > 0 && (
                        <MessageDataViewer
                          registros={msg.registros}
                          tiempos={msg.tiempos}
                          sql_query={msg.sql}
                          total_registros={msg.total_registros}
                        />
                      )}

                      {msg.sugerencias && msg.sugerencias.length > 0 && (
                        <div className="mt-2.5">
                          <span className="mb-2 block text-[8px] font-bold uppercase tracking-[0.2em] text-faint">
                            Preguntas sugeridas
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {msg.sugerencias.map((sug, i) => (
                              <button
                                key={i}
                                onClick={() => handleSubmit(null, sug)}
                                className="rounded-xl border border-accent/15 bg-accent/5 px-3 py-2 text-left text-[10px] font-bold text-accent shadow-sm transition-all hover:bg-accent/10"
                              >
                                {sug}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}

                {(isLoading || isTranscribing) && (
                  <div className="flex w-full flex-col items-center justify-center gap-3 p-6 rise-in">
                    <OrbisAvatar emotion="thinking" size="medium" />
                    <StatusBubble newsIndex={newsIndex} newsData={newsData} />
                  </div>
                )}
              </div>
            </div>
          )}

          <div ref={endOfMessagesRef} className="h-2" />
        </main>

        {isAmbientMode && <MarqueeNews newsData={newsData} />}

        {/* MODAL TECLADO (MÓVIL) */}
        {isKeyboardOpen && (
          <div className="absolute inset-0 z-40 flex items-end justify-center bg-black/20 px-4 pb-8 backdrop-blur-sm rise-in">
            <div className="glass-panel flex w-full max-w-xl flex-col gap-3 rounded-3xl p-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-line pb-2">
                <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-faint">Entrada por teclado</span>
                <button onClick={() => setIsKeyboardOpen(false)} className="rounded-lg p-1 text-faint hover:text-accent">
                  <X className="h-4 w-4" />
                </button>
              </div>
              {attachedFiles.length > 0 && (
                <div className="flex flex-wrap gap-1.5 py-1">
                  {attachedFiles.map((file, idx) => (
                    <div key={idx} className="flex items-center gap-1 rounded-full border border-accent/20 bg-accent/10 px-2.5 py-1 text-[9px] font-bold text-accent">
                      <Paperclip className="h-2.5 w-2.5" />
                      <span className="max-w-[100px] truncate">{file.name}</span>
                      <button onClick={() => setAttachedFiles((prev) => prev.filter((_, i) => i !== idx))} className="ml-1 hover:text-danger">
                        <Trash2 className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="glass-input flex items-center gap-2 p-2">
                <button onClick={() => fileInputRef.current?.click()} className="flex-shrink-0 rounded-xl p-2 text-faint hover:text-accent">
                  <Paperclip className="h-4 w-4" />
                </button>
                <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" multiple accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv" />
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
                  placeholder="Escribe tu consulta analítica…"
                  className="max-h-20 min-h-[32px] flex-1 resize-none bg-transparent pt-1.5 text-sm text-ink placeholder-faint focus:outline-none"
                  rows={1}
                />
                <button
                  onClick={() => {
                    handleSubmit();
                    setIsKeyboardOpen(false);
                  }}
                  disabled={!input.trim() && attachedFiles.length === 0}
                  className={`flex-shrink-0 rounded-xl p-2.5 transition-all ${
                    !input.trim() && attachedFiles.length === 0 ? 'text-faint' : 'bg-gradient-to-br from-brand to-accent text-white shadow-md'
                  }`}
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* FOOTER (MODO ACTIVO) */}
        {!isAmbientMode && (
          <footer className="z-30 flex items-center justify-between gap-3 border-t border-line bg-surface/40 px-4 py-3 backdrop-blur-md">
            <button
              onClick={handleNewChat}
              className="flex items-center gap-1 rounded-xl border border-line bg-surface p-2.5 text-[10px] font-bold uppercase tracking-wider text-muted shadow-sm transition-all hover:text-accent"
              title="Regresar a inicio"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Inicio
            </button>

            {isMobile ? (
              <div className="mx-auto flex max-w-md flex-1 items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={isRecording ? stopRecording : startRecording}
                  disabled={isTranscribing || isLoading}
                  className={`flex h-11 w-11 items-center justify-center rounded-full text-white shadow-md transition-all ${
                    isRecording ? 'animate-pulse bg-danger' : 'bg-gradient-to-br from-brand to-accent'
                  }`}
                >
                  {isRecording ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>
                <button
                  onClick={() => setIsKeyboardOpen(true)}
                  className="rounded-xl border border-line bg-surface p-2.5 text-faint shadow-sm transition-all hover:text-accent"
                  title="Escribir"
                >
                  <Keyboard className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="mx-auto flex max-w-lg flex-1 flex-col gap-2">
                {attachedFiles.length > 0 && (
                  <div className="flex flex-wrap justify-center gap-1.5 py-1">
                    {attachedFiles.map((file, idx) => (
                      <div key={idx} className="flex items-center gap-1 rounded-full border border-accent/20 bg-accent/10 px-2.5 py-0.5 text-[9px] font-bold text-accent">
                        <Paperclip className="h-2.5 w-2.5" />
                        <span className="max-w-[100px] truncate">{file.name}</span>
                        <button onClick={() => setAttachedFiles((prev) => prev.filter((_, i) => i !== idx))} className="ml-1 hover:text-danger">
                          <Trash2 className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="glass-input flex items-center gap-2 p-2">
                  <button onClick={() => fileInputRef.current?.click()} className="flex-shrink-0 rounded-xl p-2 text-faint transition-all hover:bg-black/5 hover:text-accent dark:hover:bg-white/5" title="Adjuntar archivo">
                    <Paperclip className="h-4 w-4" />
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
                    placeholder="Escribe tu consulta o usa el micrófono…"
                    className="max-h-12 min-h-[24px] flex-1 resize-none bg-transparent pt-1 text-sm text-ink placeholder-faint focus:outline-none"
                    rows={1}
                  />
                  <button
                    type="button"
                    onClick={isRecording ? stopRecording : startRecording}
                    disabled={isTranscribing || isLoading}
                    className={`flex-shrink-0 rounded-xl p-2 transition-all ${
                      isRecording ? 'animate-pulse bg-danger text-white' : 'text-faint hover:bg-black/5 hover:text-accent dark:hover:bg-white/5'
                    }`}
                    title={isRecording ? 'Detener grabación' : 'Grabar voz'}
                  >
                    {isRecording ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  </button>
                  <button
                    onClick={() => handleSubmit()}
                    disabled={!input.trim() && attachedFiles.length === 0}
                    className={`flex-shrink-0 rounded-xl p-2 transition-all ${
                      !input.trim() && attachedFiles.length === 0 ? 'text-faint' : 'bg-gradient-to-br from-brand to-accent text-white shadow-md hover:brightness-110'
                    }`}
                    title="Enviar consulta"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {isLoading ? (
              <button
                onClick={stopGenerating}
                className="rounded-xl bg-danger p-2.5 text-white shadow-md transition-all hover:brightness-110"
                title="Detener respuesta"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
              </button>
            ) : (
              <div className="h-9 w-9" />
            )}
          </footer>
        )}
      </div>
    </div>
  );
}
