import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { brl, type Income, type IncomeKind } from '../core/calc';
import { useData } from '../store/data';
import { font, themed, useTheme, type Mode } from '../theme';
import { AmountDisplay, AmountPad, digitsOf, PrimaryButton, Segmented, SectionLabel, weekdayName } from '../ui/kit';

const KIND_LABEL: Record<IncomeKind, string> = {
  monthly: 'Uma vez por mês',
  twice: 'Duas vezes por mês',
  weekly: 'Toda semana',
  daily: 'Todo dia',
  variable: 'Varia, sem dia certo',
};

function incomeText(i: Income) {
  const v = i.amount > 0 ? brl(i.amount) : 'Valor varia';
  if (i.kind === 'monthly') return `${v} · todo dia ${i.days[0]}`;
  if (i.kind === 'twice') {
    const [a, b] = i.amounts && i.amounts.length === 2 ? i.amounts : [i.amount, i.amount];
    if (a === b) return `${v} · dias ${i.days[0]} e ${i.days[1]}`;
    const f = (x: number) => (x > 0 ? brl(x) : 'varia');
    return `${f(a)} dia ${i.days[0]} · ${f(b)} dia ${i.days[1]}`;
  }
  if (i.kind === 'weekly') return `${v} · toda ${weekdayName(i.weekday)}`;
  return KIND_LABEL[i.kind];
}

export default function Ajustes() {
  const insets = useSafeAreaInsets();
  const { data, summary, setIncome, reset } = useData();
  const { c, mode, setMode } = useTheme();
  const s = useStyles();
  const [editing, setEditing] = useState(false);
  const [kind, setKind] = useState<IncomeKind>(data?.income.kind ?? 'monthly');
  const [digits, setDigits] = useState(digitsOf(data?.income.amounts?.[0] ?? data?.income.amount ?? 0));
  const [digits2, setDigits2] = useState(digitsOf(data?.income.amounts?.[1] ?? data?.income.amount ?? 0));
  const [which, setWhich] = useState<0 | 1>(0);
  const [d1, setD1] = useState(data?.income.days[0] ?? 5);
  const [d2, setD2] = useState(data?.income.days[1] ?? 20);
  const [wd, setWd] = useState(data?.income.weekday ?? 5);

  if (!data) return null;
  const fixed = kind === 'monthly' || kind === 'twice' || kind === 'weekly';

  const row = (icon: keyof typeof Ionicons.glyphMap, label: string, value: string, onPress: () => void, last = false) => (
    <Pressable onPress={onPress} style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]}>
      <Ionicons name={icon} size={20} color={c.text2} style={{ width: 26 }} />
      <View style={{ flex: 1 }}>
        <Text style={s.rowTxt}>{label}</Text>
        <Text style={s.rowSub} numberOfLines={1}>
          {value}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.text3} />
      {!last && <View style={s.sep} />}
    </Pressable>
  );

  return (
    <ScrollView style={s.screen} contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 32 }}>
      <View style={s.top}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={s.back} accessibilityRole="button" accessibilityLabel="Voltar">
          <Ionicons name="chevron-back" size={26} color={c.green} />
          <Text style={s.backTxt}>Início</Text>
        </Pressable>
      </View>
      <Text style={s.h1}>Ajustes</Text>

      <SectionLabel>Dinheiro</SectionLabel>
      <View style={s.card}>
        {row('wallet-outline', 'Saldo agora', `${brl(summary?.balance ?? 0)} · toque para corrigir`, () => router.push({ pathname: '/entrada', params: { mode: 'balance' } }))}
        {row('cash-outline', 'Como você recebe', incomeText(data.income), () => setEditing((x) => !x))}
        {row('add-circle-outline', 'Entrou dinheiro extra', 'Bico, presente, venda...', () => router.push('/entrada'), true)}
      </View>

      {editing && (
        <View style={[s.card, { marginTop: 12, padding: 16 }]}>
          <Text style={s.editTitle}>Como você recebe?</Text>
          <View style={{ gap: 6, marginTop: 10 }}>
            {(Object.keys(KIND_LABEL) as IncomeKind[]).map((k) => (
              <Pressable key={k} onPress={() => setKind(k)} style={s.radio} accessibilityRole="radio" accessibilityState={{ checked: k === kind }}>
                <Ionicons name={k === kind ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={k === kind ? c.green : c.text3} />
                <Text style={s.radioTxt}>{KIND_LABEL[k]}</Text>
              </Pressable>
            ))}
          </View>
          {fixed && (
            <>
              <Text style={[s.editTitle, { marginTop: 16 }]}>{kind === 'weekly' ? 'Quanto cai por semana' : kind === 'twice' ? 'Quanto cai em cada pagamento' : 'Quanto cai por mês'}</Text>
              <AmountDisplay digits={kind === 'twice' && which === 1 ? digits2 : digits} />
              {kind === 'weekly' ? (
                <Step label="Dia da semana" value={weekdayName(wd)} minus={() => setWd((w) => (w + 6) % 7)} plus={() => setWd((w) => (w + 1) % 7)} />
              ) : kind === 'twice' ? (
                ([0, 1] as const).map((i) => (
                  <Pressable key={i} onPress={() => setWhich(i)} style={[s.payRow, which === i && s.payRowOn]} accessibilityRole="radio" accessibilityState={{ checked: which === i }}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.rowTxt}>{i === 0 ? '1º pagamento' : '2º pagamento'}</Text>
                      <Text style={s.rowSub}>{(i === 0 ? digits : digits2) ? brl(Number(i === 0 ? digits : digits2) / 100) : 'Valor varia'}</Text>
                    </View>
                    <Step
                      label=""
                      value={`dia ${i === 0 ? d1 : d2}`}
                      minus={() => (i === 0 ? setD1 : setD2)((d) => (d > 1 ? d - 1 : 31))}
                      plus={() => (i === 0 ? setD1 : setD2)((d) => (d < 31 ? d + 1 : 1))}
                    />
                  </Pressable>
                ))
              ) : (
                <Step label="Dia do pagamento" value={`dia ${d1}`} minus={() => setD1((d) => (d > 1 ? d - 1 : 31))} plus={() => setD1((d) => (d < 31 ? d + 1 : 1))} />
              )}
              {kind === 'twice' && (
                <Text style={[s.payHint, !!digits !== !!digits2 && { color: c.orange }]}>
                  {!!digits !== !!digits2
                    ? `O ${digits ? '2º' : '1º'} pagamento está sem valor: no dia, o Leve vai perguntar quanto caiu.`
                    : 'Toque em cada pagamento para mudar o valor dele.'}
                </Text>
              )}
              <View style={{ marginTop: 12 }}>
                <AmountPad digits={kind === 'twice' && which === 1 ? digits2 : digits} onChange={kind === 'twice' && which === 1 ? setDigits2 : setDigits} />
              </View>
            </>
          )}
          <PrimaryButton
            label="Salvar"
            style={{ marginTop: 14 }}
            disabled={kind === 'twice' && d1 === d2}
            onPress={() => {
              const a1 = fixed ? Number(digits || '0') / 100 : 0;
              const a2 = Number(digits2 || '0') / 100;
              setIncome({ kind, amount: a1, amounts: kind === 'twice' ? [a1, a2] : undefined, days: kind === 'twice' ? [d1, d2] : [d1], weekday: wd });
              setEditing(false);
            }}
          />
        </View>
      )}

      <SectionLabel>Aparência</SectionLabel>
      <View style={[s.card, { padding: 12 }]}>
        <Segmented<Mode>
          value={mode}
          onChange={setMode}
          options={[
            { key: 'system', label: 'Automático' },
            { key: 'light', label: 'Claro' },
            { key: 'dark', label: 'Escuro' },
          ]}
        />
      </View>

      <SectionLabel>Seus dados</SectionLabel>
      <View style={s.card}>
        <Pressable
          style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]}
          onPress={() =>
            Alert.alert('Apagar todos os dados?', 'Contas, gastos, entradas e saldo serão apagados deste celular. Não dá para desfazer.', [
              { text: 'Cancelar', style: 'cancel' },
              {
                text: 'Apagar tudo',
                style: 'destructive',
                onPress: () => {
                  reset();
                  router.replace('/onboarding');
                },
              },
            ])
          }
        >
          <Ionicons name="trash-outline" size={20} color={c.red} style={{ width: 26 }} />
          <Text style={[s.rowTxt, { color: c.red }]}>Apagar todos os dados</Text>
        </Pressable>
      </View>
      <Text style={s.note}>Tudo fica guardado só neste celular. O Leve não tem cadastro, não envia seus dados para lugar nenhum e não tem anúncios.</Text>

      <Text style={s.about}>Leve 1.0 · feito por Apollo Luniere</Text>
    </ScrollView>
  );
}

