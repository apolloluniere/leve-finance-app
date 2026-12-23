import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { brl, payAmount } from '../core/calc';
import { useData } from '../store/data';
import { font, themed } from '../theme';
import { AmountDisplay, AmountPad, digitsOf, PrimaryButton } from '../ui/kit';

/**
 * Três usos na mesma tela:
 * - dinheiro que entrou (diária, variável ou extra);
 * - salário previsto que caiu com outro valor (?payday=AAAA-MM-DD);
 * - corrigir o saldo: "agora eu tenho X" (?mode=balance).
 */
export default function Entrada() {
  const insets = useSafeAreaInsets();
  const { payday, mode } = useLocalSearchParams<{ payday?: string; mode?: string }>();
  const { data, summary, addIncome, setBalance } = useData();
  const s = useStyles();
  const isBalance = mode === 'balance';
  const [digits, setDigits] = useState(() => (payday && data ? digitsOf(payAmount(data.income, payday)) : isBalance && summary ? digitsOf(Math.max(0, summary.balance)) : ''));

  const value = Number(digits || '0') / 100;
  const title = isBalance ? 'Corrigir saldo' : payday ? 'Quanto caiu?' : 'Entrou dinheiro';
  const help = isBalance
    ? `Quanto você tem agora, somando conta e carteira? O Leve calcula hoje ${brl(summary?.balance ?? 0)}.`
    : payday
      ? 'Digite o valor que realmente caiu.'
      : 'Venda, diária, Pix recebido, extra... Tudo que entrar soma no seu saldo.';

  const save = () => {
    if (isBalance) setBalance(value);
    else addIncome(value, payday || undefined);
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
        <Text style={s.title}>{title}</Text>
        <View style={{ width: 84 }} />
      </View>
      <Text style={s.help}>{help}</Text>
      <View style={{ marginTop: 22 }}>
        <AmountDisplay digits={digits} />
      </View>
      <View style={{ flex: 1 }} />
      <AmountPad digits={digits} onChange={setDigits} />
      <PrimaryButton label={isBalance ? 'Salvar saldo' : 'Adicionar'} onPress={save} disabled={!isBalance && value <= 0} style={{ marginTop: 12 }} />
    </View>
  );
}

const useStyles = themed('entrada', (c) => ({
  screen: { flex: 1, backgroundColor: c.bg, paddingHorizontal: 16 },
  grab: { width: 38, height: 5, borderRadius: 3, backgroundColor: c.text3, opacity: 0.5, alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 40, marginTop: 6 },
  cancel: { fontFamily: font.regular, fontSize: 16, color: c.green },
  title: { fontFamily: font.semibold, fontSize: 16, color: c.text },
  help: { fontFamily: font.regular, fontSize: 14.5, lineHeight: 20, color: c.text2, textAlign: 'center', marginTop: 14, paddingHorizontal: 12 },
}));
