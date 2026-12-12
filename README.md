# Trackify

Rastreamento de vendas e anúncios da Meta que roda **na sua própria conta da Cloudflare, no plano grátis**. Sem mensalidade e sem depender do seu computador ligado: os dados ficam no seu banco.

Painel com resumo de faturamento, gasto, lucro, ROAS e ROI, tabela de campanhas, conjuntos e anúncios da Meta, relatório de UTMs, pedidos, regras automáticas, API de Conversões e aviso de venda por notificação no celular e no computador.

## O que ele faz

- **Script de UTM** (`/u.js`): guarda as UTMs do anúncio, cria um id para cada visitante, registra a visita e coloca UTMs e id em todos os links de checkout. Também cria o cookie `_fbc` da Meta. Aceita back redirect com `data-back="https://..."`.
- **Webhooks de vendas** (`/wh/<id>`): Hotmart, Stripe, Shopify, Wiapy, KashPay, lojou e um modo genérico que acha os campos sozinho (com mapa de campos opcional). Tudo que chega fica visível em "Ver o que chegou".
- **Dashboards por produto**: cada produto com as próprias vendas, despesas, contas de anúncio e token da Meta. O **Consolidado** soma todos e mostra o lucro de hoje, o lucro por dia e uma tabela por produto.
- **Resumo**: faturamento bruto e líquido, gasto, lucro, ROAS, ROI, margem, vendas por pagamento, por horário, por país, reembolsos e pendentes.
- **Meta**: gasto e métricas por conta, campanha, conjunto e anúncio (pela API de Marketing), com lucro e ROAS de cada linha. Liga, pausa e muda orçamento pelo painel.
- **UTMs**: agrupa por campaign, content, medium, source, term ou src, com visitantes e conversão. Gerador de UTM para orgânico.
- **Pixel e API de Conversões**: Purchase, Lead e InitiateCheckout pelo servidor, com log dos eventos enviados.
- **Regras automáticas**: a cada 10 minutos confere as regras ligadas (pausar, ativar, mudar orçamento).
- **Taxas, impostos e despesas**: entram no cálculo do lucro.
- **Páginas e teste A/B**: rolagem, tempo, celular ou computador e conversão de cada página.
- **Notificações**: aviso de venda aprovada ou pendente e resumo do dia nos horários que você escolher. No app Android chega com som de venda, mesmo com a tela bloqueada; no iPhone e no navegador do computador, pela notificação do sistema.
- **App Android**: o painel oferece o download do APK e avisa quando tem versão nova, com botão de atualizar dentro do próprio app.
- **Outras moedas**: convertidas para real pelo câmbio do dia.

## O que você precisa

