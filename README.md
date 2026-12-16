# GearTracker

Hub pessoal para gerenciar listas de compras de setup e comparar preços líquidos (`à vista + frete − cupom`) em diferentes lojas, com histórico automático de preços e backup portátil em JSON.

## Stack

- **Next.js (App Router)** + TypeScript + Tailwind CSS
- **Ícones:** `lucide-react`
- **ORM / Banco:** Prisma ORM configurado para **PostgreSQL (Neon)** com **fallback local automático em JSON** (`.data/geartracker.json`) populado com seed inicial para uso imediato sem necessidade de configurar `DATABASE_URL` antes de rodar.

## Rodando localmente (sem configuração extra)

```bash
npm install
npm run dev
```

Acesse [http://localhost:3000](http://localhost:3000). Sem `DATABASE_URL` preenchida, o app inicia automaticamente em **Modo Local JSON** com as listas iniciais **Setup 2027** e **Stream & Áudio** populadas.

## Conectando ao PostgreSQL (Neon)

1. Copie `.env.example` para `.env` e preencha `DATABASE_URL` com a string de conexão do seu banco Neon.
2. Envie o schema e popule o banco com os dados iniciais:

```bash
npm run db:push
npm run db:seed
```

## Scripts

- `npm run dev` — Inicia o servidor de desenvolvimento
- `npm run build` — Gera o cliente Prisma e compila a aplicação para produção
- `npm run start` — Inicia o servidor de produção
- `npm run lint` — Executa o ESLint
- `npm run db:push` — Aplica o schema Prisma no PostgreSQL
- `npm run db:seed` — Popula o banco PostgreSQL com dados iniciais de demonstração
