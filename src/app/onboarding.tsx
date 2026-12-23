import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { brl, type IncomeKind } from '../core/calc';
import { useData } from '../store/data';
import { font, themed, useTheme } from '../theme';
import { AmountDisplay, AmountPad, PrimaryButton, Tap, weekdayName, type IconName } from '../ui/kit';

const KINDS: { key: IncomeKind; icon: IconName; title: string; text: string }[] = [
  { key: 'monthly', icon: 'calendar', title: 'Uma vez por mês', text: 'Salário num dia fixo' },
  { key: 'twice', icon: 'calendar-number', title: 'Duas vezes por mês', text: 'Vale e salário, por exemplo' },
  { key: 'weekly', icon: 'repeat', title: 'Toda semana', text: 'Num dia certo da semana' },
  { key: 'daily', icon: 'sunny', title: 'Todo dia', text: 'Diarista, motorista de app, vendas' },
  { key: 'variable', icon: 'shuffle', title: 'Varia, sem dia certo', text: 'Autônomo, freelancer' },
];

/** As 3 perguntas da primeira vez: como recebe, quanto e quando, quanto tem agora. */
export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const { setup } = useData();
  const { c } = useTheme();
  const s = useStyles();
  const [step, setStep] = useState(0);
  const [kind, setKind] = useState<IncomeKind>('monthly');
  const [payDigits, setPayDigits] = useState('');
  const [payDigits2, setPayDigits2] = useState('');
  /** Duas vezes por mês: qual dos dois valores o teclado está editando. */
  const [which, setWhich] = useState<0 | 1>(0);
  const [day1, setDay1] = useState(5);
  const [day2, setDay2] = useState(20);
  const [weekday, setWeekday] = useState(5);
  const [balDigits, setBalDigits] = useState('');

  const fixed = kind === 'monthly' || kind === 'twice' || kind === 'weekly';
  const back = () => {
    if (step === 2 && kind === 'twice' && which === 1) return setWhich(0);
    setStep((x) => (x === 3 && !fixed ? 1 : x - 1));
  };

  const finish = () => {
    setup(
      {
        kind,
        amount: Number(payDigits || '0') / 100,
        amounts: kind === 'twice' ? [Number(payDigits || '0') / 100, Number(payDigits2 || '0') / 100] : undefined,
        days: kind === 'twice' ? [day1, day2] : [day1],
        weekday,
      },
      Number(balDigits || '0') / 100,
    );
    router.replace('/(tabs)');
  };

  return (
    <View style={[s.screen, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }]}>
      {step > 0 && (
        <View style={s.top}>
          <Pressable onPress={back} hitSlop={12} accessibilityRole="button" accessibilityLabel="Voltar">
            <Ionicons name="chevron-back" size={26} color={c.text} />
          </Pressable>
          <View style={s.dots}>
            {[1, 2, 3].map((i) => (
              <View key={i} style={[s.dot, (step >= i || (i === 2 && step === 3)) && s.dotOn]} />
            ))}
          </View>
          <View style={{ width: 26 }} />
        </View>
      )}

      {step === 0 && (
        <View style={s.welcome}>
          <Image source={require('../../assets/icon.png')} style={s.logo} accessibilityIgnoresInvertColors />
          <Text style={s.brand}>Leve</Text>
          <Text style={s.tagline}>Dinheiro sem peso na cabeça.</Text>
          <Text style={s.lead}>Responda 3 perguntas e o Leve calcula, todo dia, quanto você pode gastar sem apertar nenhuma conta.</Text>
          <View style={{ flex: 1 }} />
          <PrimaryButton label="Começar" onPress={() => setStep(1)} style={s.full} />
          <Text style={s.privacy}>Seus dados ficam só no seu celular. Sem cadastro.</Text>
        </View>
      )}

      {step === 1 && (
        <ScrollView contentContainerStyle={s.body}>
          <Text style={s.h1}>Como você recebe?</Text>
          <Text style={s.p}>Assim o Leve sabe até quando o dinheiro precisa durar.</Text>
          <View style={s.list}>
            {KINDS.map((k) => {
              const on = k.key === kind;
              return (
                <Tap key={k.key} haptic onPress={() => setKind(k.key)} style={[s.option, on && s.optionOn]} accessibilityRole="radio" accessibilityState={{ checked: on }}>
                  <View style={[s.optIcon, on && { backgroundColor: c.ink }]}>
                    <Ionicons name={k.icon} size={20} color={on ? c.onInk : c.text} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.optTitle}>{k.title}</Text>
                    <Text style={s.optText}>{k.text}</Text>
                  </View>
                  <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={on ? c.green : c.text3} />
                </Tap>
              );
            })}
          </View>
          <PrimaryButton label="Continuar" onPress={() => setStep(fixed ? 2 : 3)} style={{ marginTop: 20 }} />
        </ScrollView>
      )}

      {step === 2 && (
        <View style={s.body2}>
          <Text style={s.h1}>{kind === 'weekly' ? 'Quanto cai por semana?' : kind === 'twice' ? 'Quanto cai em cada pagamento?' : 'Quanto cai por mês?'}</Text>
          <View style={{ marginTop: 18 }}>
            <AmountDisplay digits={kind === 'twice' && which === 1 ? payDigits2 : payDigits} />
          </View>
          <Text style={s.note}>
            {kind === 'twice'
              ? which === 0
                ? 'Primeiro, o valor do 1º pagamento. Não sabe? Pode deixar zerado.'
                : 'Agora, o valor do 2º pagamento. Não sabe? Pode deixar zerado.'
              : 'Não sabe o valor certo? Pode deixar zerado: a cada pagamento o Leve pergunta quanto caiu.'}
          </Text>

          {kind === 'weekly' ? (
            <View style={s.whenRow}>
              <Text style={s.whenLabel}>Dia da semana</Text>
              <Stepper value={weekdayName(weekday)} onMinus={() => setWeekday((w) => (w + 6) % 7)} onPlus={() => setWeekday((w) => (w + 1) % 7)} />
            </View>
          ) : kind === 'twice' ? (
            <>
              {([0, 1] as const).map((i) => {
                const on = which === i;
                const d = i === 0 ? day1 : day2;
                const setD = i === 0 ? setDay1 : setDay2;
                const dg = i === 0 ? payDigits : payDigits2;
                return (
                  <Pressable key={i} onPress={() => setWhich(i)} style={[s.whenRow, s.payRow, on && s.payRowOn]} accessibilityRole="radio" accessibilityState={{ checked: on }}>
                    <View style={[s.badge, on && s.badgeOn]}>
                      <Text style={[s.badgeTxt, on && s.badgeTxtOn]}>{i + 1}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.whenLabel}>{i === 0 ? '1º pagamento' : '2º pagamento'}</Text>
                      <Text style={s.payVal}>{dg ? brl(Number(dg) / 100) : 'Sem valor ainda'}</Text>
                    </View>
                    <Stepper value={`dia ${d}`} onMinus={() => setD((x) => (x > 1 ? x - 1 : 31))} onPlus={() => setD((x) => (x < 31 ? x + 1 : 1))} />
                  </Pressable>
                );
              })}
            </>
          ) : (
            <View style={s.whenRow}>
              <Text style={s.whenLabel}>Dia do pagamento</Text>
              <Stepper value={`dia ${day1}`} onMinus={() => setDay1((d) => (d > 1 ? d - 1 : 31))} onPlus={() => setDay1((d) => (d < 31 ? d + 1 : 1))} />
            </View>
          )}

          <View style={{ flex: 1 }} />
          <AmountPad digits={kind === 'twice' && which === 1 ? payDigits2 : payDigits} onChange={kind === 'twice' && which === 1 ? setPayDigits2 : setPayDigits} />
          {kind === 'twice' && which === 1 && !payDigits2 && !!payDigits && (
            <Pressable onPress={() => setPayDigits2(payDigits)} style={s.same} accessibilityRole="button">
              <Text style={s.sameTxt}>Usar o mesmo valor do 1º ({brl(Number(payDigits) / 100)})</Text>
            </Pressable>
          )}
          <PrimaryButton
            label={kind === 'twice' && which === 0 ? 'Próximo: 2º pagamento' : 'Continuar'}
            onPress={() => (kind === 'twice' && which === 0 ? setWhich(1) : setStep(3))}
            disabled={kind === 'twice' && day1 === day2}
            style={{ marginTop: 12 }}
          />
        </View>
      )}

      {step === 3 && (
        <View style={s.body2}>
          <Text style={s.h1}>Quanto você tem agora?</Text>
          <Text style={s.p}>Some o que tem na conta e na carteira. Pode ser aproximado: dá para corrigir depois.</Text>
          <View style={{ marginTop: 18 }}>
            <AmountDisplay digits={balDigits} />
          </View>
          <View style={{ flex: 1 }} />
          <AmountPad digits={balDigits} onChange={setBalDigits} />
          <PrimaryButton label="Pronto" onPress={finish} style={{ marginTop: 12 }} />
        </View>
      )}
    </View>
  );
}

