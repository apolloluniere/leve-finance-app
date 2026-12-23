import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addDays, addMonths, brl, dateInMonth, isPaid, monthOf, monthsBetween, parcelsFrom, type BillIcon } from '../core/calc';
import { useData } from '../store/data';
import { font, themed, tints, useTheme } from '../theme';
import { AmountDisplay, AmountPad, BILL_ICONS, billIcon, digitsOf, PrimaryButton, Tap } from '../ui/kit';

/** Adivinha o ícone pelo nome que a pessoa digita. */
function guessIcon(name: string): BillIcon | null {
  const n = name.toLowerCase();
  if (/alug|condom|casa|financ/.test(n)) return 'home';
  if (/luz|energia|eletric/.test(n)) return 'flash';
  if (/[áa]gua|saneam/.test(n)) return 'water';
  if (/internet|wi-?fi|net\b|fibra/.test(n)) return 'wifi';
  if (/cart[ãa]o|fatura|cr[ée]dito/.test(n)) return 'card';
  if (/celular|telefone|plano|chip/.test(n)) return 'phone';
  if (/carro|moto|combust|gasolina|ipva|seguro/.test(n)) return 'car';
  if (/escola|faculdade|curso|mensalidade/.test(n)) return 'school';
  if (/sa[úu]de|plano de sa|farm[áa]cia|rem[ée]dio/.test(n)) return 'health';
  return null;
}

