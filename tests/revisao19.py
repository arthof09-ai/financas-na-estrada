"""Revisão 19 · microinterações por cima do que existe, sem mexer no layout.

Jornada isolada no Chromium (sem rede). As capturas congelam cada efeito a
meio (--capturas), porque duram entre 200 e 340 ms.
"""
from datetime import datetime
from pathlib import Path
from shutil import which
from subprocess import check_output
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import re, sys

sys.dont_write_bytecode = True
sys.path.insert(0, "tests")
import medir19

mini = "--min" in sys.argv
CAPTURAS = "--capturas" in sys.argv
URL = "http://localhost:4029/"


def servir(r):
    if not r.request.url.startswith(URL):
        return r.abort()
    arq = Path(urlparse(r.request.url).path[1:] or "index.html")
    if not mini and str(arq) == "app.min.css":
        return r.fulfill(path="app.css")
    if not mini and str(arq) == "app.min.js":
        return r.fulfill(content_type="application/javascript", body=check_output(["node", "--input-type=module", "-e", "import {fontes} from './fontes.mjs';process.stdout.write(fontes())"]))
    return r.fulfill(path=arq) if arq.is_file() else r.abort()


def abrir(browser, **extra):
    p = browser.new_page(viewport={"width": 390, "height": 844}, service_workers="block", is_mobile=True, has_touch=True,
                         timezone_id="America/Recife", locale="pt-BR", **extra)
    p.set_default_timeout(5000)
    p.erros = []
    p.on("pageerror", lambda e: p.erros.append(e.stack))
    p.route("**/*", servir)
    p.clock.set_fixed_time(datetime.fromisoformat("2026-12-19T10:30:00-03:00"))
    p.add_init_script("window.__csp=[];document.addEventListener('securitypolicyviolation',e=>window.__csp.push(e.violatedDirective))")
    p.goto(URL)
    p.wait_for_selector(".hero")
    p.evaluate("""()=>{
      window.animando=(raiz)=>document.getAnimations().filter(a=>a.animationName&&(!raiz||a.effect.target.closest(raiz))).map(a=>a.animationName);
      window.pulsos=()=>$$('.pulso-copia').length+$$('.pulso-guardado').length;
      window.ret=el=>{const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round)};
    }""")
    return p


