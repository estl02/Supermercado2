const express = require('express');
const passport = require('../passport');
const { Cliente } = require('../models');

const router = express.Router();

router.get('/login', (req, res) => {
  if (req.isAuthenticated()) return res.redirect('/');
  res.render('login', { titulo: 'Entrar' });
});

router.post('/login', (req, res, next) => {
  passport.authenticate('local', (err, usuario, info) => {
    if (err) return next(err);
    if (!usuario) {
      return res.status(401).render('login', { titulo: 'Entrar', erro: (info && info.message) || 'Falha no login.', cpf: req.body.cpf });
    }
    // req.logIn cria a sessão (o Passport regenera o id da sessão, evitando session fixation)
    req.logIn(usuario, (e) => (e ? next(e) : res.redirect('/')));
  })(req, res, next);
});

router.get('/registrar', (req, res) => res.render('registrar', { titulo: 'Criar conta', erros: [], v: {} }));

router.post('/registrar', async (req, res, next) => {
  const { nome, telefone, cpf, endereco, cartaoLoja, senha } = req.body;
  try {
    // papel fixo "cliente": cadastro público nunca cria perfis administrativos
    const usuario = await Cliente.create({ nome, telefone, cpf, endereco, cartaoLoja, senha, papel: 'cliente' });
    req.logIn(usuario, (e) => (e ? next(e) : res.redirect('/')));
  } catch (e) {
    if (e.name === 'SequelizeUniqueConstraintError') e.errors = [{ message: 'Já existe uma conta com este CPF.' }];
    if (e.errors) return res.status(400).render('registrar', { titulo: 'Criar conta', erros: e.errors.map((x) => x.message), v: req.body });
    next(e);
  }
});

router.post('/logout', (req, res, next) => {
  req.logout((err) => {
    if (err) return next(err);
    req.session.destroy(() => {
      res.clearCookie('sid');
      res.redirect('/login');
    });
  });
});

module.exports = router;
