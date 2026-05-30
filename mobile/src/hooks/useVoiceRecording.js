import { useState, useRef } from 'react';
import { Audio } from 'expo-av';
import { Platform } from 'react-native';
import axios from 'axios';

/**
 * Hook para grabación de voz y transcripción via Whisper.
 * Diseñado para el ciclo manos-libres de ORBIS.
 */
export const useVoiceRecording = (voiceServerUrl = 'http://172.16.71.208:8005') => {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const recordingRef = useRef(null);

  const requestPermissions = async () => {
    const { status } = await Audio.requestPermissionsAsync();
    return status === 'granted';
  };

  /**
   * Inicia la grabación de audio.
   * @returns {boolean} true si comenzó correctamente.
   */
  const startRecording = async () => {
    try {
      const granted = await requestPermissions();
      if (!granted) {
        console.warn('⚠️ Permiso de micrófono denegado.');
        return false;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
      });

      const rec = new Audio.Recording();
      await rec.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      await rec.startAsync();
      recordingRef.current = rec;
      setIsRecording(true);
      return true;
    } catch (err) {
      console.error('❌ Error iniciando grabación:', err);
      setIsRecording(false);
      return false;
    }
  };

  /**
   * Detiene la grabación y envía el audio a Whisper.
   * @returns {string|null} Texto transcrito o null si falla.
   */
  const stopAndTranscribe = async () => {
    if (!recordingRef.current) return null;
    setIsRecording(false);
    setIsTranscribing(true);

    try {
      const rec = recordingRef.current;
      recordingRef.current = null;

      await rec.stopAndUnloadAsync();
      const uri = rec.getURI();

      console.log('🎙️ Grabación detenida. URI del archivo local:', uri);
      console.log('📤 Enviando petición de transcripción a:', `${voiceServerUrl}/transcribe`);

      if (!uri) throw new Error('URI de audio vacía.');

      // Preparar modo de reproducción antes de enviar
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
      });

      // Solución al bug de Android/Expo Go: Decodificar la URI local dos veces porque contiene dobles codificaciones URL 
      // (ej. %252F en lugar de / y %2540 en lugar de @), lo cual causa que la subida nativa de Android falle con "Network request failed".
      let cleanUri = uri;
      if (Platform.OS === 'android' && uri) {
        try {
          cleanUri = decodeURIComponent(decodeURIComponent(uri));
        } catch (e) {
          try {
            cleanUri = decodeURIComponent(uri);
          } catch (err) {}
        }
      }
      console.log('🧹 URI procesada para Android (doble decodificación):', cleanUri);

      const formData = new FormData();
      formData.append('file', {
        uri: cleanUri,
        type: Platform.OS === 'android' ? 'audio/x-m4a' : 'audio/m4a',
        name: 'voice.m4a',
      });

      console.log('🎙️ Iniciando subida con fetch nativo a:', `${voiceServerUrl}/transcribe`);

      const response = await fetch(`${voiceServerUrl}/transcribe`, {
        method: 'POST',
        body: formData,
        headers: {
          'Accept': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`Error de red del servidor: ${response.status}`);
      }

      const result = await response.json();
      const text = result?.text?.trim() ?? '';
      return text || null;

    } catch (err) {
      console.error('❌ Error transcribiendo audio:', err.message);
      return null;
    } finally {
      setIsTranscribing(false);
    }
  };

  /**
   * Cancela la grabación en curso sin transcribir.
   */
  const cancelRecording = async () => {
    if (recordingRef.current) {
      try {
        await recordingRef.current.stopAndUnloadAsync();
      } catch (e) {}
      recordingRef.current = null;
    }
    setIsRecording(false);
    setIsTranscribing(false);
  };

  return {
    isRecording,
    isTranscribing,
    startRecording,
    stopAndTranscribe,
    cancelRecording,
  };
};
