/**
 * Peças de tela reaproveitadas em todo o app (botões, cartões, teclado de valor...).
 */
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRef, type ReactNode } from 'react';
import { Animated, Pressable, Text, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import type { BillIcon, Category } from '../core/calc';
import { font, themed, tints, useTheme } from '../theme';

export type IconName = keyof typeof Ionicons.glyphMap;

/** Altura da barra de abas (sem a área do sistema embaixo). */
export const TAB_H = 64;

// ------------------------------------------------------------------ nomes e ícones

export const BILL_ICONS: { key: BillIcon; icon: IconName; label: string }[] = [
  { key: 'home', icon: 'home', label: 'Moradia' },
  { key: 'flash', icon: 'flash', label: 'Luz' },
  { key: 'water', icon: 'water', label: 'Água' },
  { key: 'wifi', icon: 'wifi', label: 'Internet' },
  { key: 'card', icon: 'card', label: 'Cartão' },
  { key: 'phone', icon: 'phone-portrait', label: 'Celular' },
  { key: 'car', icon: 'car', label: 'Carro' },
  { key: 'school', icon: 'school', label: 'Estudo' },
  { key: 'health', icon: 'medkit', label: 'Saúde' },
  { key: 'other', icon: 'pricetag', label: 'Outra' },
];
export const billIcon = (k: BillIcon) => BILL_ICONS.find((b) => b.key === k)?.icon ?? 'pricetag';

export const CATEGORIES: { key: Category; icon: IconName; label: string }[] = [
  { key: 'food', icon: 'restaurant', label: 'Comida' },
  { key: 'transport', icon: 'bus', label: 'Transporte' },
  { key: 'market', icon: 'cart', label: 'Mercado' },
  { key: 'health', icon: 'heart', label: 'Saúde' },
  { key: 'fun', icon: 'happy', label: 'Lazer' },
  { key: 'other', icon: 'ellipsis-horizontal', label: 'Outros' },
];
export const category = (k: Category) => CATEGORIES.find((x) => x.key === k) ?? CATEGORIES[5];

const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const weekdayName = (i: number) => WEEKDAYS[i];
export const monthName = (i: number) => MONTHS[i];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "2026-12-27" → "Sexta, 27" (ou "Hoje", "Amanhã", "Ontem"). */
export function dayLabel(key: string, today: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d, 12);
  const t = today.split('-').map(Number);
  const diff = Math.round((date.getTime() - new Date(t[0], t[1] - 1, t[2], 12).getTime()) / 86400000);
  if (diff === 0) return 'Hoje';
  if (diff === 1) return 'Amanhã';
  if (diff === -1) return 'Ontem';
  if (diff > 1 && diff < 7) return `${cap(WEEKDAYS[date.getDay()])}, ${d}`;
  return `${d} de ${MONTHS[m - 1].slice(0, 3)}`;
}

/** "Terça, 23 de dezembro". */
export function longDate(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d, 12);
  return `${cap(WEEKDAYS[date.getDay()])}, ${d} de ${MONTHS[m - 1]}`;
}

// ------------------------------------------------------------------ toque com efeito

type TapProps = PressableProps & { style?: StyleProp<ViewStyle>; children?: ReactNode; haptic?: boolean; scale?: number };

/** Pressable que aceita animação (o estilo e o encolher ficam no próprio botão). */
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Botão que encolhe um pouco ao tocar (como no iPhone) e vibra de leve. */
export function Tap({ style, children, haptic, scale = 0.97, onPress, disabled, ...rest }: TapProps) {
  const v = useRef(new Animated.Value(1)).current;
  const to = (x: number) => Animated.spring(v, { toValue: x, useNativeDriver: true, speed: 40, bounciness: 0 }).start();
  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={() => to(scale)}
      onPressOut={() => to(1)}
      onPress={(e) => {
        if (haptic) Haptics.selectionAsync().catch(() => {});
        onPress?.(e);
      }}
      style={[style, { transform: [{ scale: v }] }, disabled && { opacity: 0.45 }]}
    >
      {children}
    </AnimatedPressable>
  );
}

// ------------------------------------------------------------------ blocos

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const s = useKit();
  return <View style={[s.card, style]}>{children}</View>;
}

export function SectionLabel({ children, color, right }: { children: ReactNode; color?: string; right?: ReactNode }) {
  const s = useKit();
  return (
    <View style={s.sectionRow}>
      <Text style={[s.sectionLabel, color ? { color } : null]}>{children}</Text>
      {right}
    </View>
  );
}

export function Separator({ inset = 66 }: { inset?: number }) {
  const s = useKit();
  return <View style={[s.sep, { marginLeft: inset }]} />;
}

