// Conteúdo fictício de demonstração. Preços em centavos.
export const CATEGORIAS = [
  { id: "entradas", nome: "Entradas", itens: [
    { id: "pao-queijo", nome: "Pão de queijo da casa", descricao: "Seis unidades com queijo canastra e requeijão de corte.", preco: 2400 },
    { id: "dadinho", nome: "Dadinho de tapioca", descricao: "Com queijo coalho e geleia de pimenta.", preco: 3200 },
    { id: "ceviche-caju", nome: "Ceviche de caju", descricao: "Caju fresco, limão-cravo, cebola roxa e coentro.", preco: 3600 },
  ] },
  { id: "pratos", nome: "Pratos", itens: [
    { id: "moqueca", nome: "Moqueca de peixe", descricao: "Leite de coco e dendê, com arroz e pirão.", preco: 8900 },
    { id: "picadinho", nome: "Picadinho da casa", descricao: "Filé na faca, ovo, farofa de banana e arroz.", preco: 6400 },
    { id: "risoto-abobora", nome: "Risoto de abóbora", descricao: "Queijo coalho tostado e semente crocante.", preco: 6200 },
    { id: "baiao", nome: "Baião de dois", descricao: "Feijão-de-corda, carne de sol e manteiga de garrafa.", preco: 5800 },
  ] },
  { id: "bebidas", nome: "Bebidas", itens: [
    { id: "suco-jabuticaba", nome: "Suco de jabuticaba", descricao: "400 ml, sem açúcar adicionado.", preco: 1600 },
    { id: "caipirinha", nome: "Caipirinha de limão-cravo", descricao: "Cachaça artesanal. Para maiores de 18 anos.", preco: 2800 },
    { id: "agua-gas", nome: "Água com gás", descricao: "Garrafa de 300 ml.", preco: 800 },
    { id: "cafe", nome: "Café coado", descricao: "Grãos do Sul de Minas, coado na mesa.", preco: 900 },
  ] },
  { id: "sobremesas", nome: "Sobremesas", itens: [
    { id: "pudim", nome: "Pudim de leite", descricao: "Com calda de caramelo escuro.", preco: 2200 },
    { id: "brigadeiro", nome: "Brigadeiro de colher", descricao: "Cacau 70% e flor de sal.", preco: 1800 },
    { id: "sorvete-cupuacu", nome: "Sorvete de cupuaçu", descricao: "Duas bolas com castanha-do-pará.", preco: 2400 },
  ] },
];

export const PROMOCOES = [
  { titulo: "Almoço executivo", quando: "Terça a sexta, das 11:30 às 15:00", descricao: "Entrada, prato do dia e café.", destaque: "R$ 49" },
  { titulo: "Sobremesa em dobro", quando: "Às quartas-feiras", descricao: "Peça um pudim e receba outro para dividir.", destaque: "2 por 1" },
  { titulo: "Sugestão do chef", quando: "Todos os dias", descricao: "Moqueca de peixe em porção para duas pessoas.", destaque: "R$ 149" },
];

export const ITENS = new Map(CATEGORIAS.flatMap((c) => c.itens).map((i) => [i.id, i]));
