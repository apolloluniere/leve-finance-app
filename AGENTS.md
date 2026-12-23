# Guia do projeto Leve (para IAs e pessoas que vão editar o código)

App de finanças minimalista: mostra quanto a pessoa pode gastar por dia sem apertar as contas.
React Native + Expo 58, expo-router, TypeScript strict. Dados só no celular (AsyncStorage). Textos em português.

## Mapa
- `src/core/calc.ts`: TODO cálculo de dinheiro (sem React). Tipos `Data`, `Income`, `Bill`, `Expense`; `summarize()` gera o resumo da tela inicial.
- `tests/calc.test.ts`: testes do cálculo (`npm test`). Toda regra nova de dinheiro ganha um teste.
- `src/store/data.tsx`: guarda os dados e expõe as ações (`useData()`). Salva em `leve:data:v1`.
- `src/theme.tsx`: cores claro/escuro, fonte Inter por peso (`font.semibold`...), `themed()` para estilos.
- `src/ui/kit.tsx`: peças reaproveitadas (Tap, Card, AmountPad, Segmented, ícones e nomes).
- `src/app/`: telas. `onboarding` (3 perguntas), `(tabs)/index` (Início), `(tabs)/contas`, `gasto`, `entrada` (entrada de dinheiro / corrigir saldo), `conta` (nova/editar/pagar conta de valor variável), `ajustes`.

## Regras do cálculo (já decididas com o Apollo)
- 5 formas de receber: mensal, 2x por mês, semanal, diária, variável.
- "Por dia" = (saldo − contas até a véspera do próximo pagamento) ÷ dias até lá. Calculado com o saldo do começo do dia (não muda a cada gasto).
- Diária: "separe hoje" = maior (contas acumuladas − saldo) ÷ dias até cada vencimento. Diária/variável olham 30 dias.
- 3 níveis: ok; passou do limite do dia (laranja, mostra o novo valor de amanhã); dinheiro livre negativo (vermelho, número negativo, contas em risco e quanto falta). Honesto e calmo, sem bronca.
- Contas que venceram antes de começar a usar o app não contam como atrasadas.
- Saldo = saldo informado + entradas − gastos − contas pagas, só o que veio DEPOIS do momento informado (`startAt`).

## Regras de código
- Cores sempre do tema; fonte sempre por `font.*` (no Android o peso precisa de arquivo próprio).
- Botões com `Tap` (encolhe e vibra). Valores com `AmountPad` + `AmountDisplay`.
- Dinheiro sempre por `cents()` / `brl()`.
- Antes de entregar: `npx tsc --noEmit`, `npm test`, `npx expo export --platform android --output-dir /tmp/x`.
- Mudou pacote nativo ou `app.json`? Precisa de APK novo e de subir `version`.
