import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { brl, type Category } from '../core/calc';
import { useData } from '../store/data';
import { font, themed, useTheme } from '../theme';
import { AmountDisplay, AmountPad, CATEGORIES, PrimaryButton, Tap } from '../ui/kit';

/** "Novo gasto": valor, tipo e pronto. Já mostra como fica o "por dia" depois dele. */
export default function Gasto() {
  const insets = useSafeAreaInsets();
  const { summary: sum, addExpense } = useData();
  const { c } = useTheme();
  const s = useStyles();
  const [digits, setDigits] = useState('');
  const [cat, setCat] = useState<Category>('food');

  const value = Number(digits || '0') / 100;

  let preview: { text: string; strong: string; bad: boolean } | null = null;
  if (sum && value > 0) {
    const after = sum.free - value;
    if (after < 0) preview = { text: 'Isso deixa você', strong: `${brl(-after)} no vermelho`, bad: true };
    else if (sum.kind === 'daily') preview = { text: 'Livre depois disso:', strong: brl(after), bad: false };
    else preview = { text: 'Depois disso:', strong: `${brl(after / sum.daysLeft, { noCents: true })} por dia`, bad: false };
  }

  const save = () => {
    addExpense(value, cat);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    router.back();
  };

  return (
    <View style={[s.screen, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
      <View style={s.grab} />
      <View style={s.top}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={{ width: 84 }}>
          <Text style={s.cancel}>Cancelar</Text>
        </Pressable>
        <Text style={s.title}>Novo gasto</Text>
        <View style={{ width: 84 }} />
      </View>

      <View style={{ marginTop: 22 }}>
        <AmountDisplay digits={digits} />
      </View>
      <View style={s.previewWrap}>
        {preview ? (
          <View style={[s.preview, { backgroundColor: preview.bad ? c.redSoft : c.greenSoft }]}>
            <Text style={[s.previewTxt, { color: preview.bad ? c.red : c.greenText }]}>
              {preview.text} <Text style={{ fontFamily: font.bold }}>{preview.strong}</Text>
            </Text>
          </View>
        ) : (
          <Text style={s.previewHint}>Digite o valor</Text>
        )}
      </View>

      <View style={s.cats}>
        {CATEGORIES.map((k) => {
          const on = k.key === cat;
          return (
            <Tap key={k.key} haptic scale={0.95} onPress={() => setCat(k.key)} style={[s.cat, on && s.catOn]} accessibilityRole="radio" accessibilityState={{ checked: on }}>
              <Ionicons name={k.icon} size={21} color={on ? c.text : c.text2} />
              <Text style={[s.catTxt, on && s.catTxtOn]}>{k.label}</Text>
            </Tap>
          );
        })}
      </View>

      <View style={{ flex: 1 }} />
      <AmountPad digits={digits} onChange={setDigits} />
      <PrimaryButton label="Adicionar gasto" onPress={save} disabled={value <= 0} style={{ marginTop: 12 }} />
    </View>
  );
}

const useStyles = themed('gasto', (c) => ({
  screen: { flex: 1, backgroundColor: c.bg, paddingHorizontal: 16 },
  grab: { width: 38, height: 5, borderRadius: 3, backgroundColor: c.text3, opacity: 0.5, alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 40, marginTop: 6 },
  cancel: { fontFamily: font.regular, fontSize: 16, color: c.green },
  title: { fontFamily: font.semibold, fontSize: 16, color: c.text },
  previewWrap: { alignItems: 'center', marginTop: 12, minHeight: 32, justifyContent: 'center' },
  preview: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 15 },
  previewTxt: { fontFamily: font.regular, fontSize: 13.5 },
  previewHint: { fontFamily: font.regular, fontSize: 13.5, color: c.text3 },
  cats: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8, marginTop: 22 },
  cat: { width: '32.4%', height: 66, borderRadius: 16, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center', gap: 5, borderWidth: 2, borderColor: 'transparent' },
  catOn: { borderColor: c.ink },
  catTxt: { fontFamily: font.medium, fontSize: 13, color: c.text2 },
  catTxtOn: { fontFamily: font.semibold, color: c.text },
}));
