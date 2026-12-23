"use strict";
// Revisão 19 · microinterações. Regra do Mestre: nada muda de lugar, nada sai,
// nada encolhe. Tudo aqui é pintado POR CIMA do que existe e some sozinho:
//  - nenhum efeito adia uma ação: a tela, a janela e o dado mudam primeiro;
//  - nenhum efeito recebe toques nem fica no fluxo da página;
//  - quem pede menos movimento no telefone não vê nenhum.
const semMovimento = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- 1 · pulso ao guardar ----------
// O pulso só acontece se guardar() correu mesmo durante o toque: um aviso de
// "Valor inválido" não pulsa. A janela fecha na hora, como sempre; quando o
// botão já saiu da tela, pulsa uma cópia dele no mesmo lugar.
const DURACAO_PULSO = 320;
function podePulsar(b) {
  return (
    !!b &&
    !b.matches("[role=switch],[data-conf-tx]") &&
    !/^Apagar/.test(b.textContent.trim())
  );
}
function pulsarGuardado(b, lugar) {
  if (!b || !lugar?.width || semMovimento()) return;
  const naTela = b.isConnected ? b : b.id && document.getElementById(b.id);
  if (naTela && naTela.offsetWidth && !naTela.closest("[inert]")) {
    naTela.classList.add("pulso-guardado");
    setTimeout(
      () => naTela.classList.remove("pulso-guardado"),
      DURACAO_PULSO + 40,
    );
    return;
  }
  const copia = b.cloneNode(true);
  for (const { name } of [...copia.attributes])
    if (name !== "class" && name !== "style") copia.removeAttribute(name);
  copia.inert = true;
  copia.setAttribute("aria-hidden", "true");
  copia.classList.add("pulso-copia");
  Object.assign(copia.style, {
    left: lugar.left + "px",
    top: lugar.top + "px",
    width: lugar.width + "px",
    height: lugar.height + "px",
  });
  document.body.append(copia);
  setTimeout(() => copia.remove(), DURACAO_PULSO + 40);
}
// O mesmo evento passa primeiro na captura (antes da ação) e depois na
// subida (com a ação feita): compara-se o contador de guardar().
const toquesEmCurso = new WeakMap();
window.addEventListener(
  "click",
  (e) => {
    const b = e.target.closest?.("button");
    if (podePulsar(b))
      toquesEmCurso.set(e, {
        b,
        lugar: b.getBoundingClientRect(),
        antes: vezesGuardado,
      });
  },
  true,
);
window.addEventListener("click", (e) => {
  const t = toquesEmCurso.get(e);
  if (t && t.antes !== vezesGuardado) pulsarGuardado(t.b, t.lugar);
});

// ---------- 3 e 5 · troca de tela: desfoque curto e cartões por máscara ----------
// A tela nova já está montada e tocável no primeiro quadro. O desfoque é uma
// película do tamanho do ecrã (não da página, que pode ter milhares de px).
const DURACAO_TROCA = 200;
let timerTroca = null;
function animarTroca() {
  if (semMovimento()) return;
  const corpo = document.body;
  clearTimeout(timerTroca);
  if (corpo.classList.contains("trocando")) {
    corpo.classList.remove("trocando");
    void corpo.offsetWidth; // recomeça o efeito numa troca rápida
  }
  const alto = innerHeight;
  const cartoes = $$(
    ".hero,.grupo,.carteira-capa,.plastico",
    $("#tela-" + UI.secao),
  )
    .filter((el) => {
      const r = el.getBoundingClientRect();
      return r.height && r.top < alto && r.height < alto * 1.2;
    })
    .slice(0, 6);
  cartoes.forEach((el) => el.classList.add("revelar"));
  corpo.classList.add("trocando");
  timerTroca = setTimeout(() => {
    corpo.classList.remove("trocando");
    $$(".revelar").forEach((el) => el.classList.remove("revelar"));
  }, DURACAO_TROCA + 40);
}

// ---------- 4 · assentamento elástico no fim da lista ----------
// Só quando a pessoa rolou até ao fim (nunca numa rolagem feita pelo código)
// e só uma vez por chegada: é preciso afastar-se do fim para repetir.
const DURACAO_ELASTICO = 340;
const longeDoFim = new WeakSet();
let ultimoGesto = -1e4,
  medicaoPedida = false;
for (const tipo of ["touchmove", "wheel", "keydown"])
  window.addEventListener(tipo, () => (ultimoGesto = performance.now()), {
    passive: true,
  });
function ultimoBloco(caixa) {
  // Desce do último cartão para as suas últimas linhas quando ele é grande.
  let el = caixa;
  for (let i = 0; i < 5; i++) {
    const filho = [...el.children]
      .filter((x) => x.getClientRects().length)
      .reduce(
        (a, x) =>
          !a ||
          x.getBoundingClientRect().bottom >= a.getBoundingClientRect().bottom
            ? x
            : a,
        null,
      );
    if (!filho) break;
    el = filho;
    if (el.offsetHeight && el.offsetHeight < innerHeight * 0.6) break;
  }
  return el === caixa ? null : el;
}
function assentarFim(caixa) {
  const el = ultimoBloco(caixa);
  if (!el || el.classList.contains("assentar")) return;
  el.classList.add("assentar");
  setTimeout(() => el.classList.remove("assentar"), DURACAO_ELASTICO + 40);
}
document.addEventListener(
  "scroll",
  (e) => {
    const agora = performance.now();
    // A inércia continua o gesto: cada rolagem seguida renova-o.
    if (agora - ultimoGesto > 250) return;
    ultimoGesto = agora;
    if (medicaoPedida || semMovimento()) return;
    medicaoPedida = true;
    requestAnimationFrame(() => {
      medicaoPedida = false;
      const pagina = e.target === document;
      const r = pagina ? document.documentElement : e.target;
      if (!pagina && !r.matches("#folha,#modal")) return;
      const falta =
        r.scrollHeight - r.scrollTop - (pagina ? innerHeight : r.clientHeight);
      if (falta > 48) longeDoFim.add(r);
      else if (falta <= 2 && longeDoFim.delete(r))
        assentarFim(pagina ? $("#tela-" + UI.secao) : r);
    });
  },
  { capture: true, passive: true },
);
