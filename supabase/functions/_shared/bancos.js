// Logotipos locais. Identificadores COMPE e ISPB só são comparados como campos inteiros.
export const marcasBancarias = [
  ["caixa", "Caixa", "CEF", "Caixa Tem"],
  ["inter", "Inter", "BancoInter"],
  ["itau", "Itaú", "Itaú Unibanco", "ItaúBank", "Itaú Personnalité"],
  ["digio", "Digio", "Uber Conta"],
  ["nubank", "Nubank", "Nu Pagamentos", "Nu Financeira", "Nu Bank"],
  ["bb", "Banco do Brasil", "BB", "BCO do Brasil"],
  ["santander", "Santander"],
  ["bradesco", "Bradesco", "Banco Brasileiro de Descontos"],
  ["c6", "C6 Bank", "C6"],
  ["xp", "XP Investimentos", "XP", "XPI", "Banco XP"],
  ["picpay", "PicPay", "Pic Pay"],
  ["btg", "BTG Pactual", "BTG", "BTG Pactual Digital"],
  ["pagbank", "PagBank", "PagSeguro", "Pag Seguro", "Pag Bank"],
  ["mercadopago", "Mercado Pago", "MercadoPago"],
  ["neon", "Neon"],
  ["sicredi", "Sicredi", "Banco Cooperativo Sicredi"],
  ["sicoob", "Sicoob", "Bancoob"],
  ["pan", "Banco Pan", "Pan"],
  ["safra", "Safra"],
  ["bv", "Banco BV", "BV", "Votorantim"],
  [
    "bnb",
    "Banco do Nordeste",
    "BNB",
    "BCO do Nordeste",
    "Banco do Nordeste do Brasil",
  ],
  ["99pay", "99Pay", "99 Pay"],
  ["bmg", "BMG"],
  ["carrefour", "Banco Carrefour", "Carrefour", "Banco CSF", "BCO CSF"],
  ["nuinvest", "Nu Investimentos", "NuInvest"],
  ["genial", "Genial"],
  ["infinitepay", "InfinitePay", "CloudWalk", "Infinite Pay"],
  ["recargapay", "RecargaPay", "Recarga Pay"],
  ["maree", "Maree", "ShopeePay", "Shopee Pay"],
  ["stone", "Stone"],
  ["dock", "Dock"],
  ["celcoin", "Celcoin"],
  ["midway", "Midway"],
  ["mercantil", "Banco Mercantil", "Mercantil do Brasil", "Mercantil"],
  ["brb", "BRB", "Banco de Brasília"],
  ["agibank", "Agibank", "Agi Bank"],
  ["crefisa", "Crefisa"],
  [
    "banrisul",
    "Banrisul",
    "Banco do Estado do Rio Grande do Sul",
    "BCO do Estado do RS",
  ],
  ["original", "Banco Original"],
  ["cora", "Cora"],
  ["sofisa", "Sofisa"],
  ["daycoval", "Daycoval"],
  ["cresol", "Cresol"],
  ["unicred", "Unicred"],
  ["banestes", "Banestes"],
  ["amazonia", "Banco da Amazônia", "BASA", "BCO da Amazonia"],
  ["bradescard", "Bradescard"],
  ["realize", "Realize"],
];
const codigosBanco = new Map([
  ["00360305", "caixa"],
  ["104", "caixa"],
  ["00416968", "inter"],
  ["077", "inter"],
  ["60701190", "itau"],
  ["341", "itau"],
  ["27098060", "digio"],
  ["335", "digio"],
  ["18236120", "nubank"],
  ["260", "nubank"],
  ["30680829", "nubank"],
  ["386", "nubank"],
  ["00000000", "bb"],
  ["001", "bb"],
  ["90400888", "santander"],
  ["033", "santander"],
  ["60746948", "bradesco"],
  ["237", "bradesco"],
  ["31872495", "c6"],
  ["336", "c6"],
  ["02332886", "xp"],
  ["102", "xp"],
  ["33264668", "xp"],
  ["348", "xp"],
  ["22896431", "picpay"],
  ["380", "picpay"],
  ["09516419", "picpay"],
  ["079", "picpay"],
  ["30306294", "btg"],
  ["208", "btg"],
  ["08561701", "pagbank"],
  ["290", "pagbank"],
  ["10573521", "mercadopago"],
  ["323", "mercadopago"],
  ["20855875", "neon"],
  ["536", "neon"],
  ["01181521", "sicredi"],
  ["748", "sicredi"],
  ["02038232", "sicoob"],
  ["756", "sicoob"],
  ["59285411", "pan"],
  ["623", "pan"],
  ["58160789", "safra"],
  ["422", "safra"],
  ["01858774", "bv"],
  ["413", "bv"],
  ["59588111", "bv"],
  ["655", "bv"],
  ["07237373", "bnb"],
  ["004", "bnb"],
  ["24313102", "99pay"],
  ["769", "99pay"],
  ["61186680", "bmg"],
  ["318", "bmg"],
  ["08357240", "carrefour"],
  ["368", "carrefour"],
  ["62169875", "nuinvest"],
  ["140", "nuinvest"],
  ["45246410", "genial"],
  ["125", "genial"],
  ["18189547", "infinitepay"],
  ["542", "infinitepay"],
  ["11275560", "recargapay"],
  ["38372267", "maree"],
  ["16501555", "stone"],
  ["197", "stone"],
  ["13370835", "dock"],
  ["301", "dock"],
  ["13935893", "celcoin"],
  ["509", "celcoin"],
  ["09464032", "midway"],
  ["358", "midway"],
  ["17184037", "mercantil"],
  ["389", "mercantil"],
  ["00000208", "brb"],
  ["070", "brb"],
  ["10664513", "agibank"],
  ["121", "agibank"],
  ["61033106", "crefisa"],
  ["069", "crefisa"],
  ["92702067", "banrisul"],
  ["041", "banrisul"],
  ["92894922", "original"],
  ["212", "original"],
  ["37880206", "cora"],
  ["403", "cora"],
  ["60889128", "sofisa"],
  ["637", "sofisa"],
  ["62232889", "daycoval"],
  ["707", "daycoval"],
  ["10398952", "cresol"],
  ["133", "cresol"],
  ["00315557", "unicred"],
  ["136", "unicred"],
  ["28127603", "banestes"],
  ["021", "banestes"],
  ["04902979", "amazonia"],
  ["003", "amazonia"],
  ["04184779", "bradescard"],
  ["063", "bradescard"],
  ["27351731", "realize"],
  ["374", "realize"],
]);
// Revisão 10. O agregador (Meu Pluggy, Pluggy) é só a ferramenta de conexão:
// nunca é instituição, nunca é rótulo e nunca aparece ao usuário.
export function semAgregador(valor) {
  const texto = String(valor ?? "");
  // Sem o agregador, o texto fica exatamente como foi gravado.
  if (!/pluggy/i.test(texto)) return texto.trim();
  return texto
    .split(" · ")
    .map((parte) =>
      parte
        .replace(/(?:\bmeu[\s._-]*)?pluggy\b/gi, " ")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter(Boolean)
    .join(" · ");
}
export function ehAgregador(valor) {
  return /pluggy/i.test(String(valor ?? "")) && !semAgregador(valor);
}
// Campos declarados, na ordem de prioridade, sem o agregador e sem vazios.
// A instituição confirmada pela ponte só vale para produtos ligados à ponte.
function camposDeclarados(item) {
  const campos = [];
  const juntar = (campo) => {
    const bruto =
      typeof campo === "string" ? campo : campo?.name || campo?.nome;
    const texto = typeof bruto === "string" ? semAgregador(bruto) : "";
    if (texto) campos.push(texto);
  };
  if (item?.ponteId) juntar(item.instituicaoPonte);
  if (!item || (item.banco === "" && item.semBancoManual)) return campos;
  for (const campo of [
    item.banco,
    item.instituicao,
    item.bank,
    item.bankName,
    item.institution,
    item.institutionName,
  ])
    juntar(campo);
  return campos;
}
// Devolve o campo declarado que casa com o catálogo. Um campo que não casa
// nunca esconde outro que casa. Sem nenhum, o primeiro nome manual.
export function bancoInformado(item) {
  const campos = camposDeclarados(item);
  return campos.find((texto) => marcaDoTexto(texto, true)) ?? campos[0] ?? "";
}
function textoBanco(valor) {
  return String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
const nomesBancarios = marcasBancarias.map(([arquivo, ...nomes]) => ({
  arquivo,
  nome: nomes[0],
  aliases: nomes.map(textoBanco),
}));
// Uma marca só quando o texto aponta para uma única instituição. Códigos
// COMPE e ISPB só valem em campos declarados, nunca no título.
function marcaDoTexto(valor, declarado) {
  const texto = textoBanco(semAgregador(valor));
  if (!texto) return null;
  const codigo =
    declarado &&
    codigosBanco.get(/^\d{1,3}$/.test(texto) ? texto.padStart(3, "0") : texto);
  const achadas = nomesBancarios.filter(({ arquivo, aliases }) =>
    codigo
      ? arquivo === codigo
      : aliases.some((alias) =>
          (" " + texto + " ").includes(" " + alias + " "),
        ),
  );
  return achadas.length === 1 &&
    (declarado || !/\bcaixa (de|para|do|da)\b/.test(texto))
    ? achadas[0]
    : null;
}
export function reconhecerBanco(item, investimento = false) {
  // Ordem: instituição da ponte, campos declarados e, por fim, o título.
  // Vence o primeiro que casa com o catálogo. Sem marca, o nome manual.
  // Em "Reserva · CDB XP", XP pode ser o emissor: num investimento só o
  // trecho antes do primeiro " · " serve de pista.
  const campos = camposDeclarados(item);
  let marca = null;
  for (const texto of campos) if ((marca = marcaDoTexto(texto, true))) break;
  if (!marca && item && !item.semBancoManual)
    marca = marcaDoTexto(
      investimento ? String(item.nome ?? "").split(" · ")[0] : item.nome,
      false,
    );
  return { nome: marca?.nome || campos[0] || "", arquivo: marca?.arquivo };
}