function Stepper({ value, onMinus, onPlus }: { value: string; onMinus: () => void; onPlus: () => void }) {
  const s = useStyles();
  const { c } = useTheme();
  return (
    <View style={s.stepper}>
      <Pressable onPress={onMinus} hitSlop={8} style={s.stepBtn} accessibilityRole="button" accessibilityLabel="Diminuir">
        <Ionicons name="remove" size={20} color={c.text} />
      </Pressable>
      <Text style={s.stepVal}>{value}</Text>
      <Pressable onPress={onPlus} hitSlop={8} style={s.stepBtn} accessibilityRole="button" accessibilityLabel="Aumentar">
        <Ionicons name="add" size={20} color={c.text} />
      </Pressable>
    </View>
  );
}

const useStyles = themed('onboarding', (c) => ({
  screen: { flex: 1, backgroundColor: c.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, height: 40 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 22, height: 4, borderRadius: 2, backgroundColor: c.fill },
  dotOn: { backgroundColor: c.ink },
  welcome: { flex: 1, paddingHorizontal: 24, paddingTop: 80, alignItems: 'center' },
  logo: { width: 96, height: 96, borderRadius: 24 },
  brand: { fontFamily: font.bold, fontSize: 40, letterSpacing: -1, color: c.text, marginTop: 22 },
  tagline: { fontFamily: font.medium, fontSize: 18, color: c.green, marginTop: 4 },
  lead: { fontFamily: font.regular, fontSize: 16, lineHeight: 23, color: c.text2, textAlign: 'center', marginTop: 18 },
  full: { alignSelf: 'stretch' },
  privacy: { fontFamily: font.regular, fontSize: 13, color: c.text2, marginTop: 12 },
  body: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24 },
  body2: { flex: 1, paddingHorizontal: 16, paddingTop: 16 },
  h1: { fontFamily: font.bold, fontSize: 30, letterSpacing: -0.7, color: c.text, paddingHorizontal: 4 },
  p: { fontFamily: font.regular, fontSize: 15.5, lineHeight: 22, color: c.text2, marginTop: 6, paddingHorizontal: 4 },
  list: { marginTop: 18, gap: 8 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, backgroundColor: c.card, borderWidth: 2, borderColor: 'transparent' },
  optionOn: { borderColor: c.ink },
  optIcon: { width: 38, height: 38, borderRadius: 11, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' },
  optTitle: { fontFamily: font.semibold, fontSize: 16, color: c.text },
  optText: { fontFamily: font.regular, fontSize: 13.5, color: c.text2, marginTop: 1 },
  whenRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: c.card, borderRadius: 14, paddingLeft: 16, paddingRight: 8, height: 54, marginTop: 10 },
  whenLabel: { fontFamily: font.medium, fontSize: 15.5, color: c.text },
  payRow: { height: 64, borderWidth: 2, borderColor: 'transparent' },
  payRowOn: { borderColor: c.ink },
  payVal: { fontFamily: font.regular, fontSize: 13, color: c.text2, marginTop: 2 },
  badge: { width: 26, height: 26, borderRadius: 13, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  badgeOn: { backgroundColor: c.ink },
  badgeTxt: { fontFamily: font.semibold, fontSize: 13, color: c.text2 },
  badgeTxtOn: { color: c.onInk },
  same: { alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 12, marginBottom: 2 },
  sameTxt: { fontFamily: font.semibold, fontSize: 14.5, color: c.green },
  note: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: c.text2, textAlign: 'center', marginTop: 8, marginBottom: 4, paddingHorizontal: 16 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' },
  stepVal: { fontFamily: font.semibold, fontSize: 15.5, color: c.text, minWidth: 74, textAlign: 'center' },
}));
