<div align="center">

<img src="assets/icon.png" width="96" alt="Ícone do Leve" />

# Leve

**Dinheiro sem peso na cabeça.**
Um app de finanças minimalista que responde uma pergunta só: *quanto eu posso gastar hoje?*

</div>

## Como funciona

1. Você conta **como recebe** (mensal, duas vezes por mês, semanal, todo dia ou sem dia certo), **quanto** e **quanto tem agora**.
2. Cadastra as **contas fixas** (aluguel, luz, internet, cartão...).
3. O Leve separa o dinheiro das contas e mostra, todo dia: **"Você pode gastar R$ 49 por dia"**.

Quem recebe todo dia vê **"Separe R$ 26 hoje para as contas"**.

## Honesto, sem bronca

- Passou do limite do dia? O app mostra quanto passou e recalcula o valor de amanhã.
- O dinheiro livre acabou? O número fica **vermelho e negativo**.
- Não dá para pagar todas as contas? Ele mostra **quanto falta** e **quais contas estão em risco**.
- No começo do mês: um **resumo** com o total gasto, o maior gasto e os dias no vermelho.

## Privacidade

Tudo fica **só no seu celular**. Sem cadastro, sem anúncios, sem enviar dados.

## Para quem programa

React Native + Expo (expo-router), em TypeScript. As contas de dinheiro ficam em `src/core/calc.ts`, separadas das telas, com testes em `tests/`.

```bash
npm install
npx expo start        # abre no celular pelo Expo Go
npm test              # roda os testes do cálculo
npx tsc --noEmit      # confere se o código não tem erros
```

Feito por **Apollo Luniere** · Manaus (AM)