- Uma conta grátis na [Cloudflare](https://dash.cloudflare.com/sign-up)
- [Node.js](https://nodejs.org) 18 ou mais novo
- Para os dados da Meta: um token de acesso da API de Marketing com permissão `ads_read` (e `ads_management` se quiser pausar e mudar orçamento pelo painel)

## Instalação

```
git clone https://github.com/imnotlopes/trackify.git
cd trackify
npm install
```

1. Entre na Cloudflare (abre o navegador):
   ```
   npx wrangler login
   ```
2. Crie o banco e copie o `database_id` que aparecer para o `wrangler.toml`, no lugar de `COLE-AQUI-O-DATABASE-ID`:
   ```
   npx wrangler d1 create trackify
   ```
3. Crie o espaço que guarda o APK do app Android e copie o `id` que aparecer para o `wrangler.toml`, no lugar de `COLE-AQUI-O-ID-DO-KV`:
   ```
   npx wrangler kv namespace create APP
   ```
4. Crie as tabelas:
   ```
   npm run banco
   ```
5. Defina a senha do painel (você digita quando pedir):
   ```
   npx wrangler secret put ADMIN_PASSWORD
   ```
6. Gere a chave das notificações:
   ```
   node scripts/gerar-vapid.mjs | npx wrangler secret put VAPID_PRIVADA
   ```
   No `wrangler.toml`, troque `VAPID_CONTATO` pelo seu e-mail (`mailto:voce@seudominio.com`).
7. Publique:
   ```
   npm run deploy
   ```

O painel fica em `https://trackify.<sua-conta>.workers.dev/painel/`. Se o seu domínio estiver na Cloudflare, dá para usar um subdomínio seu (por exemplo `t.seudominio.com.br`) em Workers, Settings, Domains.

### App Android (opcional)

O código do app está em [imnotlopes/trackify-android](https://github.com/imnotlopes/trackify-android). O Worker guarda e distribui o APK do app e manda o aviso de venda pelo Firebase Cloud Messaging:

1. Crie um projeto no [Firebase](https://console.firebase.google.com), gere uma chave da conta de serviço (Configurações do projeto, Contas de serviço) e guarde o JSON inteiro como segredo:
   ```
   npx wrangler secret put FCM_SERVICE_ACCOUNT
   ```
2. Crie a chave de envio do APK (gera uma chave aleatória, guarda no Worker e mostra para você copiar uma vez):
   ```
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   npx wrangler secret put APP_ENVIO
   ```
   Cole a mesma chave no segredo `APP_ENVIO` do repositório do app (Settings, Secrets and variables, Actions). Cada build do GitHub Actions manda o APK novo para `/app/enviar` com essa chave.
3. Configure o repositório do app seguindo o README dele: cada push gera o APK e manda para o seu Trackify.
4. O APK fica em `/app/baixar` e a versão em `/app/versao`. O painel mostra o botão de baixar e, dentro do app, o de atualizar.

### Token da Meta

Cole o token na tela **Meta** do painel, ou guarde como segredo:
```
npx wrangler secret put META_ACCESS_TOKEN
```

Esse é o token geral. Cada dashboard pode usar o geral ou ter o próprio, o que ajuda quando os produtos estão em empresas (portfólios) diferentes na Meta.

### Atualizar uma instalação antiga

Rode as migrações **antes** de publicar, porque a versão nova usa tabelas novas:
```
git pull
npm install
npm run banco
npm run deploy
```
O seu `wrangler.toml` tem os seus ids: guarde as suas alterações antes do `git pull`.

## Como usar

### 1. Script nas suas páginas

Coloque antes do `</head>` de todas as páginas (troque pelo seu endereço):

```html
<script src="https://trackify.<sua-conta>.workers.dev/u.js" async></script>
```

Com back redirect:

```html
<script src="https://trackify.<sua-conta>.workers.dev/u.js" data-back="https://seusite.com/oferta-especial" async></script>
```

Em botões que abrem o checkout por JavaScript, use `location.href = rp.link("https://checkout...")` para levar as UTMs junto.

### 2. Webhook da plataforma de vendas

Em **Integrações**, crie um webhook, escolha a plataforma e copie o endereço `/wh/<id>` para a plataforma de pagamento. A primeira venda aparece em "Ver o que chegou".

### 3. Um dashboard para cada produto

1. No menu, clique em **Novo dashboard** e dê um nome.
2. Diga quais vendas são dele: escolha os produtos da lista ou escreva palavras que aparecem no nome. Produtos novos com essas palavras entram sozinhos.
3. Conecte a Meta desse produto e marque as contas de anúncio dele.

Cada produto e cada conta de anúncio fica em um dashboard só, para nada ser somado duas vezes. O que não tem dashboard aparece no Consolidado como "Sem dashboard". Para contar visitas no dashboard, cadastre os sites do produto em **Configurar**.

### 4. Avisos de venda no celular

No Android, instale o app e entre com a sua senha: o aparelho aparece em **Notificações** e passa a receber o aviso com som de venda.

No iPhone, ou no Android sem o app:

1. Abra o painel no celular.
2. Adicione à tela de início (no iPhone: Compartilhar, Adicionar à Tela de Início; no Android: menu do Chrome, Adicionar à tela inicial).
3. Abra pelo ícone, vá em **Notificações** e toque em **Ativar avisos neste aparelho**.

No computador, basta ativar no navegador. Use "Mandar notificação de teste" para conferir. No iPhone precisa do iOS 16.4 ou mais novo.

## Testar no computador

```
cp .dev.vars.example .dev.vars
npm run banco:local
npm run dev
```

Painel em http://localhost:8787/painel/ com a senha que está no `.dev.vars`.

## Limites do plano grátis da Cloudflare

100 mil requisições por dia no Worker e 5 GB no banco D1. Para a maioria das operações isso sobra. Se passar, o plano pago custa US$ 5 por mês.

## Segurança

- Use uma senha longa no `ADMIN_PASSWORD` (16 caracteres ou mais). Depois de 10 tentativas erradas, o mesmo IP (ou o mesmo bloco IPv6) fica 15 minutos sem conseguir entrar.
- Para uma camada a mais, crie uma regra de Rate Limiting na Cloudflare para o caminho `/api/login`.

## Regras importantes

- O status de um pedido nunca "volta": um "pendente" atrasado não desfaz um "aprovado".
- Se o checkout manda UTMs, valem as dele. Se não manda, valem as da visita, achada pelo id do visitante.

## Licença

MIT
