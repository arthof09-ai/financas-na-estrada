"use strict";
const emEdicao = () =>
  !!$(".aberto") || document.activeElement?.matches("input,select,textarea");
function acessibilidade(el) {
  $$("label", el).forEach((label) => {
    const campo = label.parentNode.querySelector("input,select");
    if (campo?.id) label.htmlFor = campo.id;
  });
  $$("div.tocavel,div[data-cal]", el).forEach((div) => {
    div.tabIndex = 0;
    div.role = "button";
    div.onkeydown = (e) => {
      if (["Enter", " "].includes(e.key)) {
        e.preventDefault();
        div.click();
      }
    };
  });
}
function prepararDialogo(el) {
  el.scrollTop = 0;
  el.insertAdjacentHTML(
    "afterbegin",
    `<button class="icon fechar" aria-label="Fechar" data-sair>${ic("x")}</button>`,
  );
  el.setAttribute(
    "aria-label",
    el.querySelector("h3")?.textContent || "Opções",
  );
  acessibilidade(el);
  el.querySelector(".fechar").focus({ preventScroll: true });
}
document.addEventListener("focusout", () => {
  if (pendente && !DEMO) {
    clearTimeout(timerUpload);
    timerUpload = setTimeout(() => {
      if (!emEdicao()) sincronizarEntrada();
    }, 1000);
  }
});
function fecharTudo() {
  fecharModal();
  fecharFolha();
}
document.addEventListener("keydown", (e) => {
  const el = $("#modal.aberto") || $("#folha.aberto");
  if (!el) return;
  if (e.key === "Escape")
    return el.id === "modal" ? fecharModal() : fecharFolha();
  if (e.key === "Tab") {
    const itens = $$("input,button,select,textarea", el).filter(
      (x) => x.offsetWidth && !x.disabled,
    );
    if (e.shiftKey && itens[0] === document.activeElement) {
      e.preventDefault();
      itens.at(-1).focus();
    } else if (!e.shiftKey && itens.at(-1) === document.activeElement) {
      e.preventDefault();
      itens[0].focus();
    }
  }
});
document.addEventListener(
  "click",
  (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (
      !b.matches(
        "#fConf,#eSalvar,#mSalvar,#fSalvar,#mDiv,#salvaLote,#pSalvarCfg,#kmMesSalvar,#calKmSalvar,#horasMesSalvar,#calHorasSalvar,[data-v]",
      )
    )
      return;
    const area = b.closest(".grupo,#modal,#folha");
    if (!area) return;
    for (const i of $$("input", area)) {
      if (!i.offsetWidth) continue;
      if (i.type === "number") {
        if (
          i.inputMode === "decimal" ||
          i.id === "dKm" ||
          i.id === "calKm" ||
          i.id === "kmMesInput"
        )
          i.step = "0.01";
        if (!["fSaldo", "fFat"].includes(i.id) && !i.hasAttribute("min"))
          i.min = "0";
        if (i.hasAttribute("data-rb")) i.min = "0";
      }
      if (i.type === "date") {
        i.required = true;
        i.max = hojeISO();
      }
      if (
        !i.checkValidity() ||
        (i.type === "number" &&
          i.value &&
          (!/^-?\d+(\.\d{1,2})?$/.test(i.value) ||
            !Number.isSafeInteger(Math.round(i.value * 100))))
      ) {
        e.stopImmediatePropagation();
        i.focus();
        toast("Confira o valor e use no máximo duas casas decimais.");
        return;
      }
    }
  },
  true,
);
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b || !CHAVE) return;
  const a = b.dataset;
  if ("sair" in a) {
    if (b.closest("#modal")) fecharModal();
    else fecharFolha();
  }
  if ("menu" in a)
    abrirFolha(
      `<h3>Mais opções</h3><div class="menuMobile">${SECOES_ATIVAS.map((x) => nav(x.id)).join("")}</div>`,
    );
  if (a.go) {
    fecharTudo();
    if (a.go === "hoje") UI.dia = hojeISO();
    irPara(a.go);
  }
  if (a.dia) navegarDia(a.dia);
  if (a.mes) {
    UI.cal = { nivel: "mes", ano: a.mes.slice(0, 4), mes: a.mes };
    irPara("calendario");
  }
  if (a.acionar) document.getElementById(a.acionar)?.click();
  if ("grade" in a) {
    const dia = $("#tela-calendario button[data-cal^='dia:']:not(:disabled)");
    dia?.focus();
    dia?.scrollIntoView({ block: "center" });
  }
  if ("mais" in a) folhaFontes();
  if ("nova" in a) formFonte();
  if ("fechar" in a) {
    fecharTudo();
    fecharDia();
  }
  if ("lote" in a) abrirLote();
  if ("retry" in a) atualizar();
  if (a.info) avisoSimples(a.titulo, esc(a.info));
  if (a.pago) pagarAviso(a.pago);
  if (a.f && !b.closest("#modal") && !b.onclick) {
    if (a.f === "bolo") folhaBolo();
    else if (a.f === "pix") folhaPix();
    else if (a.f === "contafixa") {
      fecharTudo();
      irPara("contas");
      formComp(null);
    } else {
      folhaValor(a.f);
      $("#vCustom").focus();
    }
  }
});
function virarDia() {
  if (hojeISO() === diaCorrente || emEdicao()) return;
  if (UI.dia === diaCorrente) UI.dia = hojeISO();
  diaCorrente = hojeISO();
  render();
}
async function atualizar() {
  virarDia();
  if (!sb || emEdicao()) return;
  await sincronizarEntrada();
  await carregarBancoPendentes();
  if (!emEdicao()) render();
}
async function iniciar() {
  $$(".brand").forEach(
    (el) =>
      (el.innerHTML =
        '<img src="icon-192.png?v=40.4" class="logo" alt="" width="42" height="42"><span>Finanças<br><em>na Estrada</em></span>'),
  );
  if ("serviceWorker" in navigator)
    navigator.serviceWorker
      .register("sw.js", { updateViaCache: "none" })
      .catch(() => toast("Modo offline indisponível"));
  if (DEMO) {
    sessao = {
      user: {
        id: "demo-" + perfilDemo,
        email: perfilDemo ? "teste@example.org" : DONO_EMAIL,
        user_metadata: {
          full_name: ["Rafael Silva", "Lucas Santos", "Ana Lima"][perfilDemo],
        },
      },
    };
  } else {
    await iniciarNuvem();
    if (!sb) {
      mostrarLogin();
      $("#btnLoginGoogle").disabled = true;
      $("#loginErro").textContent =
        "Reabra com internet para carregar o acesso.";
      return;
    }
    try {
      sessao = (await sb.auth.getSession()).data.session;
    } catch {}
    vincularLegado(sessao?.user.id || null);
    if (!sessao) {
      mostrarLogin();
      return;
    }
    sb.auth.onAuthStateChange((evt, s) => {
      if (evt === "SIGNED_OUT" || (s && s.user.id !== sessao.user.id))
        location.reload();
    });
  }
  CHAVE = LEGADO + "." + sessao.user.id;
  SECOES_ATIVAS = Object.keys(secoes)
    .filter((id) => id !== "dev" || souDono())
    .map((id) => ({ id }));
  carregar();
  migrarLegado();
  restaurarLugar();
  $("#fundoFolha").onclick = fecharFolha;
  $("#fundoModal").onclick = fecharModal;
  $("#btnRetentarNuvem").onclick = revisarConflito;
  $("#inputImport").onchange = (ev) => {
    const file = ev.target.files[0];
    if (!file) return;
    ev.target.value = "";
    confirmar(
      "Importar dados?",
      "O arquivo substituirá a cópia local. Na nuvem, os registros serão combinados. Exporte um backup antes de continuar.",
      "Importar",
      async () => {
        try {
          importarJSON(JSON.parse(await file.text()));
          UI.dia = hojeISO();
          irPara("hoje");
          toast("Dados importados");
        } catch {
          avisoSimples(
            "Arquivo inválido",
            "Confira se é uma exportação ou um backup do aplicativo.",
          );
        }
      },
    );
  };
  irPara(UI.secao);
  if (location.hash.startsWith("#setup="))
    confirmar(
      "Importar dados do link?",
      "Continue somente se você conhece a origem do backup.",
      "Importar",
      async () => {
        if (await aplicarLinkSetup()) irPara("hoje");
        else toast("Link inválido");
      },
    );
  if (sb) {
    if (!localStorage.getItem(CHAVE))
      mostrarAvisoNuvem("Buscando seus dados na nuvem…");
    atualizar();
    garantirPush();
  }
  let ultima = 0;
  function retomar() {
    virarDia();
    if (!document.hidden && Date.now() - ultima > 3000) {
      ultima = Date.now();
      atualizar();
      verificarVersaoApp();
    }
  }
  document.addEventListener("visibilitychange", retomar);
  for (const evento of ["focus", "pageshow"])
    window.addEventListener(evento, retomar);
  window.addEventListener("online", atualizar);
  setInterval(virarDia, 10000);
  verificarVersaoApp();
  setInterval(retomar, 300000);
}
document.addEventListener("DOMContentLoaded", () =>
  iniciar()
    .finally(() => $("#arranque")?.remove())
    .catch((e) => {
      console.error(e);
      avisoSimples(
        "Não foi possível abrir os dados",
        "A cópia local foi preservada. Reabra o aplicativo para tentar de novo.",
      );
    }),
);
