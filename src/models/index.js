const { DataTypes } = require('sequelize');
const bcrypt = require('bcrypt');
const sequelize = require('../db');

const msg = (m) => ({ msg: m });
const soDigitos = (campo) =>
  function (v) {
    this.setDataValue(campo, String(v || '').replace(/\D/g, ''));
  };

/* ---------------------------------------------------------------- Cliente */
const Cliente = sequelize.define(
  'Cliente',
  {
    nome: { type: DataTypes.STRING, allowNull: false, validate: { notEmpty: msg('Nome é obrigatório') } },
    telefone: { type: DataTypes.STRING, allowNull: false, validate: { notEmpty: msg('Telefone é obrigatório') } },
    cpf: {
      type: DataTypes.STRING(11),
      allowNull: false,
      unique: true,
      set: soDigitos('cpf'),
      validate: { is: { args: /^\d{11}$/, msg: 'CPF deve ter 11 dígitos' } },
    },
    endereco: { type: DataTypes.STRING, allowNull: false, validate: { notEmpty: msg('Endereço é obrigatório') } },
    cartaoLoja: {
      type: DataTypes.STRING(16),
      allowNull: false,
      set: soDigitos('cartaoLoja'),
      validate: { is: { args: /^\d{16}$/, msg: 'Nº do cartão da loja deve ter 16 dígitos' } },
    },
    senha: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: { len: { args: [6, 100], msg: 'Senha deve ter ao menos 6 caracteres' } },
    },
    // Papel usado na autorização (RBAC)
    papel: {
      type: DataTypes.ENUM('admin', 'estoquista', 'atendente', 'cliente'),
      allowNull: false,
      defaultValue: 'cliente',
    },
  },
  {
    tableName: 'clientes',
    hooks: {
      beforeSave: (c) => {
        if (c.changed('senha')) c.senha = bcrypt.hashSync(c.senha, 10);
      },
      // Todo cliente nasce com um carrinho (1:1)
      afterCreate: async (c, opts) => {
        await Carrinho.create({ clienteCpf: c.cpf }, { transaction: opts.transaction });
      },
    },
  }
);

/* -------------------------------------------------------- ClienteParceiro */
const ClienteParceiro = sequelize.define(
  'ClienteParceiro',
  {
    clienteCpf: { type: DataTypes.STRING(11), allowNull: false, unique: true },
    // Senha única usada para acessar os eventos exclusivos
    senhaEvento: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: { len: { args: [6, 100], msg: 'Senha de eventos deve ter ao menos 6 caracteres' } },
    },
    desde: { type: DataTypes.DATEONLY, defaultValue: DataTypes.NOW },
  },
  {
    tableName: 'clientes_parceiros',
    hooks: {
      beforeSave: (p) => {
        if (p.changed('senhaEvento')) p.senhaEvento = bcrypt.hashSync(p.senhaEvento, 10);
      },
    },
  }
);

/* --------------------------------------------------------------- Carrinho */
const Carrinho = sequelize.define(
  'Carrinho',
  { clienteCpf: { type: DataTypes.STRING(11), allowNull: false, unique: true } },
  { tableName: 'carrinhos' }
);

/* ----------------------------------------------------------------- Evento */
const Evento = sequelize.define(
  'Evento',
  {
    nome: { type: DataTypes.STRING, allowNull: false, validate: { notEmpty: msg('Nome é obrigatório') } },
    data: { type: DataTypes.DATEONLY, allowNull: false },
    desconto: { type: DataTypes.DECIMAL(5, 2), allowNull: false },
    exclusivo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  {
    tableName: 'eventos',
    validate: {
      descontoMinimo() {
        const min = this.exclusivo ? 45 : 25;
        const d = Number(this.desconto);
        if (Number.isNaN(d) || d < min) throw new Error(`Desconto mínimo deste evento: ${min}%`);
        if (d > 100) throw new Error('Desconto não pode passar de 100%');
      },
    },
  }
);

/* --------------------------------------------------------------- Produtos */
const definirProduto = (nome, tabela, extras) =>
  sequelize.define(
    nome,
    {
      nome: { type: DataTypes.STRING, allowNull: false, validate: { notEmpty: msg('Nome é obrigatório') } },
      marca: { type: DataTypes.STRING, allowNull: false, validate: { notEmpty: msg('Marca é obrigatória') } },
      dataFabricacao: { type: DataTypes.DATEONLY, allowNull: false },
      dataValidade: { type: DataTypes.DATEONLY, allowNull: false },
      estoque: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 0,
        validate: { min: { args: [0], msg: 'Estoque não pode ser negativo' } },
      },
      preco: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        validate: { min: { args: [0.01], msg: 'Preço deve ser maior que zero' } },
      },
      ...extras,
    },
    {
      tableName: tabela,
      validate: {
        validadeValida() {
          if (this.dataFabricacao && this.dataValidade && this.dataValidade <= this.dataFabricacao) {
            throw new Error('A validade deve ser posterior à data de fabricação');
          }
        },
      },
    }
  );

