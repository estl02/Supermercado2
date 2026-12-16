const { pode, menuPara } = require('../permissoes');

// Disponibiliza dados para as views Handlebars (objetos simples, sem a senha)
function prepararViews(req, res, next) {
  res.locals.msg = req.query.msg || null;
  res.locals.usuario = null;
  res.locals.menu = { itens: [], gestao: [] };
  if (req.isAuthenticated()) {
    const { nome, papel, cpf } = req.user;
    res.locals.usuario = { nome, papel, cpf };
    res.locals.menu = menuPara(papel);
  }
  next();
}

const exigirLogin = (req, res, next) => (req.isAuthenticated() ? next() : res.redirect('/login'));

// Autorização: só passa se o papel do usuário permite a ação no recurso
const autorizar = (recurso, acao) => (req, res, next) => {
  if (!req.isAuthenticated()) return res.redirect('/login');
  if (!pode(req.user.papel, recurso, acao)) {
    return res.status(403).render('erro', {
      titulo: 'Acesso negado',
      mensagem: 'Seu perfil não tem permissão para acessar esta tela.',
    });
  }
  next();
};

module.exports = { prepararViews, exigirLogin, autorizar };
