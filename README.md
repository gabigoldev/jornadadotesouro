# Jornada do Tesouro

*A sua casa diz quem você é.* Um livro de mistério que se escreve com as suas escolhas.

Site: jornadadotesouro.com.br

## Como está organizado

| Pasta | O que tem |
| --- | --- |
| `index.html`, `css/`, `js/` | O site: capa que abre, resumo, ex-libris, leitor e fim do Ato 1 |
| `js/motor.js` | O motor do livro: estado da leitura, condições, efeitos, gênero `{ele|ela}` |
| `js/som.js` | Som das folhas, gerado no navegador |
| `data/ato1.json` | O Ato 1 no formato do jogo |
| `api/aviso.js` | Guarda o e-mail de quem quer o aviso do Ato 2 (Supabase) |
| `img/capa.jpg` | A pintura do banquete, no quadro da capa |
| `img/fundo-largo.jpg`, `img/fundo-alto.jpg` | O cenário de fundo (computador e celular) |

**Regra importante:** quase toda a história é grátis e pode ficar neste repositório. Só a parte final é paga (R$ 14,90, uma vez só): o desfecho, os finais, a revelação e o Livro da Sua História. Esse conteúdo nunca entra aqui. Ele fica no servidor e só é entregue depois do pagamento.

## Rodar no computador

```
npm run dev
```

Depois abra http://localhost:3000. O aviso por e-mail só funciona publicado na Vercel.

## Configuração na Vercel

Variáveis (Settings → Environment Variables), para o aviso por e-mail:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`

Tabela no Supabase do jogo:

```sql
create table avisos (
  id bigint generated always as identity primary key,
  email text not null unique,
  nome text,
  casa text,
  origem text,
  criado_em timestamptz not null default now()
);
alter table avisos enable row level security;
```

Sem essas variáveis o site funciona normalmente, e o aviso só fica registrado no log.
