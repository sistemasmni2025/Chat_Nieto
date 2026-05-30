import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, Easing } from 'react-native';
import Svg, {
  Circle, Path, Defs, RadialGradient, Stop, Polygon, LinearGradient, G
} from 'react-native-svg';

/**
 * OrbisFace – GeoBuddy Edition
 * A stunning, high-fidelity glassmorphic polyhedral crystal companion
 * with internal glowing neon nebulae and reactive digital face.
 */
const OrbisFace = ({ mode = 'idle', size = 260 }) => {
  // Animations
  const floatAnim = useRef(new Animated.Value(0)).current;      // Continuous floating/bobbing
  const scaleValue = useRef(new Animated.Value(1)).current;     // Breathing/pulsing scale
  const glowPulse = useRef(new Animated.Value(0.85)).current;   // Neon glow intensity pulse

  const eyeBlinkY = useRef(new Animated.Value(1)).current;      // Eye blink scale
  const mouthScaleY = useRef(new Animated.Value(1)).current;    // Mouth speech scale

  // 1. ORGANIC FLOATING BOBBING EFFECT (Continuous, runs on Native Driver)
  useEffect(() => {
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -8,
          duration: 3200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 8,
          duration: 3200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    floatLoop.start();
    return () => floatLoop.stop();
  }, []);

  // 2. STATE-SPECIFIC PULSING & TALKING LOOPS (100% Native-driven)
  useEffect(() => {
    scaleValue.setValue(1);
    glowPulse.setValue(0.85);
    mouthScaleY.setValue(1.0);

    let pulseLoop;
    let glowLoop;
    let speakLoop;

    if (mode === 'idle') {
      pulseLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(scaleValue, { toValue: 1.025, duration: 2500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(scaleValue, { toValue: 0.975, duration: 2500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        ])
      );
      glowLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(glowPulse, { toValue: 1.0, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(glowPulse, { toValue: 0.65, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        ])
      );
      pulseLoop.start();
      glowLoop.start();

    } else if (mode === 'listening') {
      pulseLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(scaleValue, { toValue: 1.04, duration: 700, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(scaleValue, { toValue: 0.96, duration: 700, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        ])
      );
      glowLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(glowPulse, { toValue: 1.10, duration: 600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(glowPulse, { toValue: 0.70, duration: 600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        ])
      );
      pulseLoop.start();
      glowLoop.start();

    } else if (mode === 'processing') {
      pulseLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(scaleValue, { toValue: 1.03, duration: 350, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(scaleValue, { toValue: 0.97, duration: 350, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        ])
      );
      glowLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(glowPulse, { toValue: 1.15, duration: 400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(glowPulse, { toValue: 0.75, duration: 400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        ])
      );
      pulseLoop.start();
      glowLoop.start();

    } else if (mode === 'speaking') {
      pulseLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(scaleValue, { toValue: 1.05, duration: 250, easing: Easing.out(Easing.ease), useNativeDriver: true }),
          Animated.timing(scaleValue, { toValue: 0.95, duration: 220, easing: Easing.in(Easing.ease), useNativeDriver: true }),
        ])
      );
      glowLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(glowPulse, { toValue: 1.20, duration: 300, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(glowPulse, { toValue: 0.70, duration: 300, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        ])
      );
      
      speakLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(mouthScaleY, { toValue: 1.5, duration: 110, easing: Easing.out(Easing.ease), useNativeDriver: true }),
          Animated.timing(mouthScaleY, { toValue: 0.5, duration: 80, easing: Easing.in(Easing.ease), useNativeDriver: true }),
          Animated.timing(mouthScaleY, { toValue: 1.3, duration: 130, easing: Easing.out(Easing.ease), useNativeDriver: true }),
          Animated.timing(mouthScaleY, { toValue: 0.4, duration: 90, easing: Easing.in(Easing.ease), useNativeDriver: true }),
        ])
      );

      pulseLoop.start();
      glowLoop.start();
      speakLoop.start();

    } else if (mode === 'error') {
      Animated.timing(scaleValue, { toValue: 0.90, duration: 400, useNativeDriver: true }).start();
      Animated.timing(glowPulse, { toValue: 0.40, duration: 400, useNativeDriver: true }).start();
    }

    return () => {
      if (pulseLoop) pulseLoop.stop();
      if (glowLoop) glowLoop.stop();
      if (speakLoop) speakLoop.stop();
    };
  }, [mode]);

  // 3. EYE BLINKING CYCLE (Periodical cute blinking)
  useEffect(() => {
    const runBlinkCycle = () => {
      if (mode === 'error' || mode === 'processing') return;
      Animated.sequence([
        Animated.timing(eyeBlinkY, { toValue: 0.15, duration: 80, useNativeDriver: true }),
        Animated.timing(eyeBlinkY, { toValue: 1.0, duration: 100, useNativeDriver: true }),
      ]).start();
    };
    const blinkInterval = setInterval(runBlinkCycle, 4000);
    return () => clearInterval(blinkInterval);
  }, [mode]);

  // --- RENDERS DE EXPRESIONES DIGITALES ---
  const renderEyes = () => {
    if (mode === 'error') {
      return (
        <G>
          {/* Angry / Sad eyes (X X) mapped in 260x260 coordinate space */}
          <Path d="M 104,116 L 118,128" stroke="#EF4444" strokeWidth="4.5" strokeLinecap="round" />
          <Path d="M 118,116 L 104,128" stroke="#EF4444" strokeWidth="4.5" strokeLinecap="round" />
          <Path d="M 142,116 L 156,128" stroke="#EF4444" strokeWidth="4.5" strokeLinecap="round" />
          <Path d="M 156,116 L 142,128" stroke="#EF4444" strokeWidth="4.5" strokeLinecap="round" />
        </G>
      );
    }

    if (mode === 'processing') {
      return (
        <G>
          {/* Futuristic horizontal scanner eyes */}
          <Path d="M 103,122 L 119,122" stroke="#38BDF8" strokeWidth="4.5" strokeLinecap="round" />
          <Path d="M 141,122 L 157,122" stroke="#38BDF8" strokeWidth="4.5" strokeLinecap="round" />
        </G>
      );
    }

    // Default / Idle / Speaking / Listening: Beautiful clean glowing white circular eyes (exact match of Image!)
    return (
      <G>
        {/* Left Eye: Beautiful solid white glowing circle with a subtle outer glow shadow */}
        <Circle cx="111" cy="122" r="8" fill="#FFFFFF" />

        {/* Right Eye: Beautiful solid white glowing circle */}
        <Circle cx="149" cy="122" r="8" fill="#FFFFFF" />
      </G>
    );
  };

  const renderMouth = () => {
    if (mode === 'error') {
      return (
        <Path d="M 118,145 Q 130,137 142,145" stroke="#EF4444" strokeWidth="3.5" strokeLinecap="round" fill="none" />
      );
    }

    if (mode === 'processing') {
      return (
        <Circle cx="130" cy="143" r="3.5" stroke="#38BDF8" strokeWidth="3.0" fill="none" />
      );
    }

    // Speaking or Idle: Adorable simple thick white curved happy crescent line matching GeoBuddy render exactly
    return (
      <Path 
        d="M 115,140 Q 130,152 145,140" 
        stroke="#FFFFFF" 
        strokeWidth="4.0" 
        strokeLinecap="round" 
        fill="none" 
      />
    );
  };

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      
      {/* ── ROOT FLOATING GEOMETRIC CHASSIS (GeoBuddy Glassmorphic Quartz) ── */}
      <Animated.View style={[
        styles.absoluteLayer,
        {
          transform: [
            { translateY: floatAnim },
            { scale: scaleValue }
          ]
        }
      ]}>
        
        {/* LAYER 1: INTERNAL GLOW CORE (Stunning Pink & Blue glowing nebulae matching reference) */}
        <Animated.View style={[
          styles.absoluteLayer,
          {
            opacity: glowPulse,
            transform: [{ scale: glowPulse }]
          }
        ]}>
          <Svg width={size} height={size} viewBox="0 0 260 260">
            <Defs>
              {/* Soft, highly luminous coral rose / pink gradient (bottom-left and top-right) */}
              <RadialGradient id="pinkGlow" cx="70" cy="190" r="110" gradientUnits="userSpaceOnUse">
                <Stop offset="0%" stopColor="#FFF1F2" stopOpacity="0.95" />
                <Stop offset="30%" stopColor="#FDA4AF" stopOpacity="0.80" />
                <Stop offset="65%" stopColor="#F472B6" stopOpacity="0.40" />
                <Stop offset="100%" stopColor="transparent" stopOpacity="0" />
              </RadialGradient>
              <RadialGradient id="pinkGlowTop" cx="190" cy="70" r="110" gradientUnits="userSpaceOnUse">
                <Stop offset="0%" stopColor="#FFF1F2" stopOpacity="0.95" />
                <Stop offset="30%" stopColor="#FDA4AF" stopOpacity="0.80" />
                <Stop offset="65%" stopColor="#F472B6" stopOpacity="0.40" />
                <Stop offset="100%" stopColor="transparent" stopOpacity="0" />
              </RadialGradient>

              {/* Soft, highly luminous sky-blue / cyan gradient (top-left and bottom-right) */}
              <RadialGradient id="cyanGlow" cx="70" cy="70" r="110" gradientUnits="userSpaceOnUse">
                <Stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.95" />
                <Stop offset="30%" stopColor="#7DD3FC" stopOpacity="0.80" />
                <Stop offset="65%" stopColor="#38BDF8" stopOpacity="0.40" />
                <Stop offset="100%" stopColor="transparent" stopOpacity="0" />
              </RadialGradient>
              <RadialGradient id="cyanGlowBottom" cx="190" cy="190" r="110" gradientUnits="userSpaceOnUse">
                <Stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.95" />
                <Stop offset="30%" stopColor="#7DD3FC" stopOpacity="0.80" />
                <Stop offset="65%" stopColor="#38BDF8" stopOpacity="0.40" />
                <Stop offset="100%" stopColor="transparent" stopOpacity="0" />
              </RadialGradient>
            </Defs>

            {/* Neon gas clouds pulsing inside the crystal body */}
            <Circle cx="80" cy="180" r="85" fill="url(#pinkGlow)" />
            <Circle cx="180" cy="80" r="85" fill="url(#pinkGlowTop)" />
            <Circle cx="80" cy="80" r="85" fill="url(#cyanGlow)" />
            <Circle cx="180" cy="180" r="85" fill="url(#cyanGlowBottom)" />
          </Svg>
        </Animated.View>

        {/* LAYER 2: GLASSMORPHIC FACETED 3D CRYSTAL (Hexagonal/Octahedral Quartz Structure - High Fidelity) */}
        <View style={styles.absoluteLayer}>
          <Svg width={size} height={size} viewBox="0 0 260 260">
            <Defs>
              {/* Premium color bleed gradient for crystal edge refraction */}
              <LinearGradient id="crystalBorder" x1="0%" y1="100%" x2="100%" y2="0%">
                <Stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.75" />
                <Stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.90" />
                <Stop offset="100%" stopColor="#FDA4AF" stopOpacity="0.75" />
              </LinearGradient>
            </Defs>

            {/* 1. Top Facet Triangle */}
            <Polygon 
              points="100,50 160,50 130,80" 
              fill="#FFFFFF" 
              fillOpacity="0.08" 
              stroke="#FFFFFF" 
              strokeWidth="1.2" 
              strokeOpacity="0.4"
            />
            {/* 2. Top-Right Facet Quad */}
            <Polygon 
              points="160,50 220,110 180,130 130,80" 
              fill="#FFFFFF" 
              fillOpacity="0.12" 
              stroke="#FFFFFF" 
              strokeWidth="1.2" 
              strokeOpacity="0.5"
            />
            {/* 3. Bottom-Right Facet Quad */}
            <Polygon 
              points="220,150 160,210 130,180 180,130" 
              fill="#1E293B" 
              fillOpacity="0.15" 
              stroke="#FFFFFF" 
              strokeWidth="1.0" 
              strokeOpacity="0.25"
            />
            {/* 4. Bottom Facet Triangle */}
            <Polygon 
              points="160,210 100,210 130,180" 
              fill="#1E293B" 
              fillOpacity="0.10" 
              stroke="#FFFFFF" 
              strokeWidth="1.0" 
              strokeOpacity="0.2"
            />
            {/* 5. Bottom-Left Facet Quad */}
            <Polygon 
              points="100,210 40,150 80,130 130,180" 
              fill="#FFFFFF" 
              fillOpacity="0.06" 
              stroke="#FFFFFF" 
              strokeWidth="1.2" 
              strokeOpacity="0.3"
            />
            {/* 6. Top-Left Facet Quad */}
            <Polygon 
              points="40,110 100,50 130,80 80,130" 
              fill="#FFFFFF" 
              fillOpacity="0.18" 
              stroke="#FFFFFF" 
              strokeWidth="1.5" 
              strokeOpacity="0.6"
            />
            {/* 7. Center Diamond Visor Facet (Where the digital soul floats!) */}
            <Polygon 
              points="130,80 180,130 130,180 80,130" 
              fill="#FFFFFF" 
              fillOpacity="0.04" 
              stroke="#FFFFFF" 
              strokeWidth="1.8" 
              strokeOpacity="0.45"
            />
            
            {/* 8. Inner wireframe linking lines (Ensures no gaps and adds high-end mecha crystal details) */}
            <Path d="M 100,50 L 130,80" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.4" />
            <Path d="M 160,50 L 130,80" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.4" />
            <Path d="M 220,110 L 180,130" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.4" />
            <Path d="M 220,150 L 180,130" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.4" />
            <Path d="M 160,210 L 130,180" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.4" />
            <Path d="M 100,210 L 130,180" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.4" />
            <Path d="M 40,150 L 80,130" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.4" />
            <Path d="M 40,110 L 80,130" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.4" />

            {/* 9. Extra thick outer crystal boundary borders (Refractive edge matching image!) */}
            <Polygon 
              points="100,50 160,50 220,110 220,150 160,210 100,210 40,150 40,110" 
              fill="none" 
              stroke="url(#crystalBorder)" 
              strokeWidth="3.2" 
              strokeLinejoin="round"
            />
            <Polygon 
              points="100,50 160,50 220,110 220,150 160,210 100,210 40,150 40,110" 
              fill="none" 
              stroke="#FFFFFF" 
              strokeWidth="0.8" 
              strokeOpacity="0.5" 
              strokeLinejoin="round"
            />
            
            {/* Subtle outer ambient glass shine highlights */}
            <Path 
              d="M 103,53 L 157,53" 
              stroke="#FFFFFF" 
              strokeWidth="2.2" 
              strokeLinecap="round" 
              strokeOpacity="0.8" 
            />
            <Path 
              d="M 45,115 L 95,58" 
              stroke="#FFFFFF" 
              strokeWidth="2.2" 
              strokeLinecap="round" 
              strokeOpacity="0.8" 
            />
          </Svg>
        </View>

        {/* ── INTERACTIVE DIGITAL FACE (Floating Glowing Hologram Core inside crystal) ── */}

        {/* LAYER 3: EXPRESSIVE GLOWING EYES (Blinks centered exactly in the diamond) */}
        <Animated.View style={[
          styles.eyesContainer,
          {
            width: size,
            height: size,
            transform: [{ scaleY: eyeBlinkY }]
          }
        ]}>
          <Svg width="100%" height="100%" viewBox="0 0 260 260">
            {renderEyes()}
          </Svg>
        </Animated.View>

        {/* LAYER 4: GESTICULATING VOICE PORTAL MOUTH (Lip-syncs dynamically) */}
        <Animated.View style={[
          styles.mouthContainer,
          {
            width: size,
            height: size,
            transform: [{ scaleY: mouthScaleY }]
          }
        ]}>
          <Svg width="100%" height="100%" viewBox="0 0 260 260">
            {renderMouth()}
          </Svg>
        </Animated.View>

      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  absoluteLayer: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  eyesContainer: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mouthContainer: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default OrbisFace;