/** Ícone colorido num quadradinho (como nos Ajustes do iPhone). */
export function IconBadge({ kind, size = 38 }: { kind: BillIcon; size?: number }) {
  const { scheme } = useTheme();
  const [bg, fg] = tints[scheme][kind];
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.29, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={billIcon(kind)} size={size * 0.5} color={fg} />
    </View>
  );
}

export function PrimaryButton({ label, onPress, disabled, style }: { label: string; onPress: () => void; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const s = useKit();
  return (
    <Tap haptic onPress={onPress} disabled={disabled} style={[s.primary, style]} accessibilityRole="button" accessibilityLabel={label}>
      <Text style={s.primaryTxt}>{label}</Text>
    </Tap>
  );
}

/** Seletor de duas ou mais opções (como o "segmented control" do iPhone). */
export function Segmented<T extends string>({ options, value, onChange }: { options: { key: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const s = useKit();
  return (
    <View style={s.seg}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable key={o.key} onPress={() => onChange(o.key)} style={[s.segItem, on && s.segOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
            <Text style={[s.segTxt, on && s.segTxtOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ------------------------------------------------------------------ valor em reais

/** Valor grande e fino, com centavos apagados. `digits` = só os números digitados ("3500" = R$ 35,00). */
export function AmountDisplay({ digits, tone }: { digits: string; tone?: string }) {
  const s = useKit();
  const n = Number(digits || '0') / 100;
  const [int, dec] = n.toFixed(2).split('.');
  return (
    <View style={s.amountRow}>
      <Text style={s.amountCur}>R$</Text>
      <Text style={[s.amountInt, tone ? { color: tone } : null]} adjustsFontSizeToFit numberOfLines={1}>
        {int.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
      </Text>
      <Text style={s.amountDec}>,{dec}</Text>
    </View>
  );
}

/** Teclado numérico de valor: cada número entra pela direita, como na maquininha. */
export function AmountPad({ digits, onChange, max = 9 }: { digits: string; onChange: (d: string) => void; max?: number }) {
  const s = useKit();
  const { c } = useTheme();
  const press = (k: string) => {
    Haptics.selectionAsync().catch(() => {});
    if (k === 'del') onChange(digits.slice(0, -1));
    else if (k === '00') onChange(digits ? (digits + '00').slice(0, max) : '');
    else if (digits.length < max) onChange((digits + k).replace(/^0+/, ''));
  };
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'del'];
  return (
    <View style={s.pad}>
      {keys.map((k) => (
        <Pressable
          key={k}
          onPress={() => press(k)}
          onLongPress={k === 'del' ? () => onChange('') : undefined}
          style={({ pressed }) => [s.key, (k === 'del' || k === '00') && s.keyFlat, pressed && { opacity: 0.5 }]}
          accessibilityRole="button"
          accessibilityLabel={k === 'del' ? 'Apagar' : k}
        >
          {k === 'del' ? <Ionicons name="backspace-outline" size={26} color={c.text} /> : <Text style={s.keyTxt}>{k}</Text>}
        </Pressable>
      ))}
    </View>
  );
}

export const digitsOf = (n: number) => (n > 0 ? String(Math.round(n * 100)) : '');

// ------------------------------------------------------------------ estilos

export const useKit = themed('kit', (c) => ({
  card: { backgroundColor: c.card, borderRadius: 18, overflow: 'hidden' },
  sectionRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginHorizontal: 20, marginTop: 22, marginBottom: 8 },
  sectionLabel: { fontFamily: font.semibold, fontSize: 13, letterSpacing: 0.4, textTransform: 'uppercase', color: c.text2 },
  sep: { height: 1, backgroundColor: c.line },
  primary: { height: 54, borderRadius: 16, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' },
  primaryTxt: { fontFamily: font.semibold, fontSize: 17, color: c.onInk },
  seg: { flexDirection: 'row', backgroundColor: c.fill, borderRadius: 10, padding: 3 },
  segItem: { flex: 1, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: c.card, shadowColor: c.shadow, shadowOpacity: 0.1, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
  segTxt: { fontFamily: font.medium, fontSize: 14, color: c.text2 },
  segTxtOn: { fontFamily: font.semibold, color: c.text },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 6, paddingHorizontal: 20 },
  amountCur: { fontFamily: font.light, fontSize: 28, color: c.text2 },
  amountInt: { fontFamily: font.thin, fontSize: 72, letterSpacing: -3, color: c.text, includeFontPadding: false },
  amountDec: { fontFamily: font.thin, fontSize: 40, color: c.text3 },
  pad: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 6 },
  key: { width: '32.6%', height: 52, borderRadius: 12, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' },
  keyFlat: { backgroundColor: 'transparent' },
  keyTxt: { fontFamily: font.regular, fontSize: 24, color: c.text },
}));
