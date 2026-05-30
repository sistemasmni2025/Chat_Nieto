import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  ActivityIndicator,
  ScrollView,
  StatusBar,
  Animated,
  Easing,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Mic, Square, X, Bell, Award, Calendar, BarChart2, Table, RotateCw } from 'lucide-react-native';
import * as Speech from 'expo-speech';
import { Audio } from 'expo-av';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import OrbisFace from '../components/OrbisFace';
import VoiceWave from '../components/VoiceWave';
import { useVoiceRecording } from '../hooks/useVoiceRecording';

// ─────────────────────────────────────────────────────────────────────────────
// CONFIGURACIÓN DE SERVIDORES
// ─────────────────────────────────────────────────────────────────────────────
const SERVER_URL      = 'http://172.16.71.208:8000';
const VOICE_SERVER    = 'http://172.16.71.208:8005';

// Tiempo (ms) de silencio antes de que ORBIS deje de esperar respuesta
const AUTO_LISTEN_DELAY = 1000;

// ─────────────────────────────────────────────────────────────────────────────
// UTILIDADES
// ─────────────────────────────────────────────────────────────────────────────
const cleanText = (t = '') => t.trim().replace(/^[.\s]+|[.\s]+$/g, '');

const ChatScreen = () => {
  // ── Estados principales ──────────────────────────────────────────────────
  const [mode, setMode]               = useState('idle');
  const [serverStatus, setServerStatus] = useState('checking');
  const [userSpeech, setUserSpeech]   = useState('');
  const [orbisSpeech, setOrbisSpeech] = useState(
    'Hola, soy ORBIS. Estoy listo para ayudarte. Presiona el micrófono para comenzar.'
  );
  const [visualWidget, setVisualWidget] = useState(null);
  const [reminders, setReminders]       = useState([]);
  const [autoListenEnabled, setAutoListenEnabled] = useState(false);

  // Para impedir superposición de ciclos
  const isBusyRef     = useRef(false);
  const autoListenRef = useRef(null);
  const soundRef      = useRef(null);

  // Animación de puntos de carga
  const dotAnim = useRef(new Animated.Value(0)).current;

  // Hook de voz
  const { isRecording, isTranscribing, startRecording, stopAndTranscribe, cancelRecording } =
    useVoiceRecording(VOICE_SERVER);

  // ── Inicialización ───────────────────────────────────────────────────────
  useEffect(() => {
    checkServerHealth();
    loadReminders();
    const interval = setInterval(checkServerHealth, 30000);
    return () => {
      clearInterval(interval);
      Speech.stop();
      cancelRecording();
      if (autoListenRef.current) clearTimeout(autoListenRef.current);
    };
  }, []);

  // Animación continua de puntos
  useEffect(() => {
    Animated.loop(
      Animated.timing(dotAnim, {
        toValue: 1,
        duration: 1200,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();
  }, []);

  // ── Servidor ─────────────────────────────────────────────────────────────
  const checkServerHealth = async () => {
    try {
      const { status } = await axios.get(`${VOICE_SERVER}/health`, { timeout: 5000 });
      setServerStatus(status === 200 ? 'online' : 'error');
    } catch {
      setServerStatus('offline');
    }
  };

  // ── Recordatorios ────────────────────────────────────────────────────────
  const loadReminders = async () => {
    try {
      const saved = await AsyncStorage.getItem('@orbis_reminders');
      if (saved) setReminders(JSON.parse(saved));
    } catch {}
  };

  const saveReminder = async (event, time) => {
    const newRem = { id: Date.now().toString(), event, time, active: true };
    const updated = [newRem, ...reminders];
    setReminders(updated);
    await AsyncStorage.setItem('@orbis_reminders', JSON.stringify(updated)).catch(() => {});
  };

  // ── TTS (habla de ORBIS) ─────────────────────────────────────────────────
  const speakResponse = useCallback(async (text, onComplete) => {
    setMode('speaking');
    setOrbisSpeech(text);
    Speech.stop();

    try {
      // 1. Detener cualquier audio en reproducción previa
      if (soundRef.current) {
        try {
          await soundRef.current.unloadAsync();
        } catch (e) {}
        soundRef.current = null;
      }

      // 2. Configurar el modo de audio para reproducción
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
      });

      // 3. Generar la URL de streaming del servidor de voz Piper (GET)
      const audioUrl = `${VOICE_SERVER}/speak?text=${encodeURIComponent(text)}`;
      console.log('🔊 Iniciando streaming de voz neural desde:', audioUrl);

      // 4. Cargar y reproducir el audio con expo-av
      const { sound } = await Audio.Sound.createAsync(
        { uri: audioUrl },
        { shouldPlay: true },
        (status) => {
          if (status.didJustFinish) {
            setMode('idle');
            // Limpiar recurso
            sound.unloadAsync().catch(() => {});
            soundRef.current = null;
            if (onComplete) onComplete();
          }
        }
      );

      soundRef.current = sound;

    } catch (err) {
      console.warn('⚠️ No se pudo reproducir la voz neural del servidor, usando fallback robótico:', err.message);
      
      // Fallback robusto al motor de voz robótico local del teléfono (expo-speech)
      Speech.speak(text, {
        language: 'es-MX',
        rate: 1.05,
        pitch: 1.0,
        onDone: () => {
          setMode('idle');
          if (onComplete) onComplete();
        },
        onStopped: () => {
          setMode('idle');
          if (onComplete) onComplete();
        },
        onError: () => {
          setMode('idle');
          if (onComplete) onComplete();
        },
      });
    }
  }, [VOICE_SERVER]);

  // ── Ciclo principal de voz ───────────────────────────────────────────────
  const runVoiceCycle = useCallback(async () => {
    if (isBusyRef.current) return;
    isBusyRef.current = true;

    try {
      // 1. ESCUCHAR
      const started = await startRecording();
      if (!started) {
        isBusyRef.current = false;
        return;
      }
      setMode('listening');
      setUserSpeech('Escuchando...');

    } catch (err) {
      console.error('❌ runVoiceCycle start error:', err);
      isBusyRef.current = false;
    }
  }, [startRecording]);

  const finishVoiceCycle = useCallback(async () => {
    if (!isRecording) return;

    // 2. TRANSCRIBIR
    setMode('processing');
    setUserSpeech('Transcribiendo...');

    const text = await stopAndTranscribe();
    const cleaned = cleanText(text || '');

    if (!cleaned || cleaned === '.') {
      setUserSpeech('No escuché nada.');
      setOrbisSpeech('No logré escuchar tu voz. Presiona el micrófono e intenta de nuevo.');
      setMode('idle');
      isBusyRef.current = false;
      return;
    }

    setUserSpeech(cleaned);
    setOrbisSpeech('Analizando consulta...');

    const lower = cleaned.toLowerCase();

    // ── Procesador de Recordatorios ──────────────────────────────────────
    if (lower.includes('recuerda') || lower.includes('recordatorio') || lower.includes('agenda') || lower.includes('agendar')) {
      const timeMatch  = cleaned.match(/(?:a las|las)\s+(\d{1,2}(?::\d{2})?\s*(?:pm|am|de la tarde|de la mañana|tarde|mañana)?)/i);
      const eventMatch = cleaned.match(/(?:recuérdame|recordatorio para|agendar|agenda)\s+(.*?)(?:\s+a las|\s+las|\s+hoy|\s+mañana|$)/i);

      const event = (eventMatch && eventMatch[1].trim().length > 2) ? eventMatch[1].trim() : 'Revisión general';
      const time  = timeMatch ? timeMatch[1].toUpperCase() : '6:00 PM';

      await saveReminder(event, time);
      setVisualWidget({ type: 'reminder', event, time });

      const msg = `Agendado: "${event}" a las ${time}.`;
      speakResponse(msg, () => scheduleAutoListen());
      isBusyRef.current = false;
      return;
    }

    // ── Procesador de Comparativas ───────────────────────────────────────
    if (lower.includes('compara') || lower.includes('comparativa') || lower.includes('costco') || lower.includes('precio fuera')) {
      const brand = lower.includes('michelin') ? 'Michelin Primacy 4' :
                    lower.includes('bridgestone') ? 'Bridgestone Ecopia' :
                    'Llanta Premium 205/55R16';
      const compData = { brand, local: 2450, costco: 2750, goodyear: 2890 };
      setVisualWidget({ type: 'comparison', data: compData });

      const msg = `He comparado precios para ${brand}. En Nieto: $2,450. En Costco: $2,750. En Goodyear: $2,890. ¡Nieto te ofrece el mejor precio!`;
      speakResponse(msg, () => scheduleAutoListen());
      isBusyRef.current = false;
      return;
    }

    // ── Consulta al cerebro local ────────────────────────────────────────
    try {
      const chatResp = await axios.post(`${SERVER_URL}/api/chat`, {
        mensaje:   cleaned,
        historial: [],
        modelo:    'OrbisMobile',
      }, {
        headers: { 'Connection': 'close' },
        timeout: 22000,
      });

      const botText = chatResp.data?.mensaje || '';
      const datos   = chatResp.data?.datos   || [];
      const sqlGen  = chatResp.data?.sql_generado;

      if (!botText || botText.toLowerCase().includes('error postgres')) {
        const fallback = 'No logré obtener esa información. ¿Puedes reformular tu pregunta?';
        setVisualWidget(null);
        speakResponse(fallback, () => scheduleAutoListen());
        isBusyRef.current = false;
        return;
      }

      // Selección de widget
      if (datos.length > 0 && sqlGen) {
        if (datos.length === 1) {
          setVisualWidget({ type: 'kpi', data: datos[0] });
        } else if (lower.includes('tabla') || lower.includes('lista')) {
          setVisualWidget({ type: 'table', data: datos });
        } else {
          setVisualWidget({ type: 'chart', data: datos });
        }
      } else {
        setVisualWidget(null);
      }

      speakResponse(botText, () => scheduleAutoListen());

    } catch (err) {
      console.error('❌ Error en /api/chat:', err.message);
      const errMsg = err.code === 'ECONNABORTED'
        ? 'El servidor tardó demasiado en responder. Intenta de nuevo.'
        : 'Hubo un problema de conexión con el cerebro de ORBIS.';
      setVisualWidget(null);
      speakResponse(errMsg, () => scheduleAutoListen());
    }

    isBusyRef.current = false;
  }, [isRecording, stopAndTranscribe, speakResponse]);

  // ── Auto-escucha continua ────────────────────────────────────────────────
  const scheduleAutoListen = useCallback(() => {
    if (!autoListenEnabled) return;
    autoListenRef.current = setTimeout(() => {
      isBusyRef.current = false;
      runVoiceCycle();
    }, AUTO_LISTEN_DELAY);
  }, [autoListenEnabled, runVoiceCycle]);

  // ── Botón de micrófono ───────────────────────────────────────────────────
  const handleMicPress = async () => {
    if (mode === 'speaking') {
      Speech.stop();
      setMode('idle');
      isBusyRef.current = false;
      return;
    }

    if (isRecording) {
      await finishVoiceCycle();
    } else {
      isBusyRef.current = false;
      await runVoiceCycle();
    }
  };

  // ── Toggle modo manos libres ─────────────────────────────────────────────
  const toggleAutoListen = () => {
    const next = !autoListenEnabled;
    setAutoListenEnabled(next);
    if (!next && autoListenRef.current) {
      clearTimeout(autoListenRef.current);
    }
  };

  // ── Colores del micrófono ────────────────────────────────────────────────
  const getMicColor = () => {
    if (mode === 'listening')   return '#EF4444';
    if (mode === 'processing')  return '#A855F7';
    if (mode === 'speaking')    return '#10B981';
    return '#0284C7';
  };

  const getMicLabel = () => {
    if (mode === 'listening')   return 'TOCA PARA ENVIAR';
    if (mode === 'processing')  return 'ANALIZANDO...';
    if (mode === 'speaking')    return 'TOCA PARA SILENCIAR';
    return 'TOCA PARA HABLAR';
  };

  // ── Dot opacity animation ────────────────────────────────────────────────
  const dot1Opacity = dotAnim.interpolate({ inputRange: [0, 0.33, 0.66, 1], outputRange: [0.3, 1, 0.3, 0.3] });
  const dot2Opacity = dotAnim.interpolate({ inputRange: [0, 0.33, 0.66, 1], outputRange: [0.3, 0.3, 1, 0.3] });
  const dot3Opacity = dotAnim.interpolate({ inputRange: [0, 0.33, 0.66, 1], outputRange: [0.3, 0.3, 0.3, 1] });

  // ── Render widgets ───────────────────────────────────────────────────────
  const renderWidget = () => {
    if (!visualWidget) return null;
    const { type, data, event, time } = visualWidget;

    return (
      <View style={styles.widgetWrapper}>
        <View style={styles.widgetCard}>
          {/* Header */}
          <View style={styles.widgetHeader}>
            <View style={styles.widgetTitleGroup}>
              {type === 'chart'      && <BarChart2  size={14} color="#22d3ee" />}
              {type === 'table'      && <Table      size={14} color="#22d3ee" />}
              {type === 'kpi'        && <Award      size={14} color="#22d3ee" />}
              {type === 'reminder'   && <Calendar   size={14} color="#fdba74" />}
              {type === 'comparison' && <RotateCw   size={14} color="#22d3ee" />}
              <Text style={styles.widgetTitle}>
                {type === 'chart'      ? 'Análisis Gráfico' :
                 type === 'table'      ? 'Tabla de Datos'   :
                 type === 'kpi'        ? 'Indicador KPI'    :
                 type === 'reminder'   ? 'Recordatorio'     :
                 'Comparador de Precios'}
              </Text>
            </View>
            <TouchableOpacity onPress={() => setVisualWidget(null)} style={styles.closeBtn}>
              <X size={14} color="#64748B" />
            </TouchableOpacity>
          </View>

          {/* Body */}
          <View style={styles.widgetBody}>

            {type === 'reminder' && (
              <View style={styles.reminderRow}>
                <View style={styles.bellBox}>
                  <Bell size={22} color="#fdba74" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.reminderEvent} numberOfLines={1}>{event}</Text>
                  <Text style={styles.reminderTime}>⏰ {time}</Text>
                </View>
                <View style={styles.pill}>
                  <Text style={styles.pillText}>Activo</Text>
                </View>
              </View>
            )}

            {type === 'comparison' && data && (
              <View>
                <Text style={styles.compBrand}>{data.brand}</Text>
                {[['Nieto (Interno)', data.local, '#22d3ee'], ['Costco', data.costco, '#F8FAFC'], ['Goodyear', data.goodyear, '#F8FAFC']].map(([label, val, color]) => (
                  <View key={label} style={styles.compRow}>
                    <Text style={styles.compLabel}>{label}</Text>
                    <Text style={[styles.compVal, { color }]}>${val} MXN</Text>
                  </View>
                ))}
                <Text style={styles.savingsTag}>🎉 Ahorro hasta ${data.goodyear - data.local} pesos vs competencia</Text>
              </View>
            )}

            {type === 'kpi' && data && (
              <View style={styles.kpiBody}>
                <Text style={styles.kpiLabel}>{Object.keys(data)[0]?.toUpperCase()}</Text>
                <Text style={styles.kpiValue}>
                  {typeof Object.values(data)[0] === 'number' && Object.values(data)[0] > 1000
                    ? `$${Object.values(data)[0].toLocaleString()}`
                    : String(Object.values(data)[0] ?? '-')}
                </Text>
                <Text style={styles.kpiTrend}>🟢 Métrica consultada correctamente</Text>
              </View>
            )}

            {type === 'table' && Array.isArray(data) && (
              <ScrollView style={styles.tableScroll}>
                {data.slice(0, 12).map((row, i) => (
                  <View key={i} style={styles.tableRow}>
                    <Text style={styles.cellLeft} numberOfLines={1}>{String(Object.values(row)[0] ?? '')}</Text>
                    <Text style={styles.cellRight}>
                      {typeof Object.values(row)[1] === 'number'
                        ? Object.values(row)[1].toLocaleString()
                        : String(Object.values(row)[1] ?? '')}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            )}

            {type === 'chart' && Array.isArray(data) && (() => {
              const sample  = data[0] || {};
              let labelKey  = Object.keys(sample)[0];
              let valKey    = Object.keys(sample)[1] || labelKey;
              for (const k of Object.keys(sample)) {
                if (typeof sample[k] === 'number') valKey = k; else labelKey = k;
              }
              const limited = data.slice(0, 5);
              const maxVal  = Math.max(...limited.map(d => Number(d[valKey]) || 1), 1);
              return (
                <View>
                  {limited.map((item, i) => {
                    const label = String(item[labelKey] || '').substring(0, 14);
                    const val   = Number(item[valKey]) || 0;
                    const pct   = Math.min((val / maxVal) * 100, 100);
                    return (
                      <View key={i} style={styles.chartRow}>
                        <Text style={styles.chartLabel} numberOfLines={1}>{label}</Text>
                        <View style={styles.barTrack}>
                          <View style={[styles.barFill, { width: `${pct}%` }]} />
                        </View>
                        <Text style={styles.chartVal}>{val > 1000 ? `$${val.toLocaleString()}` : val}</Text>
                      </View>
                    );
                  })}
                </View>
              );
            })()}

          </View>
        </View>
      </View>
    );
  };

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor="#080C16" />

      {/* ── HEADER ── */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>O R B I S</Text>
          <View style={[styles.statusDot, {
            backgroundColor: serverStatus === 'online' ? '#10B981' :
                             serverStatus === 'checking' ? '#F59E0B' : '#EF4444'
          }]} />
        </View>

        {/* Botón modo manos libres */}
        <TouchableOpacity
          style={[styles.autoBtn, autoListenEnabled && styles.autoBtnActive]}
          onPress={toggleAutoListen}
          activeOpacity={0.8}
        >
          <Text style={[styles.autoBtnText, autoListenEnabled && styles.autoBtnTextActive]}>
            {autoListenEnabled ? '🎙 MANOS LIBRES ON' : '🔇 MANOS LIBRES'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* ── AVATAR ── */}
      <View style={styles.avatarContainer}>
        {/* Glow ring reactivo al estado */}
        <View style={[styles.glowRing, { borderColor: getMicColor(), opacity: mode !== 'idle' ? 0.25 : 0.1 }]} />
        <OrbisFace mode={mode} size={250} />
      </View>

      {/* ── SUBTÍTULOS DINÁMICOS ── */}
      <View style={styles.captionArea}>
        {(mode === 'listening' || mode === 'processing') && (
          <View style={styles.captionCard}>
            <Text style={styles.captionLabel}>
              {mode === 'listening' ? '🎤  TÚ' : '🧠  ORBIS PROCESANDO'}
            </Text>
            <View style={styles.captionRow}>
              <Text style={styles.captionText} numberOfLines={2}>
                {mode === 'listening' ? 'Escuchando...' : (userSpeech || 'Procesando...')}
              </Text>
              {mode === 'processing' && (
                <View style={styles.dotsRow}>
                  <Animated.View style={[styles.dot, { opacity: dot1Opacity }]} />
                  <Animated.View style={[styles.dot, { opacity: dot2Opacity }]} />
                  <Animated.View style={[styles.dot, { opacity: dot3Opacity }]} />
                </View>
              )}
            </View>
          </View>
        )}

        {mode === 'speaking' && (
          <View style={[styles.captionCard, styles.captionCardSpeaking]}>
            <Text style={styles.captionLabel}>🔊  ORBIS</Text>
            <Text style={styles.captionText} numberOfLines={3}>{orbisSpeech}</Text>
          </View>
        )}

        {mode === 'idle' && orbisSpeech !== '' && !isRecording && !isTranscribing && (
          <View style={[styles.captionCard, styles.captionCardIdle]}>
            <Text style={styles.captionText} numberOfLines={3}>{orbisSpeech}</Text>
          </View>
        )}
      </View>

      {/* ── WIDGET VISUAL ── */}
      {renderWidget()}

      {/* ── ONDA DE VOZ NEON ── */}
      <VoiceWave mode={mode} />
 
      {/* ── CONTROLES ── */}
      <View style={styles.controlsContainer}>
        <TouchableOpacity
          style={[
            styles.micButton,
            { backgroundColor: getMicColor(), shadowColor: getMicColor() }
          ]}
          onPress={handleMicPress}
          disabled={mode === 'processing'}
          activeOpacity={0.85}
          id="mic-button-main"
        >
          {mode === 'processing' ? (
            <ActivityIndicator size="large" color="#FFFFFF" />
          ) : mode === 'listening' ? (
            <Square size={30} color="#FFFFFF" fill="#FFFFFF" />
          ) : (
            <Mic size={32} color="#FFFFFF" />
          )}
        </TouchableOpacity>

        <Text style={styles.micLabel}>{getMicLabel()}</Text>

        {userSpeech !== '' && userSpeech !== 'Escuchando...' && (
          <View style={styles.userBubble}>
            <Text style={styles.userBubbleLabel}>Tú:</Text>
            <Text style={styles.userBubbleText} numberOfLines={2}>{userSpeech}</Text>
          </View>
        )}
      </View>

      {/* ── FOOTER ── */}
      <Text style={styles.footer}>ORBIS · MOTOR DE INTELIGENCIA NIETO</Text>
    </SafeAreaView>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// ESTILOS
// ─────────────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#080C16',
    justifyContent: 'space-between',
  },

  // ── Header ──────────────────────────────────────────────────────────────
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 8 : 4,
    paddingBottom: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0284C7',
    letterSpacing: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginLeft: 10,
  },
  autoBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  autoBtnActive: {
    borderColor: '#22d3ee',
    backgroundColor: 'rgba(34,211,238,0.12)',
  },
  autoBtnText: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  autoBtnTextActive: {
    color: '#22d3ee',
  },

  // ── Avatar ───────────────────────────────────────────────────────────────
  avatarContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  glowRing: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    borderWidth: 1.5,
  },

  // ── Captions ─────────────────────────────────────────────────────────────
  captionArea: {
    paddingHorizontal: 20,
    minHeight: 90,
    justifyContent: 'center',
  },
  captionCard: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    borderRadius: 20,
    paddingVertical: 12,
    paddingHorizontal: 18,
  },
  captionCardSpeaking: {
    borderColor: 'rgba(34,211,238,0.2)',
    backgroundColor: 'rgba(34,211,238,0.05)',
  },
  captionCardIdle: {
    borderColor: 'rgba(255,255,255,0.05)',
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  captionLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#38BDF8',
    letterSpacing: 2,
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  captionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  captionText: {
    fontSize: 14,
    color: '#F1F5F9',
    lineHeight: 21,
    fontWeight: '500',
    flex: 1,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 10,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#38BDF8',
    marginHorizontal: 2,
  },

  // ── Widgets ──────────────────────────────────────────────────────────────
  widgetWrapper: {
    paddingHorizontal: 20,
    paddingVertical: 6,
  },
  widgetCard: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    borderRadius: 22,
    padding: 14,
    elevation: 6,
  },
  widgetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    paddingBottom: 8,
    marginBottom: 10,
  },
  widgetTitleGroup: { flexDirection: 'row', alignItems: 'center' },
  widgetTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#38BDF8',
    marginLeft: 6,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  closeBtn: { padding: 4 },
  widgetBody: {},

  // Reminder
  reminderRow: { flexDirection: 'row', alignItems: 'center' },
  bellBox: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: 'rgba(253,186,116,0.1)',
    justifyContent: 'center', alignItems: 'center', marginRight: 12,
  },
  reminderEvent: { fontSize: 14, fontWeight: '700', color: '#F8FAFC' },
  reminderTime:  { fontSize: 11, color: '#94A3B8', marginTop: 2 },
  pill: {
    backgroundColor: 'rgba(16,185,129,0.15)',
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10,
  },
  pillText: { fontSize: 10, fontWeight: '800', color: '#10B981' },

  // Comparison
  compBrand: { fontSize: 13, fontWeight: '700', color: '#F8FAFC', marginBottom: 8 },
  compRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, borderBottomWidth: 1, borderColor: 'rgba(255,255,255,0.03)' },
  compLabel: { fontSize: 12, color: '#94A3B8', fontWeight: '500' },
  compVal: { fontSize: 12, fontWeight: '700', color: '#F8FAFC' },
  savingsTag: { fontSize: 11, color: '#10B981', fontWeight: '700', textAlign: 'center', marginTop: 8 },

  // KPI
  kpiBody: { alignItems: 'center', paddingVertical: 10 },
  kpiLabel: { fontSize: 10, color: '#64748B', fontWeight: '800', letterSpacing: 2 },
  kpiValue: { fontSize: 28, fontWeight: '900', color: '#FFFFFF', marginTop: 4, letterSpacing: 1 },
  kpiTrend: { fontSize: 11, color: '#10B981', fontWeight: '600', marginTop: 6 },

  // Table
  tableScroll: { maxHeight: 110 },
  tableRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingVertical: 7, borderBottomWidth: 1, borderColor: 'rgba(255,255,255,0.04)',
  },
  cellLeft: { fontSize: 12, color: '#F8FAFC', fontWeight: '600', width: '60%' },
  cellRight: { fontSize: 12, color: '#38BDF8', fontWeight: '700', textAlign: 'right', width: '35%' },

  // Chart
  chartRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 5 },
  chartLabel: { fontSize: 11, color: '#F8FAFC', fontWeight: '600', width: 62 },
  barTrack: {
    flex: 1, height: 7, backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 4, marginHorizontal: 8, overflow: 'hidden',
  },
  barFill: { height: '100%', backgroundColor: '#22d3ee', borderRadius: 4 },
  chartVal: { fontSize: 11, color: '#38BDF8', fontWeight: '800', width: 58, textAlign: 'right' },

  // ── Controles ────────────────────────────────────────────────────────────
  controlsContainer: {
    alignItems: 'center',
    paddingBottom: 8,
    paddingTop: 4,
  },
  micButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 14,
    elevation: 10,
  },
  micLabel: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '700',
    marginTop: 10,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  userBubble: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 30,
  },
  userBubbleLabel: {
    fontSize: 11,
    color: '#38BDF8',
    fontWeight: '800',
    marginRight: 6,
    marginTop: 1,
  },
  userBubbleText: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '500',
    flex: 1,
    textAlign: 'center',
  },

  // ── Footer ───────────────────────────────────────────────────────────────
  footer: {
    textAlign: 'center',
    color: '#334155',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.5,
    paddingBottom: Platform.OS === 'android' ? 8 : 0,
    paddingTop: 2,
  },
});

export default ChatScreen;