def calma(p, ms=450):
    p.wait_for_function("() => !navegando && !agendado")
    p.wait_for_timeout(ms)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which("chromium"))
    print("Revisão 19 ·", "minificado" if mini else "fontes")
    p = abrir(browser)
    ev = p.evaluate
    assert ev("REVISAO_APP===19")

    # ---------------- 1 · pulso ao guardar ----------------
    # Tudo no mesmo instante do clique: guardou, fechou a folha E pulsou.
    ev("folhaValor('uber')")
    calma(p)
    r = ev("""()=>{const n=S.lancamentos.length;$('#vCustom').value='37.41';const b=$('#fConf'),antes=ret(b);b.click();
      const c=$('.pulso-copia');return {novo:S.lancamentos.length-n,folha:!!$('#folha.aberto'),n:pulsos(),antes,
        copia:c&&{texto:c.textContent,id:c.id,inerte:c.inert,oculta:c.getAttribute('aria-hidden'),toque:getComputedStyle(c).pointerEvents,
        fixa:getComputedStyle(c).position,anim:getComputedStyle(c).animationName,x:[parseFloat(c.style.left),parseFloat(c.style.top),parseFloat(c.style.width),parseFloat(c.style.height)].map(Math.round)}}}""")
    assert r["novo"] == 1 and not r["folha"] and r["n"] == 1, r
    c = r["copia"]
    assert c["texto"] == "Confirmar" and c["id"] == "" and c["inerte"] and c["oculta"] == "true" and c["toque"] == "none" and c["fixa"] == "fixed" and c["anim"] == "pulso-copia", c
    assert c["x"] == r["antes"], (c["x"], r["antes"])
    calma(p)
    assert ev("pulsos()") == 0, "o pulso some sozinho"
    # Valor inválido: não guardou, não pulsa.
    ev("folhaValor('uber')")
    calma(p)
    assert ev("()=>{const n=S.lancamentos.length;$('#fConf').click();return [S.lancamentos.length-n,pulsos()]}") == [0, 0]
    # Repetido: perguntar não pulsa; "Lançar mesmo assim" guarda e pulsa.
    assert ev("()=>{$('#vCustom').value='37.41';$('#fConf').click();return [!!$('#modal.aberto'),pulsos()]}") == [True, 0]
    calma(p)
    assert ev("()=>{const n=S.lancamentos.length;$('#mConf').click();return [S.lancamentos.length-n,pulsos()]}") == [1, 1]
    calma(p)
    # Os outros "guardar": editar, conta, cartão, investimento, conta fixa,
    # fonte, categoria, meta, recordes, km e horas, configurações, banco, Pix.
    guardar = {
        "editar lançamento": ("irPara('lancamentos');$('#tela-lancamentos [data-lanc]').click()", "#eSalvar"),
        "conta": ("formConta(S.contas[0].id)", "#fSalvar"),
        "cartão": ("formCartao(S.cartoes[0].id)", "#fSalvar"),
        "conta nova": ("formConta(null);$('#fNome').value='Conta teste'", "#fSalvar"),
        "fonte nova": ("formFonte();$('#novaFonte').value='Fonte teste 19'", "#salvaFonte"),
        "vários ganhos": ("abrirLote();$('[data-lote-f]').value='11.23'", "#salvaLote"),
        "km do mês": ("irPara('metas');$('#kmMesInput').value='123'", "#kmMesSalvar"),
        "horas do mês": ("irPara('metas');$('#horasMesInput').value='45'", "#horasMesSalvar"),
        "configurações": ("irPara('perfil')", "#pSalvarCfg"),
        "identificador": ("irPara('perfil');$('#pPluggyId').value='abc';$('#pPluggyId').closest('details').hidden=false", "#pSalvarPluggy"),
        "movimentação do banco": ("irPara('lancamentos')", "[data-conf-tx]"),
    }
    for nome, (preparo, botao) in guardar.items():
        ev("()=>{fecharTudo();irPara('hoje')}")
        calma(p, 60)
        ev("() => {" + preparo + "}")
        calma(p, 300)
        # Botões dentro de um <details> fechado: abrir, como a pessoa faz.
        ev("s=>{for(let d=$(s);d=d?.parentElement?.closest('details');)d.open=true}", botao)
        n = ev("s=>{const b=$(s);if(!b)return 'sem botão';b.click();return pulsos()}", botao)
        assert n == 1, (nome, n)
        calma(p, 400)
        assert ev("pulsos()") == 0, nome
    # Apagar não é guardar; navegar, somar valores e interruptores não pulsam.
    ev("()=>{fecharTudo();irPara('lancamentos');$('#tela-lancamentos [data-lanc]').click();$('#eApagar').click()}")
    calma(p)
    assert ev("()=>{const n=S.lancamentos.length;$('#mConf').click();return [S.lancamentos.length-n,pulsos()]}") == [-1, 0]
    calma(p)
    for js in ["$('.barra-baixo [data-go=contas]').click()", "$('.barra-baixo [data-mais]').click()", "$('#folha [data-f=uber]').click()",
               "$('#chipsValor [data-v]').click()", "$('#folha .fechar').click()", "irPara('gastos')", "$('[data-gestao]').click()"]:
        assert ev("()=>{" + js + ";return pulsos()}") == 0, js
        calma(p, 60)
    print("OK · 1: o botão pulsa em cada guardar (lançamento, repetido, edição, conta, cartão, fonte, vários ganhos, km, horas, configurações, identificador, banco), no mesmo lugar e sem segurar a janela; valor inválido, apagar, navegar e interruptor não pulsam")

    # ---------------- 3 e 5 · troca de tela ----------------
    ev("()=>{fecharTudo();irPara('hoje')}")
    calma(p)
    r = ev("""()=>{$('.barra-baixo [data-go=contas]').click();const e=document.elementFromPoint(195,300);
      return {tela:UI.secao,pronta:$('#tela-contas').classList.contains('ativa')&&$('#tela-contas').children.length>2,classe:document.body.classList.contains('trocando'),
      filme:getComputedStyle(document.body,'::after').animationName,desfoque:getComputedStyle(document.body,'::after').backdropFilter,toque:getComputedStyle(document.body,'::after').pointerEvents,
      icone:getComputedStyle($('.barra-baixo [aria-current] svg')).animationName,revela:$$('#tela-contas .revelar').length,tocavel:!!e.closest('#tela-contas')}}""")
    assert r["tela"] == "contas" and r["pronta"] and r["classe"] and r["filme"] == "sumir" and "blur" in r["desfoque"] and r["toque"] == "none", r
    assert r["icone"] == "focar-icone" and 1 <= r["revela"] <= 6 and r["tocavel"], r
    duracoes = ev("document.getAnimations().filter(a=>a.animationName).map(a=>[a.animationName,a.effect.getTiming().duration])")
    assert duracoes and max(d for _, d in duracoes) <= 340, duracoes
    calma(p)
    assert ev("()=>[document.body.classList.contains('trocando'),$$('.revelar').length,animando().length]") == [False, 0, 0]
    # Troca rápida: a segunda tela aparece logo e os efeitos não se acumulam.
    assert ev("()=>{irPara('metas');irPara('gastos');irPara('perfil');return [UI.secao,$$('section.tela.ativa').length]}") == ["perfil", 1]
    calma(p)
    assert ev("()=>[document.body.classList.contains('trocando'),$$('.revelar').length]") == [False, 0]
    print("OK · 3: desfoque curto ao trocar de tela e no ícone do menu, com a tela nova pronta e tocável no mesmo instante; some em 200 ms")

    # ---------------- 5 · máscara em janelas e avisos ----------------
    assert ev("()=>{fecharTudo();formConta(null);return getComputedStyle($('#modal')).animationName}") == "revelar"
    calma(p)
    assert ev("()=>{const s=getComputedStyle($('#modal'));return [s.maskImage,s.boxShadow!=='none',animando('#modal').length]}") == ["none", True, 0], "a máscara não fica"
    ev("fecharTudo()")
    assert ev("()=>{toast('Aviso de teste');return getComputedStyle($('#toast')).animationName}") == "revelar"
    assert ev("()=>{const a=$('#avisoNuvem');a.hidden=false;const n=getComputedStyle(a).animationName;a.hidden=true;return n}") == "revelar"
    print("OK · 5: cartões da tela nova, janelas e avisos entram por máscara de 200 ms, que não fica depois")

    # ---------------- 6 · fundo escurecido em toda janela ----------------
    janelas = ["folhaFontes()", "folhaValor('uber')", "folhaBolo()", "folhaPix()", "abrirLote()", "$('[data-menu]').click()", "$('#avisos').click()",
               "formConta(null)", "formCartao(null)", "formInv(null)", "formComp(null)", "formFonte()", "confirmar('T','x','Ok',()=>{})",
               "avisoSimples('T','x')", "guiaPerfil('icone')", "fecharDia()"]
    for js in janelas:
        r = ev("()=>{fecharTudo();" + js + """;const f=$('#modal.aberto')?$('#fundoModal'):$('#fundoFolha');const s=getComputedStyle(f),r=f.getBoundingClientRect();
          return [f.classList.contains('aberto'),s.display,s.backgroundColor,Math.round(r.width),Math.round(r.height),document.elementFromPoint(3,3)===f]}""")
        assert r == [True, "block", "rgba(8, 44, 40, 0.48)", 390, 844, True], (js, r)
        calma(p, 30)
    fonte = "".join(Path(f + ".js").read_text() for f in ["app", "carteira", "sync", "painel", "gastos", "inicio", "movimento"])
    assert len(re.findall(r'classList\.add\("aberto"\)', fonte)) == 4, "só abrirModal e abrirFolha abrem janelas, cada uma com o seu fundo"
    assert not re.search(r"showModal\(|<dialog|\bpopover\b|window\.(alert|confirm|prompt)\(", fonte)
    print(f"OK · 6: as {len(janelas)} janelas abertas têm o mesmo fundo escurecido; não há outra forma de abrir janela no aplicativo")

    # ---------------- 7 · o frequente abre direto ----------------
    ev("()=>{fecharTudo();irPara('hoje')}")
    calma(p)
    pix = ev("()=>{const x={id:'px19',data:hojeISO(),hora:'09:00',valor:60,restante:60,nota:'t'};S.pix.push(x);return x.id}")
    frequentes = ["$('.barra-baixo [data-mais]').click()", "$('#folha [data-f=uber]').click()", "folhaBolo()", "folhaPix()", "abrirLote()",
                  "$('[data-menu]').click()", "$('#avisos').click()", "editarLancamento(S.lancamentos.find(l=>l.fonte==='uber').id)",
                  f"classificarPix('{pix}')", f"dividirPix('{pix}')", "confirmar('Lançamento parecido','x','Lançar mesmo assim',()=>{})"]
    for js in frequentes:
        r = ev("()=>{" + js + """;const j=$('#modal.aberto')||$('#folha.aberto');const s=getComputedStyle(j);
          return [!!j,s.animationName,s.opacity,s.transitionDuration,animando('#folha,#modal').length]}""")
        assert r == [True, "none", "1", "0s", 0], (js, r)
        calma(p, 30)
        if js.startswith(("folhaBolo", "abrirLote", "editar", "dividir", "confirmar", "folhaPix")):
            ev("fecharTudo()")
            calma(p, 30)
    ev("()=>{fecharTudo();irPara('hoje')}")
    calma(p)
    assert ev("()=>{$('[aria-label=\"Dia anterior\"]').click();return [UI.dia,document.body.classList.contains('trocando'),animando('main').length]}") == ["2026-12-18", False, 0]
    print(f"OK · 7: {len(frequentes)} ações frequentes e a troca de dia abrem prontas no primeiro quadro, sem efeito de entrada")

    # ---------------- 4 · assentamento elástico no fim da lista ----------------
    ev("""()=>{window.__ass=[];new MutationObserver(ms=>ms.forEach(m=>{const e=m.target;if(e.classList?.contains('assentar'))__ass.push([e.tagName,animando('.assentar').join(),getComputedStyle(e).animationName,document.documentElement.scrollHeight])}))
      .observe(document.body,{subtree:true,attributes:true,attributeFilter:['class']});irPara('lancamentos')}""")
    calma(p)
    alto = ev("document.documentElement.scrollHeight")
    ev("window.scrollTo(0,1e6)")
    calma(p)
    assert ev("__ass.length") == 0, "rolagem feita pelo código não assenta"
    ev("window.scrollTo(0,0)")
    calma(p)
    p.mouse.move(195, 400)
    for _ in range(14):
        p.mouse.wheel(0, 400)
        p.wait_for_timeout(40)
    calma(p, 60)
    a = ev("__ass")
    assert len({x[0] for x in a}) == 1 and a[0][2] == "assentar" and all(x[3] == alto for x in a), (a, alto)
    calma(p)
    assert ev("$$('.assentar').length") == 0 and ev("document.documentElement.scrollHeight") == alto
    n = ev("__ass.length")
    p.mouse.wheel(0, 200)
    calma(p)
    assert ev("__ass.length") == n, "uma vez por chegada"
    print("OK · 4: ao chegar ao fim da lista rolando, o último bloco assenta uma vez; a altura da página não muda e a rolagem do código não dispara")

    # ---------------- 38 · o OK do teclado no valor não salta para a nota ----------------
    # As duas metades: a dica "done" (sem ela o Chrome de Android avança o foco
    # sozinho e a página nem recebe a tecla) e o Enter que larga o campo.
    for nome, preparo, valor, nota in [
        ("lançar Uber", "folhaValor('uber')", "#vCustom", "#vNota"), ("lançar gasto", "folhaValor('gasto')", "#vCustom", "#vNota"),
        ("tirar do dia", "folhaValor('ajuste')", "#vCustom", "#vNota"), ("Pix recebido", "folhaPix()", "#pValor", "#pNota"),
        ("editar", "editarLancamento(S.lancamentos.find(l=>l.fonte==='uber').id)", "#eValor", "#eNota")]:
        ev("()=>{fecharTudo();irPara('hoje');" + preparo + "}")
        calma(p, 60)
        assert ev("s=>$(s).enterKeyHint", valor) == "done", nome
        p.locator(valor).tap()
        p.locator(valor).fill("63.20")
        n = ev("S.lancamentos.length")
        assert ev("document.activeElement.id") == valor[1:]
        p.keyboard.press("Enter")
        r = ev("([v,n])=>[document.activeElement===document.body,!!$('.aberto'),$(v).value,document.activeElement===$(n),S.lancamentos.length]", [valor, nota])
        assert r == [True, True, "63.20", False, n], (nome, r)
        # A nota só com toque de propósito, e escreve-se nela normalmente.
        p.locator(nota).tap()
        assert ev("document.activeElement.id") == nota[1:], nome
        p.keyboard.type("de propósito")
        assert ev("s=>$(s).value", nota).endswith("de propósito")
    # Todo formulário com nota tem a dica no valor: um novo sem ela falha aqui.
    com_nota = []
    for f in ["app.js", "painel.js", "gastos.js", "sync.js", "carteira.js"]:
        codigo = Path(f).read_text()
        for m in re.finditer(r'id="(\w*Nota)"', codigo):
            inicio = max(codigo.rfind("abrirModal(", 0, m.start()), codigo.rfind("abrirFolha(", 0, m.start()))
            assert 'enterkeyhint="done"' in codigo[inicio:m.start()], m[1]
            com_nota.append(m[1])
    assert sorted(com_nota) == ["eNota", "pNota", "vNota"], com_nota
    ev("fecharTudo()")
    print("OK · 38: em lançar, tirar do dia, Pix e editar, o OK no valor fecha o teclado, fica no formulário e guarda o valor escrito; a nota só com toque")
    assert ev("window.__csp") == [] and not p.erros, (ev("window.__csp"), p.erros)
    p.close()

    # ---------------- menos movimento ----------------
    p = abrir(browser, reduced_motion="reduce")
    ev = p.evaluate
    r = ev("""()=>{folhaValor('uber');$('#vCustom').value='41.17';const n=S.lancamentos.length;$('#fConf').click();const a=[S.lancamentos.length-n,pulsos()];
      irPara('contas');a.push(document.body.classList.contains('trocando'));formConta(null);a.push(getComputedStyle($('#modal')).animationName,document.getAnimations().filter(x=>x.animationName).length);return a}""")
    assert r == [1, 0, False, "none", 0], r
    assert not p.erros
    p.close()
    print("OK · quem pede menos movimento no telefone não vê nenhum efeito, e tudo guarda e abre igual")

    # ---------------- 10 · régua dos 400 ms (no ficheiro entregue) ----------------
    if mini:
        medir19.TOQUES = [t for t in medir19.TOQUES if t[0] in (
            "Abrir + (novo lançamento)", "Escolher a fonte Uber", "Confirmar o lançamento", "Dia anterior", "Extrato", "Contas", "Mais (menu)", "Editar um lançamento")]
        t = medir19.tempos(browser, repeticoes=3)
        assert all(v and v[0] < 400 for v in t.values()), t
        print("OK · 10: resposta do toque à pintura, processador 6× mais lento: " + " · ".join(f"{k} {v[0]} ms" for k, v in t.items()))

    # ---------------- capturas: efeitos congelados a meio ----------------
    if CAPTURAS:
        p = abrir(browser, device_scale_factor=2)
        ev = p.evaluate
        congelar = "t=>document.getAnimations().forEach(a=>{a.pause();a.currentTime=t})"
        def foto(nome, js, t, **k):
            ev("()=>{window.__st=window.setTimeout;window.setTimeout=()=>0;" + js + "}")
            ev(congelar, t)
            p.wait_for_timeout(120)
            p.screenshot(path=f"docs/revisao19/{nome}.png", **k)
            ev("()=>{window.setTimeout=window.__st;document.getAnimations().forEach(a=>a.finish());document.body.classList.remove('trocando');$$('.revelar').forEach(e=>e.classList.remove('revelar'));$$('.pulso-copia').forEach(e=>e.remove())}")
            calma(p)
        foto("troca-de-tela-inicio", "irPara('contas')", 30)
        foto("troca-de-tela-meio", "irPara('hoje')", 100)
        ev("()=>folhaValor('uber')")
        calma(p)
        ev("$('#vCustom').value='52.30'")
        p.screenshot(path="docs/revisao19/guardar-antes.png")
        foto("guardar-pulso", "$('#fConf').click()", 205)
        foto("janela-mascara", "formConta(null)", 60)
        p.close()
        print("OK · capturas em docs/revisao19/")
    browser.close()
