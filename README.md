# DevFest Cerrado 2026

Aplicativo do evento realizado em Goiânia em 28 de novembro de 2026. A programação, o mapa e as reservas de mentorias ficavam no celular de quem participava.

[Ver telas](https://gtechgo.com/#devfest) · [Fila de mentorias](worker/mentorship.ts#L21-L28) · [Execução local](#execução-local) · [Testes](#testes)

[![Telas de início, mapa e coleção de mascotes do DevFest Cerrado](docs/images/overview.webp)](https://gtechgo.com/#devfest)

O serviço saiu do ar após o evento. A versão pública roda com dados de demonstração e preserva a lógica do aplicativo. Os dados de inscrição e as fotos de palestrantes e organizadores foram removidos.

## O dia do evento

| Pessoas cadastradas | Reservas de mentorias e workshops | Leituras de QR Code | Avaliações de palestras |
| ---: | ---: | ---: | ---: |
| 533 | 233 | 6.282 | 2.266 |

A API atendeu cerca de **85 mil requisições**. Uma das regras mais importantes era o que fazer quando alguém reservava uma vaga e faltava. Dez minutos depois do início da mentoria, o app liberava as vagas sem confirmação para quem estava na fila. Veja [a implementação](worker/mentorship.ts) e [os testes de integração](tests/api/api.check.mjs).

## O que o app faz

- **Entrada sem senha:** CPF com e-mail ou telefone da inscrição. Esses dados ficam guardados apenas como HMAC.
- **Programação e agenda:** grade por trilha, agenda pessoal, exportação para calendário e uso offline.
- **Mentorias e workshops:** reserva com vagas limitadas, fila de espera, pré-confirmação e liberação automática de vaga por ausência.
- **Pontos:** QR Codes de sessões, estandes, espaços e mascotes escondidos, além de desafios rápidos dentro do app.
- **Ranking e lojinha:** apelido moderado, classificação com busca, cupons e brindes confirmados no caixa.
- **Sorteio ao vivo:** resultado entregue por WebSocket a todas as telas abertas.
- **Avisos por push:** lembrete de sessão, vaga liberada, sorteio e aviso geral da equipe.
- **Área da equipe:** credenciamento, mentorias, sorteio, moderação, avisos e folha de QR Codes para impressão.

## Tecnologias

| Camada | Escolha |
| --- | --- |
| Interface | Svelte 5 e SvelteKit, gerados como site estático com service worker |
| API | Hono em Cloudflare Workers |
| Banco | Cloudflare D1 (SQLite) |
| Tempo real | Durable Object com WebSockets em hibernação |
| Push | Web Push (VAPID e `aes128gcm`) escrito com WebCrypto, sem biblioteca |
| Testes | Miniflare para a API e Playwright para as telas |

## Guia do código

```
src/                 interface
  routes/            uma pasta por tela
  lib/               conteúdo do evento, estado do app e componentes
worker/              API
  index.ts           monta o app e os middlewares
  middleware.ts      origem, sessão do participante e sessão da equipe
  routes/            um módulo por área: auth, me, mentorships, scan, raffle, shop, push…
  lib/               regras compartilhadas: sessão, HMAC, pontos, ranking, QR Codes
  raffle-object.ts   Durable Object do sorteio
  push.ts            fila e envio de avisos
  migrations/        evolução do banco
scripts/             importação da grade e das inscrições, prévia local
tests/               api (Miniflare), e2e (Playwright) e unit
```

## Decisões de projeto

- **Escritas atômicas:** a reserva de vaga e o limite de posts são decididos em uma única instrução SQL condicional, sem ler a contagem antes. Isso evitou vagas acima do limite com muitas pessoas reservando ao mesmo tempo.
- **Dados pessoais mínimos:** o banco guarda HMAC de CPF, e-mail e telefone, o primeiro nome e o código do ingresso. O ranking mostra apenas o apelido.
- **QR Codes derivados de chave:** os códigos saem da chave HMAC e dos identificadores da grade, então não há tabela de códigos para vazar.
- **Relógio do evento:** o servidor trabalha em minutos desde a meia-noite do dia do evento. No modo de demonstração, o relógio pode ser simulado para ensaiar o dia inteiro.
- **Offline primeiro:** programação e agenda funcionam sem rede, e a agenda pendente sincroniza quando a conexão volta.

## Execução local

Testado com Node 26 e Python 3.

```sh
npm ci
VITE_DEMO=1 npm run build
node scripts/preview-isolated.mjs
```

A prévia abre em http://127.0.0.1:4175 com um banco temporário. Entre com o CPF `52998224725` e o e-mail `preview@example.test`. A senha da equipe é `preview-only`. Essas credenciais são fictícias e só existem na prévia.

## Testes

```sh
npm run check   # tipos da interface e da API
npm test        # mapa, importação da grade, API, push e telas
```

## Publicação

1. Crie os bancos D1 e preencha os `database_id` e o domínio em `wrangler.jsonc`.
2. Copie `.env.example` para `.secrets/producao.env` e preencha as três chaves. A pasta `.secrets/` fica fora do git.
3. Aplique `worker/schema.sql` e as migrações com `wrangler d1 migrations apply`.
4. Rode `npm run deploy`.

`HMAC_KEY` protege logins, sessões e QR Codes; trocá-la invalida todos eles. `STAFF_PASSWORD_HASH` é o HMAC de `staff-password:v1:` seguido da senha da equipe. `VAPID_PRIVATE` é a chave privada P-256 em JWK; sem ela e sem `VAPID_PUBLIC`, o push fica desligado.

## Créditos

Feito por [Guilherme Tavares](https://www.linkedin.com/in/tavaresgmg/) para o [GDG Goiânia](https://gdg.community.dev/gdg-goiania/). Nomes, cargos e resumos de palestrantes vêm da programação pública do evento. As marcas dos patrocinadores pertencem aos respectivos donos. Código sob licença MIT.
