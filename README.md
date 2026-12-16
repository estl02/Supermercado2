# SuperOnline — etapa 2: Handlebars + Pure CSS + Passport

Node.js + Express + Sequelize, views **Handlebars**, estilo **Pure CSS**, autenticação com
**express-session + Passport (local) + bcrypt**, banco **SQLite local** (Supabase fica para depois).

## Rodar
```
cp .env.example .env
npm install
npm run seed     # cria dev.sqlite com usuários, produtos e eventos de exemplo
npm start        # http://localhost:3000
```

## Usuários de teste (CPF / senha)
| Papel | CPF | Senha |
|---|---|---|
| admin | 00000000191 | admin123 |
| estoquista | 11111111111 | estoque123 |
| atendente | 22222222222 | atende123 |
| cliente | 33333333333 | cliente123 |
| cliente parceiro | 44444444444 | cliente123 (senha dos eventos exclusivos: `vip12345`) |

## O que mudou em relação à etapa 1
| Item | Antes | Agora |
|---|---|---|
| Views | EJS | **Handlebars** (`views/*.handlebars`, layout em `views/layouts`, parciais em `views/partials`) |
| Estilo | HTML puro | **Pure CSS** via CDN + `public/css/style.css` (só cores e espaçamentos que o Pure não cobre) |
| Sessão | JWT em cookie | **express-session** com cookie `sid` (httpOnly, sameSite=lax), guardada na tabela `sessoes` via `connect-session-sequelize` |
| Login | rota própria | **Passport** `passport-local` (CPF + senha) em `src/passport.js` |
| Senha | bcryptjs | **bcrypt** (hash nos hooks dos models; `compare` no Passport) |

## Fluxo de autenticação
1. `POST /login` → `passport.authenticate('local')` busca o cliente pelo CPF e compara a senha com o hash (bcrypt).
2. Se válido, `req.logIn` cria a sessão; o Passport grava só o **id** (`serializeUser`) e o cookie `sid` vai ao navegador.
3. A cada requisição, `passport.session()` + `deserializeUser` recarregam o usuário do banco → papel sempre atualizado; usuário excluído perde a sessão.
4. `POST /logout` → `req.logout` + destrói a sessão no banco e limpa o cookie.

## Autorização (RBAC)
`src/permissoes.js` (matriz papel → recurso → ações) + middleware `autorizar(recurso, acao)` em cada rota (`src/middleware/auth.js`).

| Papel | Acesso |
|---|---|
| admin | tudo |
| estoquista | CRUD de produtos e eventos |
| atendente | CRUD de clientes (só contas "cliente"), parceiros e carrinhos |
| cliente | loja, carrinho, promoções |

Sem permissão: 403. O menu só mostra o que o papel pode usar (mas a checagem real é no servidor).

## Como o Handlebars se encaixa
Handlebars é *logic-less* (sem `if` com comparações nem chamadas de função). Por isso os controllers
(`src/routes/crud.js`, `loja.js`) entregam dados **prontos**: objetos simples e flags como `ehSelect`, `semRegistros`,
`podeCriar`, `urlEditar`. As duas telas genéricas `lista.handlebars` e `form.handlebars` atendem os 8 CRUDs.

## Estrutura
```
server.js                 Express, Handlebars, sessão, Passport
src/db.js                 conexão Sequelize (SQLite)
src/models/index.js       8 models, validações, hooks e associações (1:1, 1:N, N:N)
src/resources.js          campos de cada CRUD
src/passport.js           estratégia local, serialize/deserialize
src/permissoes.js         matriz de permissões e menu
src/middleware/auth.js    prepararViews, exigirLogin, autorizar
src/routes/               auth.js, crud.js, loja.js
views/                    layouts/main.handlebars, partials/cabecalho.handlebars e telas
```

## Observações
- Com sessões por cookie, vale adicionar proteção CSRF antes de produção (o `sameSite=lax` mitiga, mas não substitui).
- Em produção defina `NODE_ENV=production` e `SESSION_SECRET` (o cookie passa a ser `secure`; exige HTTPS).
- Para o Supabase: trocar `src/db.js` por `DATABASE_URL` (postgres + SSL) e instalar `pg`/`pg-hstore`; a tabela `sessoes` é criada junto pelo `sync`.
