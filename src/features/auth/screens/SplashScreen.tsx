/**
 * Animated launch splash: a field of IRIS icons (security, fire safety, HR,
 * sales) on bold brand indigo, with the logo in the middle.
 *
 * Timeline (UI thread, Reanimated):
 *   icons pop in from the centre outwards → logo card springs in with one glow
 *   pulse → wordmark + tagline rise in → the pattern drifts and bobs gently.
 * Once the intro has played (MIN_MS) and `ready` is true, the icons burst
 * outwards, the splash fades and `onFinish` is called. The app is already
 * rendered underneath (see RootNavigator), so nothing flashes.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Image, StatusBar, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import {
  BellRing, Briefcase, Building2, CalendarDays, Camera, Cctv, ClipboardCheck, Clock, FileText,
  Fingerprint, Flame, Handshake, Lock, MapPin, ShieldCheck, Siren, Target, TrendingUp, Users,
  Video, Wallet, type LucideIcon,
} from 'lucide-react-native';
import { AppText } from '@/components/common/AppText';
import { brandColors } from '@/design-system/tokens.generated';

const LOGO = require('@/assets/images/iris_logo.png');

/** Minimum time the intro plays before handing over (ms). */
const MIN_MS = 1800;
const MIN_MS_REDUCED = 800;
const INTRO_MS = 900; // icon pop-in window
const EXIT_MS = 340;
const CELL = 78; // pattern grid spacing (dp)
const LOGO_SIZE = 132;

// Ordered so neighbours in the grid mix the product areas.
const ICONS: LucideIcon[] = [
  Cctv, Fingerprint, Target, Flame, CalendarDays, ShieldCheck, Handshake, MapPin, Video, TrendingUp,
  Users, Lock, Briefcase, Clock, Siren, FileText, Camera, Wallet, BellRing, ClipboardCheck, Building2,
];

interface PatternItem {
  key: string;
  x: number;
  y: number;
  size: number;
  rotate: number;
  opacity: number;
  Icon: LucideIcon;
  /** Entrance delay (ms), by distance from the centre. */
  delay: number;
  /** Unit vector away from the centre, for the exit burst. */
  dx: number;
  dy: number;
  phase: number;
}

/** Small deterministic PRNG so the pattern is identical on every launch. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Staggered wallpaper grid covering the screen (+ one cell of bleed), centre left clear. */
export function buildPattern(width: number, height: number): PatternItem[] {
  const rand = seeded(20261228);
  const cx = width / 2;
  const cy = height / 2 - 20;
  // Content block (logo + wordmark + tagline) is ~220 dp tall, centred on cy:
  // logo ≈ cy-110…cy+22, text ≈ cy+48…cy+110. Keep both zones clear.
  const inLogoZone = (x: number, y: number) => Math.abs(x - cx) < LOGO_SIZE / 2 + 44 && y - cy > -150 && y - cy < 30;
  const inTextZone = (x: number, y: number) => Math.abs(x - cx) < 168 && y - cy >= 30 && y - cy < 138;
  const cols = Math.ceil(width / CELL) + 2;
  const rows = Math.ceil(height / (CELL * 0.82)) + 2;
  const maxDist = Math.hypot(width, height) / 2;
  const items: PatternItem[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = (c - 0.5) * CELL + (r % 2 ? CELL / 2 : 0) + (rand() - 0.5) * 14;
      const y = (r - 0.5) * CELL * 0.82 + (rand() - 0.5) * 12;
      const jitterRot = (rand() - 0.5) * 30;
      const size = 22 + Math.round(rand() * 8);
      const opacity = 0.2 + rand() * 0.12;
      const phase = rand() * Math.PI * 2;
      if (inLogoZone(x, y) || inTextZone(x, y)) continue;
      const dist = Math.hypot(x - cx, y - cy);
      items.push({
        key: `${r}-${c}`,
        x,
        y,
        size,
        rotate: jitterRot,
        opacity,
        Icon: ICONS[(r * 5 + c * 3) % ICONS.length],
        delay: Math.min(1, dist / maxDist) * 520,
        dx: (x - cx) / (dist || 1),
        dy: (y - cy) / (dist || 1),
        phase,
      });
    }
  }
  return items;
}

