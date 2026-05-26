import { useState, useRef } from 'react';
import { RTCPeerConnection, mediaDevices, RTCSessionDescription } from 'react-native-webrtc';

export const useVoiceRecording = (onTranscription) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const pcRef = useRef(null);
  const streamRef = useRef(null);

  const startRecording = async () => {
    try {
      setIsRecording(true);

      const stream = await mediaDevices.getUserMedia({
        audio: true,
        video: false,
      });
      streamRef.current = stream;

      const configuration = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
      const pc = new RTCPeerConnection(configuration);
      pcRef.current = pc;

      // Agregamos nuestro micrófono al PeerConnection
      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });

      // Recibir el audio de Orbis
      pc.ontrack = (event) => {
        if (event.track.kind === 'audio') {
          console.log('🔊 Audio de Orbis recibido en vivo.');
        }
      };

      // Crear Oferta WebRTC
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      // Enviar la oferta al backend Pipecat
      // Nota: Debemos configurar el pipecat_server.py para recibir /offer
      const SERVER_URL = 'http://172.16.71.208:8006';
      const response = await fetch(`${SERVER_URL}/offer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sdp: offer.sdp,
          type: offer.type,
        }),
      });

      const answer = await response.json();
      await pc.setRemoteDescription(new RTCSessionDescription(answer));

    } catch (err) {
      console.error('Error iniciando WebRTC:', err);
      setIsRecording(false);
    }
  };

  const stopRecording = () => {
    setIsRecording(false);
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    // En WebRTC real, el servidor envía un evento de texto cuando acaba de procesar.
    // Aquí podríamos simular que ya terminó.
    onTranscription("Procesando voz...");
  };

  return {
    isRecording,
    isTranscribing,
    startRecording,
    stopRecording,
  };
};