/** Cadastrar ou editar uma conta. Com ?pay=AAAA-MM: "Quanto você pagou?" (contas de valor que varia). */
export default function Conta() {
  const insets = useSafeAreaInsets();
  const { id, pay } = useLocalSearchParams<{ id?: string; pay?: string }>();
  const { data, today, saveBill, removeBill, payBill } = useData();
  const { c, scheme } = useTheme();
  const s = useStyles();
  const editing = data?.bills.find((b) => b.id === id);

  const [name, setName] = useState(editing?.name ?? '');
  const [digits, setDigits] = useState(digitsOf(editing?.amount ?? 0));
  const [day, setDay] = useState(editing?.day ?? Math.min(28, Number(today.slice(8, 10))));
  const [icon, setIcon] = useState<BillIcon>(editing?.icon ?? 'other');
  const [iconTouched, setIconTouched] = useState(!!editing);
  const [repeat, setRepeat] = useState(editing?.repeat ?? true);
  const [variable, setVariable] = useState(editing?.variable ?? false);
  // Parcelado: total e quantas faltam (contando a próxima)
  const [parcelOn, setParcelOn] = useState(!!editing?.parcels);
  const [total, setTotal] = useState(editing?.parcels?.total ?? 10);
  const [remaining, setRemaining] = useState(() => {
    if (!editing?.parcels) return 10;
    const paidNow = !!data && isPaid(data, editing.id, monthOf(today));
    const next = !paidNow && dateInMonth(monthOf(today), editing.day) >= today ? monthOf(today) : addMonths(monthOf(today), 1);
    return Math.min(editing.parcels.total, Math.max(1, editing.parcels.total - monthsBetween(editing.parcels.first, next)));
  });
  const value = Number(digits || '0') / 100;

  // "Já paguei a deste mês": a conta deste mês já saiu do bolso antes de cadastrar
  const thisMonth = monthOf(today);
  const thisDate = dateInMonth(thisMonth, day);
  const alreadyPaid = !!editing && !!data && isPaid(data, editing.id, thisMonth);
  const canPrepay = !alreadyPaid && !!data && thisDate >= data.startDate && (repeat || !editing?.month || editing.month === thisMonth);
  const [paidTouched, setPaidTouched] = useState(false);
  const [paidNowState, setPaidNow] = useState(false);
  // sem mexer: se o dia deste mês já passou, provavelmente já pagou
  const paidNow = paidTouched ? paidNowState : !editing && thisDate < today;

  // ---------- "Quanto você pagou?"
  if (pay && editing) {
    return (
      <View style={[s.screen, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16, paddingHorizontal: 16 }]}>
        <View style={s.grab} />
        <Header title={editing.name} />
        <Text style={s.help}>Quanto você pagou este mês? O Leve usa esse valor como estimativa para o próximo.</Text>
        <View style={{ marginTop: 22 }}>
          <AmountDisplay digits={digits} />
        </View>
        <View style={{ flex: 1 }} />
        <AmountPad digits={digits} onChange={setDigits} />
        <PrimaryButton
          label="Marcar como paga"
          disabled={value <= 0}
          style={{ marginTop: 12 }}
          onPress={() => {
            payBill(editing, pay, value);
            saveBill({ ...editing, amount: value });
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            router.back();
          }}
        />
      </View>
    );
  }

  // ---------- cadastrar / editar
  const save = () => {
    const nowDay = Number(today.slice(8, 10));
    // Conta de uma vez só: este mês se ainda não venceu, senão o mês que vem
    const month = day >= nowDay ? monthOf(today) : monthOf(addDays(`${monthOf(today)}-28`, 7));
    saveBill({
      id: editing?.id,
      name: name.trim(),
      amount: value,
      day,
      icon,
      repeat,
      month: repeat ? undefined : (editing?.month ?? month),
      variable,
      parcels: repeat && parcelOn ? parcelsFrom(total, Math.min(remaining, total), day, today, (canPrepay && paidNow) || alreadyPaid) : undefined,
    }, { paidMonth: canPrepay && paidNow ? thisMonth : undefined });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    router.back();
  };

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, paddingHorizontal: 16 }} keyboardShouldPersistTaps="handled">
        <View style={s.grab} />
        <Header title={editing ? 'Editar conta' : 'Nova conta'} />

        <View style={s.preview}>
          <View style={[s.bigIcon, { backgroundColor: tints[scheme][icon][0] }]}>
            <Ionicons name={billIcon(icon)} size={30} color={tints[scheme][icon][1]} />
          </View>
          <TextInput
            value={name}
            onChangeText={(t) => {
              setName(t);
              if (!iconTouched) setIcon(guessIcon(t) ?? 'other');
            }}
            placeholder="Nome da conta"
            placeholderTextColor={c.text3}
            style={s.nameInput}
            maxLength={40}
            autoFocus={!editing}
            selectionColor={c.green}
            accessibilityLabel="Nome da conta"
          />
        </View>

        <View style={s.icons}>
          {BILL_ICONS.map((b) => {
            const on = b.key === icon;
            return (
              <Pressable
                key={b.key}
                onPress={() => {
                  setIcon(b.key);
                  setIconTouched(true);
                }}
                style={[s.iconBtn, on && { backgroundColor: tints[scheme][b.key][0], borderColor: tints[scheme][b.key][1] }]}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={b.label}
              >
                <Ionicons name={b.icon} size={20} color={on ? tints[scheme][b.key][1] : c.text2} />
              </Pressable>
            );
          })}
        </View>

        <View style={s.group}>
          <View style={s.amountBox}>
            <Text style={s.label}>{variable ? 'Valor estimado' : 'Valor'}</Text>
            <AmountDisplay digits={digits} />
          </View>
          <View style={s.sep} />
          <View style={s.row}>
            <Text style={s.rowTxt}>Vence todo dia</Text>
            <View style={s.stepper}>
              <Pressable onPress={() => setDay((d) => (d > 1 ? d - 1 : 31))} style={s.stepBtn} hitSlop={6} accessibilityLabel="Dia anterior">
                <Ionicons name="remove" size={18} color={c.text} />
              </Pressable>
              <Text style={s.stepVal}>{day}</Text>
              <Pressable onPress={() => setDay((d) => (d < 31 ? d + 1 : 1))} style={s.stepBtn} hitSlop={6} accessibilityLabel="Próximo dia">
                <Ionicons name="add" size={18} color={c.text} />
              </Pressable>
            </View>
          </View>
          <View style={s.sep} />
          <View style={s.row}>
            <Text style={s.rowTxt}>Repete todo mês</Text>
            <Switch value={repeat} onValueChange={setRepeat} trackColor={{ true: c.greenBar, false: c.fill }} thumbColor="#FFFFFF" />
          </View>
          {canPrepay && (
            <>
              <View style={s.sep} />
              <View style={s.row}>
                <View style={{ flex: 1 }}>
                  <Text style={s.rowTxt}>Já paguei a deste mês</Text>
                  <Text style={s.rowSub}>Marca como paga sem tirar do saldo de novo.</Text>
                </View>
                <Switch
                  value={paidNow}
                  onValueChange={(v) => {
                    setPaidTouched(true);
                    setPaidNow(v);
                  }}
                  trackColor={{ true: c.greenBar, false: c.fill }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </>
          )}
          {repeat && (
            <>
              <View style={s.sep} />
              <View style={s.row}>
                <View style={{ flex: 1 }}>
                  <Text style={s.rowTxt}>Parcelado</Text>
                  <Text style={s.rowSub}>Carnê, empréstimo, compra parcelada...</Text>
                </View>
                <Switch value={parcelOn} onValueChange={setParcelOn} trackColor={{ true: c.greenBar, false: c.fill }} thumbColor="#FFFFFF" />
              </View>
              {parcelOn && (
                <>
                  <View style={s.sep} />
                  <View style={s.row}>
                    <Text style={s.rowTxt}>Total de parcelas</Text>
                    <View style={s.stepper}>
                      <Pressable onPress={() => setTotal((t) => Math.max(2, t - 1))} style={s.stepBtn} hitSlop={6} accessibilityLabel="Menos parcelas">
                        <Ionicons name="remove" size={18} color={c.text} />
                      </Pressable>
                      <Text style={s.stepVal}>{total}</Text>
                      <Pressable
                        onPress={() => setTotal((t) => Math.min(120, t + 1))}
                        style={s.stepBtn}
                        hitSlop={6}
                        accessibilityLabel="Mais parcelas"
                      >
                        <Ionicons name="add" size={18} color={c.text} />
                      </Pressable>
                    </View>
                  </View>
                  <View style={s.sep} />
                  <View style={s.row}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.rowTxt}>Faltam pagar</Text>
                      <Text style={s.rowSub}>{canPrepay && paidNow ? 'Sem contar a deste mês' : alreadyPaid ? 'Depois da deste mês' : 'Contando a próxima'}</Text>
                    </View>
                    <View style={s.stepper}>
                      <Pressable onPress={() => setRemaining((r) => Math.max(1, Math.min(r, total) - 1))} style={s.stepBtn} hitSlop={6} accessibilityLabel="Faltam menos">
                        <Ionicons name="remove" size={18} color={c.text} />
                      </Pressable>
                      <Text style={s.stepVal}>{Math.min(remaining, total)}</Text>
                      <Pressable onPress={() => setRemaining((r) => Math.min(total, r + 1))} style={s.stepBtn} hitSlop={6} accessibilityLabel="Faltam mais">
                        <Ionicons name="add" size={18} color={c.text} />
                      </Pressable>
                    </View>
                  </View>
                  {value > 0 && (
                    <Text style={s.parcelNote}>
                      Ainda vai pagar {brl(value * Math.min(remaining, total))} em {Math.min(remaining, total)} {Math.min(remaining, total) === 1 ? 'parcela' : 'parcelas'}.
                    </Text>
                  )}
                </>
              )}
            </>
          )}
          <View style={s.sep} />
          <View style={s.row}>
            <View style={{ flex: 1 }}>
              <Text style={s.rowTxt}>Valor muda todo mês</Text>
              <Text style={s.rowSub}>Cartão, luz... Ao pagar, você digita o valor certo.</Text>
            </View>
            <Switch value={variable} onValueChange={setVariable} trackColor={{ true: c.greenBar, false: c.fill }} thumbColor="#FFFFFF" />
          </View>
        </View>

        <View style={{ marginTop: 14 }}>
          <AmountPad digits={digits} onChange={setDigits} />
        </View>

        <PrimaryButton label={editing ? 'Salvar' : 'Adicionar conta'} onPress={save} disabled={!name.trim() || value <= 0} style={{ marginTop: 14 }} />

        {editing && (
          <Tap
            onPress={() =>
              Alert.alert('Apagar esta conta?', `${editing.name} (${brl(editing.amount)}) sai da lista e do histórico de pagamentos.`, [
                { text: 'Cancelar', style: 'cancel' },
                {
                  text: 'Apagar',
                  style: 'destructive',
                  onPress: () => {
                    removeBill(editing.id);
                    router.back();
                  },
                },
              ])
            }
            style={s.delete}
          >
            <Text style={s.deleteTxt}>Apagar conta</Text>
          </Tap>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Header({ title }: { title: string }) {
  const s = useStyles();
  return (
    <View style={s.top}>
      <Pressable onPress={() => router.back()} hitSlop={10} style={{ width: 84 }}>
        <Text style={s.cancel}>Cancelar</Text>
      </Pressable>
      <Text style={s.title} numberOfLines={1}>
        {title}
      </Text>
      <View style={{ width: 84 }} />
    </View>
  );
}

const useStyles = themed('conta', (c) => ({
  screen: { flex: 1, backgroundColor: c.bg },
  grab: { width: 38, height: 5, borderRadius: 3, backgroundColor: c.text3, opacity: 0.5, alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 40, marginTop: 6 },
  cancel: { fontFamily: font.regular, fontSize: 16, color: c.green },
  title: { flex: 1, textAlign: 'center', fontFamily: font.semibold, fontSize: 16, color: c.text },
  help: { fontFamily: font.regular, fontSize: 14.5, lineHeight: 20, color: c.text2, textAlign: 'center', marginTop: 14, paddingHorizontal: 12 },
  preview: { alignItems: 'center', marginTop: 16, gap: 12 },
  bigIcon: { width: 64, height: 64, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  nameInput: { alignSelf: 'stretch', textAlign: 'center', fontFamily: font.semibold, fontSize: 22, color: c.text, paddingVertical: 6 },
  icons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 8 },
  iconBtn: { width: 44, height: 44, borderRadius: 12, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  group: { backgroundColor: c.card, borderRadius: 18, marginTop: 16, overflow: 'hidden' },
  amountBox: { paddingVertical: 14, alignItems: 'center' },
  label: { fontFamily: font.medium, fontSize: 13, color: c.text2, marginBottom: 2 },
  sep: { height: 1, backgroundColor: c.line, marginLeft: 16 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, minHeight: 54, gap: 12, paddingVertical: 8 },
  rowTxt: { fontFamily: font.medium, fontSize: 16, color: c.text },
  rowSub: { fontFamily: font.regular, fontSize: 12.5, color: c.text2, marginTop: 2 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' },
  stepVal: { fontFamily: font.semibold, fontSize: 17, color: c.text, minWidth: 28, textAlign: 'center', fontVariant: ['tabular-nums'] },
  parcelNote: { fontFamily: font.regular, fontSize: 13, color: c.text2, paddingHorizontal: 16, paddingBottom: 12 },
  delete: { alignSelf: 'center', marginTop: 18, paddingHorizontal: 16, paddingVertical: 10 },
  deleteTxt: { fontFamily: font.semibold, fontSize: 15.5, color: c.red },
}));
