const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const bcrypt = require('bcrypt');
const { Cliente } = require('./models');

// Estratégia "local": autentica com CPF + senha (comparação com o hash via bcrypt)
passport.use(
  new LocalStrategy({ usernameField: 'cpf', passwordField: 'senha' }, async (cpf, senha, done) => {
    try {
      const usuario = await Cliente.findOne({ where: { cpf: String(cpf || '').replace(/\D/g, '') } });
      const ok = usuario && (await bcrypt.compare(String(senha || ''), usuario.senha));
      if (!ok) return done(null, false, { message: 'CPF ou senha inválidos.' });
      return done(null, usuario);
    } catch (e) {
      return done(e);
    }
  })
);

// O que vai para a sessão: só o id do usuário
passport.serializeUser((usuario, done) => done(null, usuario.id));

// A cada requisição, recarrega o usuário do banco (papel sempre atualizado).
// Se o usuário foi excluído, devolve false e a sessão deixa de valer.
passport.deserializeUser(async (id, done) => {
  try {
    done(null, (await Cliente.findByPk(id)) || false);
  } catch (e) {
    done(e);
  }
});

module.exports = passport;
