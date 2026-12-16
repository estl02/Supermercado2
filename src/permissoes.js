const resources = require('./resources');

const CRUD = ['listar', 'criar', 'editar', 'excluir'];

// Matriz de autorização (RBAC): papel -> recurso -> ações permitidas
const matriz = {
  admin: '*',
  estoquista: { comidas: CRUD, bebidas: CRUD, limpezas: CRUD, utensilios: CRUD, eventos: CRUD },
  atendente: { clientes: CRUD, parceiros: CRUD, carrinhos: CRUD },
  cliente: {}, // só usa loja, carrinho e promoções
};

function pode(papel, recurso, acao) {
  const regra = matriz[papel];
  if (regra === '*') return true;
  return Boolean(regra && regra[recurso] && regra[recurso].includes(acao));
}

// Itens do menu: o usuário só vê o que pode listar
function menuPara(papel) {
  const itens = [
    { href: '/loja', texto: 'Loja' },
    { href: '/carrinho', texto: 'Meu carrinho' },
    { href: '/promocoes', texto: 'Promoções' },
  ];
  const gestao = Object.values(resources)
    .filter((r) => pode(papel, r.slug, 'listar'))
    .map((r) => ({ href: '/' + r.slug, texto: r.plural }));
  return { itens, gestao };
}

module.exports = { pode, menuPara, matriz };