function Step({ label, value, minus, plus }: { label: string; value: string; minus: () => void; plus: () => void }) {
  const s = useStyles();
  const { c } = useTheme();
  return (
    <View style={[s.stepRow, !label && { marginTop: 0 }]}>
      {!!label && <Text style={s.rowTxt}>{label}</Text>}
      <View style={s.stepper}>
        <Pressable onPress={minus} style={s.stepBtn} hitSlop={6} accessibilityLabel="Diminuir">
          <Ionicons name="remove" size={18} color={c.text} />
        </Pressable>
        <Text style={s.stepVal}>{value}</Text>
        <Pressable onPress={plus} style={s.stepBtn} hitSlop={6} accessibilityLabel="Aumentar">
          <Ionicons name="add" size={18} color={c.text} />
        </Pressable>
      </View>
    </View>
  );
}

const useStyles = themed('ajustes', (c) => ({
  screen: { flex: 1, backgroundColor: c.bg },
  top: { height: 40, justifyContent: 'center', paddingHorizontal: 8 },
  back: { flexDirection: 'row', alignItems: 'center' },
  backTxt: { fontFamily: font.regular, fontSize: 16, color: c.green },
  h1: { fontFamily: font.bold, fontSize: 34, letterSpacing: -0.8, color: c.text, paddingHorizontal: 20, marginTop: 4 },
  card: { backgroundColor: c.card, borderRadius: 18, marginHorizontal: 16, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, minHeight: 58, paddingVertical: 10 },
  rowTxt: { fontFamily: font.medium, fontSize: 16, color: c.text },
  rowSub: { fontFamily: font.regular, fontSize: 13, color: c.text2, marginTop: 1 },
  sep: { position: 'absolute', left: 52, right: 0, bottom: 0, height: 1, backgroundColor: c.line },
  editTitle: { fontFamily: font.semibold, fontSize: 15, color: c.text },
  radio: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  radioTxt: { fontFamily: font.regular, fontSize: 15.5, color: c.text },
  stepRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, gap: 8 },
  payRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8, padding: 10, borderRadius: 14, backgroundColor: c.bg, borderWidth: 2, borderColor: 'transparent' },
  payRowOn: { borderColor: c.ink },
  payHint: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: c.text2, marginTop: 8 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' },
  stepVal: { fontFamily: font.semibold, fontSize: 15, color: c.text, minWidth: 70, textAlign: 'center' },
  note: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: c.text2, marginHorizontal: 20, marginTop: 10 },
  about: { fontFamily: font.regular, fontSize: 13, color: c.text3, textAlign: 'center', marginTop: 28 },
}));