interface SplashIconProps {
  item: PatternItem;
  intro: SharedValue<number>;
  clock: SharedValue<number>;
  exit: SharedValue<number>;
  reduced: boolean;
}

function SplashIcon({ item, intro, clock, exit, reduced }: SplashIconProps) {
  const style = useAnimatedStyle(() => {
    // Per-icon entrance progress inside the shared intro window, with a soft overshoot.
    const local = reduced ? intro.value : Math.min(1, Math.max(0, (intro.value * INTRO_MS - item.delay) / 380));
    const p = local - 1;
    const pop = reduced ? local : 1 + 2.2 * p * p * p + 1.2 * p * p; // easeOutBack-ish
    const bob = reduced ? 0 : Math.sin(clock.value + item.phase) * 3;
    const out = exit.value;
    const burst = reduced ? 0 : 70;
    return {
      opacity: Math.min(1, local * 1.4) * item.opacity * (1 - out),
      transform: [
        { translateX: item.dx * out * burst },
        { translateY: bob + item.dy * out * burst },
        { rotate: `${item.rotate + (reduced ? 0 : Math.sin(clock.value * 0.5 + item.phase) * 4)}deg` },
        { scale: (0.4 + 0.6 * pop) * (1 + 0.15 * out) },
      ],
    };
  });

  const { Icon, size } = item;
  return (
    <Animated.View
      style={[styles.icon, { left: item.x - size / 2, top: item.y - size / 2, width: size, height: size }, style]}
    >
      <Icon size={size} color="#FFFFFF" strokeWidth={1.75} />
    </Animated.View>
  );
}

interface SplashScreenProps {
  /** True once the app knows where to go (auth check done). */
  ready?: boolean;
  /** Called after the exit animation; the parent then unmounts the splash. */
  onFinish?: () => void;
}

