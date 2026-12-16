// Descreve cada CRUD: campos, tipos e o que aparece na listagem.
// As telas (lista/form) e as rotas são geradas a partir daqui.
const base = (un) => [
  { name: 'nome', label: 'Nome', type: 'text', required: true, lista: true },
  { name: 'marca', label: 'Marca', type: 'text', required: true, lista: true },
  { name: 'dataFabricacao', label: 'Fabricação', type: 'date', required: true, lista: true },
  { name: 'dataValidade', label: 'Validade', type: 'date', required: true, lista: true },
  { name: 'estoque', label: `Estoque (${un})`, type: 'number', step: '0.01', min: '0', required: true, lista: true },
  { name: 'preco', label: `Preço por ${un} (R$)`, type: 'number', step: '0.01', min: '0.01', required: true, lista: true },
];

const carrinhoRef = {
  name: 'carrinhoId',
  label: 'Carrinho (opcional)',
  type: 'ref',
  model: 'Carrinho',
  labelFn: (c) => `Carrinho #${c.id} — CPF ${c.clienteCpf}`,
  lista: true,
};

const produto = (slug, model, singular, plural, un, extras) => ({
  slug, model, singular, plural,
  fields: [...base(un), ...extras, carrinhoRef],
});

const multi = (name, label, model) => ({
  name, label, type: 'multiref', model, lista: true,
  labelFn: (i) => `${i.nome} (${i.marca})`,
});

const resources = {
  clientes: {
    slug: 'clientes', model: 'Cliente', singular: 'Cliente', plural: 'Clientes',
    // quem não é admin só enxerga/edita contas de papel "cliente" (evita escalar privilégio)
    escopo: (u) => (u.papel === 'admin' ? {} : { papel: 'cliente' }),
    fields: [
      { name: 'nome', label: 'Nome', type: 'text', required: true, lista: true },
      { name: 'telefone', label: 'Telefone', type: 'text', required: true, lista: true },
      { name: 'cpf', label: 'CPF', type: 'text', required: true, lista: true, ajuda: 'Apenas números (11 dígitos)' },
      { name: 'endereco', label: 'Endereço', type: 'text', required: true },
      { name: 'cartaoLoja', label: 'Nº do cartão da loja', type: 'text', required: true, ajuda: '16 dígitos' },
      { name: 'senha', label: 'Senha de acesso', type: 'password', required: true, ajuda: 'Mínimo 6 caracteres. Em edição, deixe vazio para manter.' },
      { name: 'papel', label: 'Papel', type: 'select', options: ['cliente', 'atendente', 'estoquista', 'admin'], required: true, lista: true, soAdmin: true },
    ],
  },
  parceiros: {
    slug: 'parceiros', model: 'ClienteParceiro', singular: 'Cliente parceiro', plural: 'Clientes parceiros',
    fields: [
      { name: 'clienteCpf', label: 'Cliente', type: 'ref', model: 'Cliente', valueKey: 'cpf', required: true, lista: true,
        labelFn: (c) => `${c.nome} (${c.cpf})` },
      { name: 'senhaEvento', label: 'Senha única dos eventos', type: 'password', required: true, ajuda: 'Usada para abrir eventos exclusivos. Em edição, deixe vazio para manter.' },
      { name: 'desde', label: 'Parceiro desde', type: 'date', lista: true },
    ],
  },
  carrinhos: {
    slug: 'carrinhos', model: 'Carrinho', singular: 'Carrinho', plural: 'Carrinhos',
    include: ['comidas', 'bebidas', 'limpezas', 'utensilios'],
    fields: [
      { name: 'clienteCpf', label: 'Cliente (dono do carrinho)', type: 'ref', model: 'Cliente', valueKey: 'cpf', required: true, lista: true,
        labelFn: (c) => `${c.nome} (${c.cpf})` },
    ],
    extras: [{ label: 'Produtos no carrinho', fn: (l) => l.comidas.length + l.bebidas.length + l.limpezas.length + l.utensilios.length }],
  },
  eventos: {
    slug: 'eventos', model: 'Evento', singular: 'Evento', plural: 'Eventos',
    include: ['comidas', 'bebidas', 'limpezas', 'utensilios'],
    fields: [
      { name: 'nome', label: 'Nome do evento', type: 'text', required: true, lista: true },
      { name: 'data', label: 'Data', type: 'date', required: true, lista: true },
      { name: 'desconto', label: 'Desconto (%)', type: 'number', step: '0.01', min: '25', max: '100', required: true, lista: true,
        ajuda: 'Mínimo 25%. Eventos exclusivos: mínimo 45%.' },
      { name: 'exclusivo', label: 'Exclusivo para parceiros', type: 'checkbox', lista: true },
      multi('comidas', 'Comidas', 'Comida'),
      multi('bebidas', 'Bebidas', 'Bebida'),
      multi('limpezas', 'Produtos de limpeza', 'Limpeza'),
      multi('utensilios', 'Utensílios', 'Utensilio'),
    ],
  },
  comidas: produto('comidas', 'Comida', 'Comida', 'Comidas', 'kg', [
    { name: 'pesoKg', label: 'Peso da embalagem (kg)', type: 'number', step: '0.001', min: '0.001', required: true, lista: true },
  ]),
  bebidas: produto('bebidas', 'Bebida', 'Bebida', 'Bebidas', 'litro', [
    { name: 'volumeLitros', label: 'Volume (litros)', type: 'number', step: '0.001', min: '0.001', required: true, lista: true },
  ]),
  limpezas: produto('limpezas', 'Limpeza', 'Produto de limpeza', 'Limpeza', 'unidade', [
    { name: 'registroAnvisa', label: 'Registro/aprovação Anvisa', type: 'text', required: true, lista: true },
  ]),
  utensilios: produto('utensilios', 'Utensilio', 'Utensílio', 'Utensílios', 'unidade', [
    { name: 'material', label: 'Material', type: 'select', options: ['metal', 'plástico', 'vidro'], required: true, lista: true },
  ]),
};

module.exports = resources;
