// Popula o banco com usuários de cada papel, produtos e eventos de exemplo
require('dotenv').config();
const { sequelize, Cliente, ClienteParceiro, Comida, Bebida, Limpeza, Utensilio, Evento } = require('./models');

const dia = (off) => new Date(Date.now() + off * 864e5).toISOString().slice(0, 10);

(async () => {
  await sequelize.sync();
  const usuarios = [
    { nome: 'Administrador', cpf: '00000000191', papel: 'admin', senha: 'admin123' },
    { nome: 'Estela Estoquista', cpf: '11111111111', papel: 'estoquista', senha: 'estoque123' },
    { nome: 'Ana Atendente', cpf: '22222222222', papel: 'atendente', senha: 'atende123' },
    { nome: 'Carlos Cliente', cpf: '33333333333', papel: 'cliente', senha: 'cliente123' },
    { nome: 'Paula Parceira', cpf: '44444444444', papel: 'cliente', senha: 'cliente123' },
  ];
  let n = 1;
  for (const u of usuarios) {
    await Cliente.findOrCreate({
      where: { cpf: u.cpf },
      defaults: { ...u, telefone: `(81) 99999-000${n}`, endereco: `Rua das Flores, ${n * 10}, Recife-PE`, cartaoLoja: String(n).repeat(16).slice(0, 16) },
    });
    n++;
  }
  await ClienteParceiro.findOrCreate({ where: { clienteCpf: '44444444444' }, defaults: { senhaEvento: 'vip12345' } });

  if ((await Comida.count()) === 0) {
    await Comida.bulkCreate([
      { nome: 'Arroz Tipo 1', marca: 'Tio João', dataFabricacao: dia(-30), dataValidade: dia(300), estoque: 200, preco: 6.9, pesoKg: 5 },
      { nome: 'Feijão Carioca', marca: 'Camil', dataFabricacao: dia(-20), dataValidade: dia(250), estoque: 150, preco: 8.5, pesoKg: 1 },
      { nome: 'Queijo Coalho', marca: 'Sabor do Sertão', dataFabricacao: dia(-5), dataValidade: dia(40), estoque: 40, preco: 49.9, pesoKg: 0.5 },
    ], { validate: true });
    await Bebida.bulkCreate([
      { nome: 'Suco de Caju', marca: 'Maguary', dataFabricacao: dia(-10), dataValidade: dia(120), estoque: 80, preco: 7.5, volumeLitros: 1 },
      { nome: 'Água Mineral', marca: 'Indaiá', dataFabricacao: dia(-15), dataValidade: dia(400), estoque: 300, preco: 2.2, volumeLitros: 1.5 },
    ], { validate: true });
    await Limpeza.bulkCreate([
      { nome: 'Detergente Neutro', marca: 'Ypê', dataFabricacao: dia(-60), dataValidade: dia(700), estoque: 120, preco: 2.99, registroAnvisa: 'MS 3.2540.0012' },
      { nome: 'Desinfetante Lavanda', marca: 'Pinho Sol', dataFabricacao: dia(-40), dataValidade: dia(600), estoque: 90, preco: 8.9, registroAnvisa: 'MS 3.1235.0044' },
    ], { validate: true });
    await Utensilio.bulkCreate([
      { nome: 'Panela de Pressão 4,5L', marca: 'Tramontina', dataFabricacao: dia(-90), dataValidade: dia(3000), estoque: 25, preco: 159.9, material: 'metal' },
      { nome: 'Pote Hermético', marca: 'Sanremo', dataFabricacao: dia(-90), dataValidade: dia(3000), estoque: 60, preco: 19.9, material: 'plástico' },
      { nome: 'Jarra de Vidro', marca: 'Nadir', dataFabricacao: dia(-90), dataValidade: dia(3000), estoque: 30, preco: 34.9, material: 'vidro' },
    ], { validate: true });
  }

  if ((await Evento.count()) === 0) {
    const [c, b, l, u] = await Promise.all([Comida.findAll(), Bebida.findAll(), Limpeza.findAll(), Utensilio.findAll()]);
    const e1 = await Evento.create({ nome: 'Semana da Despensa', data: dia(7), desconto: 25, exclusivo: false });
    await e1.setComidas(c.slice(0, 2)); await e1.setBebidas(b); await e1.setLimpezas(l);
    const e2 = await Evento.create({ nome: 'Noite VIP da Cozinha', data: dia(14), desconto: 45, exclusivo: true });
    await e2.setComidas(c.slice(2)); await e2.setUtensilios(u);
  }

  console.log('Seed concluído. Logins (CPF / senha): 00000000191/admin123, 11111111111/estoque123, 22222222222/atende123, 33333333333/cliente123, 44444444444/cliente123 (senha VIP: vip12345)');
  await sequelize.close();
})().catch((e) => { console.error(e); process.exit(1); });
