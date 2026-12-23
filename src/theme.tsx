import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

/** Cores do Leve, no estilo dos apps do iPhone. */
const light = {
  bg: '#F2F2F7', // fundo cinza bem claro (como os Ajustes do iPhone)
  card: '#FFFFFF',
  text: '#111114',
  text2: '#6B6B72',
  text3: '#8E8E95',
  line: '#E5E5EA',
  fill: '#E9E9EE', // fundo de botões e campos
  ink: '#111114', // botão principal
  onInk: '#FFFFFF',
  green: '#2E9E74',
  greenBar: '#34B884',
  greenSoft: '#E7F6EF',
  greenText: '#1E6E50',
  orange: '#C46F00',
  orangeSoft: '#FFF3E0',
  red: '#D7322A',
  redSoft: '#FDECEB',
  tab: 'rgba(249,249,251,0.82)',
  tabLine: 'rgba(0,0,0,0.06)',
  shadow: '#000000',
};

const dark: typeof light = {
  bg: '#000000',
  card: '#1C1C1E',
  text: '#F5F5F7',
  text2: '#A1A1A8',
  text3: '#8E8E95',
  line: '#2C2C2E',
  fill: '#2C2C2E',
  ink: '#F5F5F7',
  onInk: '#111114',
  green: '#4CD39A',
  greenBar: '#34B884',
  greenSoft: '#12291F',
  greenText: '#7BE3B6',
  orange: '#FFB340',
  orangeSoft: '#3A2A12',
  red: '#FF6B61',
  redSoft: '#3A1513',
  tab: 'rgba(24,24,26,0.84)',
  tabLine: 'rgba(255,255,255,0.08)',
  shadow: '#000000',
};

export type Colors = typeof light;
export type Mode = 'system' | 'light' | 'dark';

/** Fonte Inter em cada peso (no Android o peso precisa ser um arquivo de fonte próprio). */
export const font = {
  thin: 'Inter_200ExtraLight',
  light: 'Inter_300Light',
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
};

/** Cores de cada tipo de conta (ícone colorido como no app Ajustes). */
export const tints = {
  light: {
    home: ['#EAF2FF', '#2F6FD6'], flash: ['#FFF3E0', '#E08600'], water: ['#E3F6FF', '#0A84C4'], wifi: ['#E8F1FF', '#2F6FD6'],
    card: ['#F1ECFF', '#6E4FD8'], phone: ['#E9F8EE', '#1F9D55'], car: ['#F2F2F7', '#4A4A50'], school: ['#FFF0F3', '#D6336C'],
    health: ['#FDECEB', '#D7322A'], other: ['#F2F2F7', '#4A4A50'],
  },
  dark: {
    home: ['#142440', '#64A0FF'], flash: ['#3A2A12', '#FFB340'], water: ['#0E2A3A', '#5AC8FA'], wifi: ['#142440', '#64A0FF'],
    card: ['#251C40', '#A58BFF'], phone: ['#12291F', '#4CD39A'], car: ['#2C2C2E', '#D1D1D6'], school: ['#3A1523', '#FF7AA8'],
    health: ['#3A1513', '#FF6B61'], other: ['#2C2C2E', '#D1D1D6'],
  },
} as const;

type ThemeValue = { c: Colors; scheme: 'light' | 'dark'; mode: Mode; setMode: (m: Mode) => void };
const ThemeContext = createContext<ThemeValue | null>(null);
const MODE_KEY = 'leve:theme:v1';

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<Mode>('system');

  useEffect(() => {
    AsyncStorage.getItem(MODE_KEY)
      .then((v) => {
        if (v === 'light' || v === 'dark' || v === 'system') setModeState(v);
      })
      .catch(() => {});
  }, []);

  const value = useMemo<ThemeValue>(() => {
    const scheme = mode === 'system' ? (system === 'dark' ? 'dark' : 'light') : mode;
    return {
      c: scheme === 'dark' ? dark : light,
      scheme,
      mode,
      setMode: (m) => {
        setModeState(m);
        AsyncStorage.setItem(MODE_KEY, m).catch(() => {});
      },
    };
  }, [mode, system]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const v = useContext(ThemeContext);
  if (!v) throw new Error('useTheme precisa estar dentro de <ThemeProvider>');
  return v;
}

type Styles = Record<string, ViewStyle | TextStyle | ImageStyle>;
const cache = new Map<string, unknown>();

/** Estilos que dependem das cores: guarda um por tema, para não recriar a cada desenho da tela. */
export function themed<T extends Styles>(name: string, fn: (c: Colors) => T) {
  return function useStyles(): T {
    const { c, scheme } = useTheme();
    const key = `${name}_${scheme}`;
    let s = cache.get(key) as T | undefined;
    if (!s) {
      s = StyleSheet.create(fn(c)) as T;
      cache.set(key, s);
    }
    return s;
  };
}
