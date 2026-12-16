require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const SequelizeStore = require('connect-session-sequelize')(session.Store);
const { engine } = require('express-handlebars');
const { sequelize } = require('./src/models');
const passport = require('./src/passport');
const { prepararViews, exigirLogin } = require('./src/middleware/auth');

const producao = process.env.NODE_ENV === 'production';
if (producao && !process.env.SESSION_SECRET) throw new Error('Defina SESSION_SECRET em produção');

const app = express();
if (producao) app.set('trust proxy', 1);

// Handlebars: layout principal + parciais
app.engine('handlebars', engine({
  defaultLayout: 'main', // extensão padrão do express-handlebars: .handlebars
  layoutsDir: path.join(__dirname, 'views/layouts'),
  partialsDir: path.join(__dirname, 'views/partials'),
}));
app.set('view engine', 'handlebars');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));

// Sessão com cookie (guardada na tabela "sessoes" do próprio banco)
const store = new SequelizeStore({ db: sequelize, tableName: 'sessoes' });
app.use(session({
  name: 'sid',
  secret: process.env.SESSION_SECRET || 'dev-secret-troque-isto',
  store,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: producao, maxAge: 2 * 60 * 60 * 1000 },
}));
app.use(passport.initialize());
app.use(passport.session());
app.use(prepararViews);

app.use(require('./src/routes/auth'));
app.use(exigirLogin, require('./src/routes/loja'));
app.use(exigirLogin, require('./src/routes/crud'));

app.use((req, res) => res.status(404).render('erro', { titulo: 'Não encontrado', mensagem: 'Página não encontrada.' }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render('erro', { titulo: 'Erro', mensagem: 'Ocorreu um erro interno.' });
});

const PORT = process.env.PORT || 3000;
sequelize
  .sync({ alter: process.env.DB_ALTER === 'true' })
  .then(() => app.listen(PORT, () => console.log(`Rodando em http://localhost:${PORT}`)))
  .catch((e) => { console.error('Falha ao conectar/sincronizar o banco:', e.message); process.exit(1); });