// Comidas: vendidas por peso (preço por kg)
const Comida = definirProduto('Comida', 'comidas', {
  pesoKg: {
    type: DataTypes.DECIMAL(10, 3),
    allowNull: false,
    validate: { min: { args: [0.001], msg: 'Peso deve ser maior que zero' } },
  },
});
// Bebidas: vendidas por litro (preço por litro)
const Bebida = definirProduto('Bebida', 'bebidas', {
  volumeLitros: {
    type: DataTypes.DECIMAL(10, 3),
    allowNull: false,
    validate: { min: { args: [0.001], msg: 'Volume deve ser maior que zero' } },
  },
});
// Limpeza: exige registro/aprovação da Anvisa
const Limpeza = definirProduto('Limpeza', 'limpezas', {
  registroAnvisa: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: { notEmpty: msg('Registro da Anvisa é obrigatório') },
  },
});
// Utensílios e panelas: metal, plástico ou vidro
const Utensilio = definirProduto('Utensilio', 'utensilios', {
  material: {
    type: DataTypes.ENUM('metal', 'plástico', 'vidro'),
    allowNull: false,
    validate: { isIn: { args: [['metal', 'plástico', 'vidro']], msg: 'Material deve ser metal, plástico ou vidro' } },
  },
});

const PRODUTOS = { comida: Comida, bebida: Bebida, limpeza: Limpeza, utensilio: Utensilio };
const ALIAS = { comida: 'comidas', bebida: 'bebidas', limpeza: 'limpezas', utensilio: 'utensilios' };

/* ------------------------------------------------------------ Associações */
// 1:1  Cliente : Carrinho  (pelo CPF)
Cliente.hasOne(Carrinho, { as: 'carrinho', foreignKey: { name: 'clienteCpf', allowNull: false }, sourceKey: 'cpf', onDelete: 'CASCADE' });
Carrinho.belongsTo(Cliente, { as: 'cliente', foreignKey: 'clienteCpf', targetKey: 'cpf' });

// 1:1  Cliente : ClienteParceiro
Cliente.hasOne(ClienteParceiro, { as: 'parceiro', foreignKey: { name: 'clienteCpf', allowNull: false }, sourceKey: 'cpf', onDelete: 'CASCADE' });
ClienteParceiro.belongsTo(Cliente, { as: 'cliente', foreignKey: 'clienteCpf', targetKey: 'cpf' });

for (const [tipo, Modelo] of Object.entries(PRODUTOS)) {
  const alias = ALIAS[tipo];
  // 1:N  Carrinho : Produtos
  Carrinho.hasMany(Modelo, { as: alias, foreignKey: 'carrinhoId', onDelete: 'SET NULL' });
  Modelo.belongsTo(Carrinho, { as: 'carrinho', foreignKey: 'carrinhoId' });
  // N:N  Produtos : Eventos
  const through = `evento_${alias}`;
  Evento.belongsToMany(Modelo, { as: alias, through, foreignKey: 'eventoId', otherKey: 'itemId' });
  Modelo.belongsToMany(Evento, { as: 'eventos', through, foreignKey: 'itemId', otherKey: 'eventoId' });
}

module.exports = { sequelize, Cliente, ClienteParceiro, Carrinho, Evento, Comida, Bebida, Limpeza, Utensilio, PRODUTOS, ALIAS };