export function SplashScreen({ ready = false, onFinish }: SplashScreenProps) {
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const pattern = useMemo(() => buildPattern(width, height), [width, height]);

  const intro = useSharedValue(0);
  const clock = useSharedValue(0);
  const drift = useSharedValue(0);
  const exit = useSharedValue(0);
  const logo = useSharedValue(0);
  const glow = useSharedValue(0);
  const word = useSharedValue(0);
  const tag = useSharedValue(0);

  const [introDone, setIntroDone] = useState(false);
  const [exiting, setExiting] = useState(false);

  // Intro + ambient motion.
  useEffect(() => {
    if (reduced) {
      const fade = { duration: 250 };
      intro.value = withTiming(1, fade);
      logo.value = withTiming(1, fade);
      word.value = withTiming(1, fade);
      tag.value = withTiming(1, fade);
    } else {
      intro.value = withTiming(1, { duration: INTRO_MS + 400, easing: Easing.linear });
      logo.value = withDelay(150, withSpring(1, { damping: 11, stiffness: 140, mass: 0.9 }));
      glow.value = withDelay(380, withTiming(1, { duration: 1000, easing: Easing.out(Easing.cubic) }));
      word.value = withDelay(600, withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) }));
      tag.value = withDelay(720, withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) }));
      clock.value = withRepeat(withTiming(Math.PI * 2, { duration: 3200, easing: Easing.linear }), -1, false);
      drift.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 4200, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 4200, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        false,
      );
    }
    const t = setTimeout(() => setIntroDone(true), reduced ? MIN_MS_REDUCED : MIN_MS);
    return () => {
      clearTimeout(t);
      cancelAnimation(clock);
      cancelAnimation(drift);
    };
  }, [reduced, intro, logo, glow, word, tag, clock, drift]);

  // Hand over once both the intro has played and the app is ready.
  useEffect(() => {
    if (!ready || !introDone || exiting) return;
    setExiting(true);
    const done = () => onFinish?.();
    exit.value = withTiming(1, { duration: reduced ? 250 : EXIT_MS, easing: Easing.in(Easing.quad) }, (finished) => {
      if (finished) scheduleOnRN(done);
    });
  }, [ready, introDone, exiting, exit, reduced, onFinish]);

  const rootStyle = useAnimatedStyle(() => ({
    // Hold full opacity for the first part of the burst, then fade to reveal the app.
    opacity: interpolate(exit.value, [0, 0.35, 1], [1, 1, 0]),
  }));
  const layerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: drift.value * 14 }, { translateY: drift.value * -10 }],
  }));
  const logoStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, logo.value * 1.6),
    transform: [{ scale: (0.7 + 0.3 * logo.value) * (1 + 0.08 * exit.value) }],
  }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(glow.value, [0, 0.15, 1], [0, 0.45, 0]),
    transform: [{ scale: 1 + glow.value * 0.75 }],
  }));
  const wordStyle = useAnimatedStyle(() => ({
    opacity: word.value * (1 - exit.value),
    transform: [{ translateY: (1 - word.value) * 12 }],
  }));
  const tagStyle = useAnimatedStyle(() => ({
    opacity: tag.value * 0.75 * (1 - exit.value),
    transform: [{ translateY: (1 - tag.value) * 10 }],
  }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, rootStyle]} accessibilityLabel="IRIS is starting">
      <StatusBar key={String(ready)} barStyle="light-content" />

      {/* Brand gradient + soft glow behind the logo */}
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="splashBg" x1="0" y1="0" x2="0.35" y2="1">
            <Stop offset="0" stopColor={brandColors.splashBg} />
            <Stop offset="1" stopColor={brandColors.splashBgDeep} />
          </LinearGradient>
          <RadialGradient id="splashGlow" cx="50%" cy="48%" r="45%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.16} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={width} height={height} fill="url(#splashBg)" />
        <Rect width={width} height={height} fill="url(#splashGlow)" />
      </Svg>

      {/* Icon wallpaper */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, layerStyle]}>
        {pattern.map((item) => (
          <SplashIcon key={item.key} item={item} intro={intro} clock={clock} exit={exit} reduced={reduced} />
        ))}
      </Animated.View>

      {/* Logo, wordmark, tagline */}
      <View style={styles.center} pointerEvents="none">
        <View style={styles.logoSlot}>
          <Animated.View style={[styles.glowRing, glowStyle]} />
          <Animated.View style={[styles.logoCard, logoStyle]}>
            <View style={styles.logoClip}>
              <Image source={LOGO} style={styles.logoImage} resizeMode="cover" />
            </View>
          </Animated.View>
        </View>
        <Animated.View style={wordStyle}>
          <AppText style={styles.wordmark}>IRIS</AppText>
        </Animated.View>
        <Animated.View style={tagStyle}>
          <AppText style={styles.tagline}>Safer Tomorrow Together</AppText>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: brandColors.splashBg, zIndex: 100, elevation: 100 },
  icon: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  center: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', paddingBottom: 40 },
  logoSlot: { width: LOGO_SIZE, height: LOGO_SIZE, alignItems: 'center', justifyContent: 'center' },
  glowRing: {
    position: 'absolute',
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: 36,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  logoCard: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
    shadowColor: '#0B1240',
    shadowOpacity: 0.35,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 14,
  },
  logoClip: { flex: 1, borderRadius: 32, overflow: 'hidden' },
  logoImage: { width: LOGO_SIZE, height: LOGO_SIZE },
  wordmark: {
    marginTop: 26,
    fontSize: 34,
    lineHeight: 40,
    fontFamily: 'Inter-Bold',
    letterSpacing: 2,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  tagline: {
    marginTop: 6,
    fontSize: 11,
    lineHeight: 16,
    fontFamily: 'Inter-Medium',
    letterSpacing: 3,
    color: '#FFFFFF',
    textAlign: 'center',
    textTransform: 'uppercase',
  },
});
