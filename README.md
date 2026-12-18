# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Casa & Jarvis

Aba **Casa** (e botão da casa no topo) com luzes e portão pela Tuya, câmeras, clima, Valentim, Ajustes da casa e o chat do Jarvis. O **modo Jarvis** é uma tela fixa sem menu e sem acesso ao resto do Nós; só sai com o código.

Para ativar:

1. No Supabase, rode `schema_casa.sql` (cria `pet_meals` e `house_settings`).
2. Na Vercel, em Environment Variables: `TUYA_CLIENT_ID`, `TUYA_SECRET`, `TUYA_ENDPOINT` (ex.: `https://openapi.tuyaus.com`), `TUYA_UID`, `ANTHROPIC_KEY`. Opcionais: `ANTHROPIC_MODEL`, `GATE_ID`, `GATE_CODE`, `GATE_VALUE`, `GATE_STATUS_CODE`, `GATE_STATUS_OPEN_VALUE`, `ALLOWED_COUPLE_ID`. Nunca coloque essas chaves no código nem no chat.
3. No projeto da Tuya, ative o serviço **IoT Video Live Stream** para as câmeras.
4. No app, abra Casa > Ajustes da casa e crie o código de segurança.

O Jarvis nunca abre o portão: a abertura exige o código e é checada no servidor.

## Painel admin

Endereço: `/admin` (ex.: nos-app-delta.vercel.app/admin). Para um endereço separado, adicione na Vercel o domínio `admin.seudominio.com.br` ao mesmo projeto: o app abre direto no painel quando o endereço começa com `admin.`.

1. Rode `schema_admin.sql` no Supabase (depois do `schema_casa.sql`).
2. Na Vercel, crie `ADMIN_EMAILS` com o seu e-mail de login (vários separados por vírgula). Sem isso ninguém é admin.
3. Entre no Nós e abra `/admin`. Lá você vê o estado da instalação, escolhe o portão entre os dispositivos da Tuya e confere códigos e câmeras.

As chaves (Tuya, Claude) continuam só na Vercel; o painel mostra se estão configuradas, nunca os valores.
