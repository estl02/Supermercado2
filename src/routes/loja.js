const express = require('express');
const bcrypt = require('bcrypt');
const { Op } = require('sequelize');
const { Carrinho, Evento, ClienteParceiro, PRODUTOS, ALIAS } = require('../models');
const { menuPara } = require('../permissoes');

const router = express.Router();
const TITULOS = { comida: 'Comidas (preço por kg)', bebida: 'Bebidas (preço por litro)', limpeza: 'Limpeza', utensilio: 'Utensílios e panelas' };
const hoje = () => new Date().toISOString().slice(0, 10);
const brl = (n) => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const detalhe = (tipo, i) => ({
  comida: `${Number(i.pesoKg)} kg`,
  bebida: `${Number(i.volumeLitros)} L`,
  limpeza: `Anvisa: ${i.registroAnvisa}`,
  utensilio: i.material,
}[tipo]);

const meuCarrinho = async (u) => (await Carrinho.findOrCreate({ where: { clienteCpf: u.cpf } }))[0];
const eventoSimples = (e) => ({ id: e.id, nome: e.nome, data: e.data, desconto: Number(e.desconto), exclusivo: e.exclusivo });

/* ---------------------------------------------------------------- Início */
router.get('/', (req, res) => {
  const m = menuPara(req.user.papel);
  res.render('home', { titulo: 'Início', nome: req.user.nome, papel: req.user.papel, atalhos: m.itens.concat(m.gestao) });
});

/* ------------------------------------------------------------------ Loja */
router.get('/loja', async (req, res, next) => {
  try {
    const grupos = [];
    for (const [tipo, Modelo] of Object.entries(PRODUTOS)) {
      const lista = await Modelo.findAll({
        where: { carrinhoId: null, estoque: { [Op.gt]: 0 }, dataValidade: { [Op.gte]: hoje() } },
        order: [['nome', 'ASC']],
      });
      const itens = lista.map((i) => ({
        nome: i.nome, marca: i.marca, detalhe: detalhe(tipo, i), validade: i.dataValidade, preco: brl(i.preco),
        urlAdicionar: `/loja/adicionar/${tipo}/${i.id}`,
      }));
      grupos.push({ titulo: TITULOS[tipo], itens, semItens: itens.length === 0 });
    }
    res.render('loja', { titulo: 'Loja', grupos });
  } catch (e) { next(e); }
});

router.post('/loja/adicionar/:tipo/:id', async (req, res, next) => {
  try {
    const Modelo = PRODUTOS[req.params.tipo];
    if (!Modelo) return res.redirect('/loja');
    const carrinho = await meuCarrinho(req.user);
    const [n] = await Modelo.update({ carrinhoId: carrinho.id }, { where: { id: req.params.id, carrinhoId: null } });
    res.redirect('/loja?msg=' + encodeURIComponent(n ? 'Produto adicionado ao carrinho' : 'Produto indisponível'));
  } catch (e) { next(e); }
});

/* -------------------------------------------------------------- Carrinho */
router.get('/carrinho', async (req, res, next) => {
  try {
    const carrinho = await meuCarrinho(req.user);
    const itens = [];
    let total = 0;
    for (const [tipo, Modelo] of Object.entries(PRODUTOS)) {
      const lista = await Modelo.findAll({ where: { carrinhoId: carrinho.id } });
      lista.forEach((i) => {
        total += Number(i.preco);
        itens.push({ nome: i.nome, marca: i.marca, info: detalhe(tipo, i), preco: brl(i.preco), urlRemover: `/carrinho/remover/${tipo}/${i.id}` });
      });
    }
    res.render('carrinho', { titulo: 'Meu carrinho', numero: carrinho.id, itens, vazio: itens.length === 0, total: brl(total) });
  } catch (e) { next(e); }
});

router.post('/carrinho/remover/:tipo/:id', async (req, res, next) => {
  try {
    const Modelo = PRODUTOS[req.params.tipo];
    const carrinho = await meuCarrinho(req.user);
    if (Modelo) await Modelo.update({ carrinhoId: null }, { where: { id: req.params.id, carrinhoId: carrinho.id } });
    res.redirect('/carrinho?msg=' + encodeURIComponent('Produto removido'));
  } catch (e) { next(e); }
});

/* ------------------------------------------------------------- Promoções */
const incluirTudo = Object.values(ALIAS);

function itensComDesconto(ev) {
  const d = Number(ev.desconto);
  const out = [];
  for (const [tipo, alias] of Object.entries(ALIAS)) {
    (ev[alias] || []).forEach((i) => out.push({
      tipo: TITULOS[tipo].split(' (')[0], nome: i.nome, marca: i.marca,
      original: brl(i.preco), final: brl(Number(i.preco) * (1 - d / 100)),
    }));
  }
  return out;
}

// Monta o que a view "promocao" precisa (Handlebars só lê flags prontas)
function viewPromocao(ev, { bloqueado, ehParceiro, erro = null }) {
  const itens = bloqueado ? [] : itensComDesconto(ev);
  return {
    titulo: ev.nome, ev: eventoSimples(ev), itens,
    semParceria: bloqueado && !ehParceiro,
    pedirSenha: bloqueado && ehParceiro,
    mostrarItens: !bloqueado && itens.length > 0,
    semProdutos: !bloqueado && itens.length === 0,
    erro,
  };
}

router.get('/promocoes', async (req, res, next) => {
  try {
    const eventos = (await Evento.findAll({ order: [['data', 'ASC']] })).map(eventoSimples);
    res.render('promocoes', { titulo: 'Promoções', eventos, semEventos: eventos.length === 0 });
  } catch (e) { next(e); }
});

const eventoNaoEncontrado = (res) => res.status(404).render('erro', { titulo: 'Não encontrado', mensagem: 'Evento não encontrado.' });
const ehParceiroDe = (u) => ClienteParceiro.findOne({ where: { clienteCpf: u.cpf } });

router.get('/promocoes/:id', async (req, res, next) => {
  try {
    const ev = await Evento.findByPk(req.params.id, { include: incluirTudo });
    if (!ev) return eventoNaoEncontrado(res);
    if (!ev.exclusivo) return res.render('promocao', viewPromocao(ev, { bloqueado: false, ehParceiro: true }));
    res.render('promocao', viewPromocao(ev, { bloqueado: true, ehParceiro: Boolean(await ehParceiroDe(req.user)) }));
  } catch (e) { next(e); }
});

// Evento exclusivo: valida a senha única do cliente parceiro
router.post('/promocoes/:id/acesso', async (req, res, next) => {
  try {
    const ev = await Evento.findByPk(req.params.id, { include: incluirTudo });
    if (!ev) return eventoNaoEncontrado(res);
    const parceiro = await ehParceiroDe(req.user);
    const ok = parceiro && (await bcrypt.compare(String(req.body.senhaEvento || ''), parceiro.senhaEvento));
    if (!ok) return res.status(403).render('promocao', viewPromocao(ev, { bloqueado: true, ehParceiro: Boolean(parceiro), erro: 'Senha de parceiro incorreta.' }));
    res.render('promocao', viewPromocao(ev, { bloqueado: false, ehParceiro: true }));
  } catch (e) { next(e); }
});

module.exports = router;
