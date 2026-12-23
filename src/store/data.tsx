import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import {
  cents,
  paydaysBetween,
  summarize,
  toKey,
  type Bill,
  type Category,
  type Data,
  type Income,
  type Summary,
} from '../core/calc';

const KEY = 'leve:data:v1';

/** Id curto e único para gastos, contas e entradas. */
const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

type Ctx = {
  /** false enquanto lê os dados salvos no celular. */
  ready: boolean;
  /** null = primeira vez (ainda não configurou). */
  data: Data | null;
  today: string;
  summary: Summary | null;
  setup: (income: Income, balanceNow: number) => void;
  setIncome: (income: Income) => void;
  /** Corrige o saldo: "agora eu tenho X". */
  setBalance: (value: number) => void;
  addExpense: (amount: number, cat: Category, note?: string) => void;
  removeExpense: (id: string) => void;
  addIncome: (amount: number, payday?: string) => void;
  removeIncome: (id: string) => void;
  /** Pagamento previsto: "não caiu" (não soma nada, só para de perguntar). */
  skipPayday: (payday: string) => void;
  /** `paidMonth`: a conta daquele mês já estava paga antes (marca como paga sem mexer no saldo). */
  saveBill: (bill: Omit<Bill, 'id'> & { id?: string }, opts?: { paidMonth?: string }) => void;
  removeBill: (id: string) => void;
  payBill: (bill: Bill, month: string, amount: number) => void;
  unpayBill: (billId: string, month: string) => void;
  reset: () => void;
};

const DataContext = createContext<Ctx | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data | null>(null);
  const [ready, setReady] = useState(false);
  const [today, setToday] = useState(() => toKey(new Date()));

  // Lê o que está salvo no celular
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) setData(JSON.parse(raw) as Data);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  // Virou o dia com o app aberto ou voltou para o app: atualiza "hoje"
  useEffect(() => {
    const tick = () => setToday(toKey(new Date()));
    const sub = AppState.addEventListener('change', (s) => s === 'active' && tick());
    const timer = setInterval(tick, 60_000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);

  // Toda mudança é salva no celular
  const save = useRef<ReturnType<typeof setTimeout> | null>(null);
  const update = useCallback((fn: (d: Data) => Data) => {
    setData((prev) => {
      if (!prev) return prev;
      const next = fn(prev);
      if (save.current) clearTimeout(save.current);
      save.current = setTimeout(() => AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {}), 150);
      return next;
    });
  }, []);

  const summary = useMemo(() => (data ? summarize(data, today) : null), [data, today]);

  // Guarda os dias em que o dinheiro livre ficou negativo (para o resumo do mês)
  useEffect(() => {
    if (summary?.level === 'negative' && data && !data.negDays.includes(today)) {
      update((d) => ({ ...d, negDays: [...d.negDays, today].slice(-400) }));
    }
  }, [summary?.level, today, data, update]);

  const value = useMemo<Ctx>(
    () => ({
      ready,
      data,
      today,
      summary,
      setup: (income, balanceNow) => {
        const d: Data = {
          income,
          startBalance: cents(balanceNow),
          startAt: Date.now(),
          startDate: today,
          bills: [],
          payments: [],
          expenses: [],
          incomes: [],
          handledPaydays: [],
          negDays: [],
        };
        setData(d);
        AsyncStorage.setItem(KEY, JSON.stringify(d)).catch(() => {});
      },
      // Mudou a forma de receber: os pagamentos que já passaram não perguntam "caiu?" de novo
      setIncome: (income) =>
        update((d) => ({ ...d, income, handledPaydays: [...new Set([...d.handledPaydays, ...paydaysBetween(income, d.startDate, today)])] })),
      setBalance: (value) => update((d) => ({ ...d, startBalance: cents(value), startAt: Date.now() })),
      addExpense: (amount, cat, note) =>
        update((d) => ({ ...d, expenses: [...d.expenses, { id: uid(), amount: cents(amount), cat, note, date: today, at: Date.now() }] })),
      removeExpense: (id) => update((d) => ({ ...d, expenses: d.expenses.filter((e) => e.id !== id) })),
      addIncome: (amount, payday) =>
        update((d) => ({
          ...d,
          incomes: [...d.incomes, { id: uid(), amount: cents(amount), date: today, at: Date.now(), payday }],
          handledPaydays: payday ? [...d.handledPaydays, payday] : d.handledPaydays,
        })),
      removeIncome: (id) => update((d) => ({ ...d, incomes: d.incomes.filter((i) => i.id !== id) })),
      skipPayday: (payday) => update((d) => ({ ...d, handledPaydays: [...d.handledPaydays, payday] })),
      saveBill: (bill, opts) =>
        update((d) => {
          const id = bill.id ?? uid();
          const full = { ...bill, id, amount: cents(bill.amount) } as Bill;
          const exists = d.bills.some((b) => b.id === id);
          const pm = opts?.paidMonth;
          const payments =
            pm && !d.payments.some((p) => p.billId === id && p.month === pm)
              ? [...d.payments, { billId: id, month: pm, amount: full.amount, date: today, at: 0, prepaid: true }]
              : d.payments;
          return { ...d, payments, bills: exists ? d.bills.map((b) => (b.id === id ? full : b)) : [...d.bills, full] };
        }),
      removeBill: (id) => update((d) => ({ ...d, bills: d.bills.filter((b) => b.id !== id), payments: d.payments.filter((p) => p.billId !== id) })),
      payBill: (bill, month, amount) =>
        update((d) =>
          d.payments.some((p) => p.billId === bill.id && p.month === month)
            ? d
            : { ...d, payments: [...d.payments, { billId: bill.id, month, amount: cents(amount), date: today, at: Date.now() }] },
        ),
      unpayBill: (billId, month) => update((d) => ({ ...d, payments: d.payments.filter((p) => !(p.billId === billId && p.month === month)) })),
      reset: () => {
        setData(null);
        AsyncStorage.removeItem(KEY).catch(() => {});
      },
    }),
    [ready, data, today, summary, update],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const v = useContext(DataContext);
  if (!v) throw new Error('useData precisa estar dentro de <DataProvider>');
  return v;
}

