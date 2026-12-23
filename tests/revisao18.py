"""Revisão 18 · item 37 (Uber/99 fora dos seletores de criação e edição) e
item 36 (botão "Entrar com Google" com o G oficial e o padrão de marca).

Jornada isolada no Chromium, sem rede. Na parte do item 36 (18.1), o botão
usa o ficheiro oficial do G em assets/google-g.svg; sem ele (404), fica só o
texto.
"""
from pathlib import Path
from subprocess import check_output
from datetime import datetime
from urllib.parse import urlparse, urlsplit
from shutil import which
from playwright.sync_api import sync_playwright
import sys
from hashlib import sha256

mini = "--min" in sys.argv
CAPTURAS = "--capturas" in sys.argv
DEMO = "http://localhost:4029/"
ORIGEM = "https://arthof09-ai.github.io/financas-na-estrada/"
SDK_FALSO = """window.__oauth=[];window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){},
  async signInWithOAuth(o){window.__oauth.push(o.provider);return {error:null}}},from(){throw new Error('sem sessão')}})};"""


def fontes():
    return check_output(["node", "--input-type=module", "-e", "import {fontes} from './fontes.mjs';process.stdout.write(fontes())"])


def rota(base, com_g):
    def servir(r):
        u = r.request.url
        if u.startswith("https://jlnsyyvrnnqwafrsyyob.supabase.co/auth/v1/settings"):
            return r.fulfill(content_type="application/json", headers={"access-control-allow-origin": "*"},
                             body='{"external":{"google":true,"apple":false}}')
        if not u.startswith(base):
            return r.abort()
        arq = Path(urlsplit(u[len(base):]).path or "index.html")
        if str(arq) == "assets/google-g.svg" and not com_g:
            return r.fulfill(status=404, body="")
        if str(arq) == "assets/supabase.min.js":
            return r.fulfill(content_type="application/javascript", body=SDK_FALSO)
        if not mini and str(arq) == "app.min.js":
            return r.fulfill(content_type="application/javascript", body=fontes())
        if not mini and str(arq) == "app.min.css":
            return r.fulfill(path="app.css")
        if arq.is_file():
            return r.fulfill(path=arq)
        r.abort()
    return servir


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which("chromium"))
    print("Revisão 18.1 ·", "minificado" if mini else "fontes")

    # ---------------- Item 37 ----------------
    p = browser.new_page(viewport={"width": 390, "height": 844}, service_workers="block", is_mobile=True,
                         has_touch=True, timezone_id="America/Recife", locale="pt-BR")
    p.set_default_timeout(5000)
    erros = []
    p.on("pageerror", lambda e: erros.append(e.stack))
    p.route("**/*", rota(DEMO, False))
    p.clock.set_fixed_time(datetime.fromisoformat("2026-12-19T10:30:00-03:00"))
    p.goto(DEMO)
    p.wait_for_selector(".hero")
    ev = p.evaluate
    assert ev("REVISAO_APP===18.1")
    # Histórico com lançamentos antigos Uber/99 (importados da folha) e novos.
    ev("""(()=>{
      S.lancamentos.push(
        {id:'velho1',data:'2025-08-12',valor:150,fonte:'uber99',estado:'confirmado'},
        {id:'velho2',data:'2025-08-13',valor:90,fonte:'uber99',estado:'confirmado'},
        {id:'novo1',data:hojeISO(),valor:40,fonte:'uber',estado:'confirmado'},
        {id:'aj-velho',data:hojeISO(),valor:10,fonte:'ajuste',deFonte:'uber99',estado:'confirmado'},
        {id:'aj-novo',data:hojeISO(),valor:5,fonte:'ajuste',deFonte:'uber',estado:'confirmado'});
      S.pix.push({id:'px1',data:hojeISO(),hora:'09:00',valor:60,restante:60,nota:'teste'});
      guardar();render();
    })()""")
    assert "uber99" in ev("catalogo()"), "o legado continua no catálogo (leitura do passado)"
    assert "uber99" not in ev("fontesNovas()")

    def opcoes(sel):
        return ev(f"$$('{sel} option').map(o=>o.value).filter(Boolean)")

    # "Tirar do dia" (o seletor da foto do dono).
    ev("folhaValor('ajuste')")
    p.wait_for_selector("#vDeFonte")
    assert "uber99" not in opcoes("#vDeFonte") and "Uber/99" not in ev("$('#vDeFonte').textContent"), opcoes("#vDeFonte")
    assert {"uber", "f99"} <= set(opcoes("#vDeFonte"))
    if CAPTURAS:
        p.screenshot(path="docs/revisao18/tirar-de-onde.png")
    ev("fecharFolha()")
    # Editar um ajuste novo: sem Uber/99. Editar um ajuste antigo que já é
    # Uber/99: o valor atual fica, marcado como legado, e não se perde ao guardar.
    ev("editarLancamento('aj-novo')")
    p.wait_for_selector("#eDeFonte")
    assert "uber99" not in opcoes("#eDeFonte")
    ev("fecharModal()")
    ev("editarLancamento('aj-velho')")
    p.wait_for_selector("#eDeFonte")
    assert ev("$('#eDeFonte').value") == "uber99"
    assert "Uber/99 (antes da separação)" in ev("$('#eDeFonte option[value=uber99]').textContent")
    ev("fecharModal()")
    # Editar um lançamento novo (Uber): o seletor de fonte não oferece Uber/99.
    ev("editarLancamento('novo1')")
    p.wait_for_selector("#eFonte")
    assert "uber99" not in opcoes("#eFonte") and ev("$('#eFonte').value") == "uber"
    ev("fecharModal()")
    # Editar um lançamento antigo Uber/99: mantém-se, e pode passar a Uber ou 99.
    ev("editarLancamento('velho1')")
    p.wait_for_selector("#eFonte")
    assert ev("$('#eFonte').value") == "uber99" and {"uber", "f99"} <= set(opcoes("#eFonte"))
    ev("fecharModal()")
    # Classificar e dividir Pix: sem Uber/99.
    ev("classificarPix('px1')")
    p.wait_for_selector("#modal .grade-fontes")
    assert "uber99" not in ev("$$('#modal [data-f]').map(b=>b.dataset.f)")
    ev("fecharModal()")
    ev("dividirPix('px1')")
    p.wait_for_selector("#modal [data-parte]")
    assert "uber99" not in ev("$$('#modal [data-parte]').map(i=>i.dataset.parte)")
    ev("fecharModal()")
    # Extrato do banco: a fonte sugerida nunca é o legado.
    assert "uber99" not in ev("fontesBanco()")
    assert ev("fontePadraoTx({fonte_sugerida:'uber99',banco:'Inter',tipo:'CREDIT'})") == "outros"
    assert ev("fontePadraoTx({fonte_sugerida:'uber',banco:'Inter',tipo:'CREDIT'})") == "uber"
    print("OK · item 37: Tirar de onde, editar ajuste e lançamento, classificar e dividir Pix e extrato do banco sem Uber/99 para lançamentos novos; num lançamento antigo Uber/99 o valor atual fica, marcado como legado")

    # O passado continua a ler-se: lançamentos, filtro do histórico e recordes.
    ev("irPara('lancamentos')")
    p.wait_for_selector("#fFonte")
    assert "uber99" in opcoes("#fFonte"), "o filtro do histórico continua a achar Uber/99"
    ev("UI.filtro={...(UI.filtro||{}),fonte:'uber99'};render()")
    assert ev("S.lancamentos.filter(l=>l.fonte==='uber99').length") == 2
    ev("irPara('recordes')")
    p.wait_for_timeout(200)
    assert "Uber/99 (antes da separação)" in ev("$('#tela-recordes').innerText")
    assert not erros, erros
    p.close()
    print("OK · passado intacto: os lançamentos Uber/99 continuam no estado, no filtro do histórico e nos recordes, com o rótulo (antes da separação)")

    # ---------------- Item 36 ----------------
    # 18.1: o ficheiro oficial do G (fornecido pelo coordenador, do CDN do
    # Google), gravado sem alterações, no cache do service worker e na
    # cópia da demonstração.
    g_svg = Path("assets/google-g.svg").read_text()
    assert sha256(g_svg.encode()).hexdigest() == "cbe9772630b9b72daf7c14eab28c6c86f88e07da9cb08487544e022e385ede1f"
    assert "Copyright (c) 2016 Google Inc." in g_svg
    for cor in ["#4285F4", "#34A853", "#FBBC05", "#EA4335"]:
        assert cor in g_svg, cor
    assert '"./assets/google-g.svg"' in Path("worker.js").read_text()
    assert '"google-g.svg"' in Path("build.mjs").read_text()
    for com_g in [False, True]:
        p = browser.new_page(viewport={"width": 390, "height": 844}, service_workers="block", is_mobile=True,
                             has_touch=True, locale="pt-BR")
        erros = []
        p.on("pageerror", lambda e: erros.append(e.stack))
        p.route("**/*", rota(ORIGEM, com_g))
        p.add_init_script("window.__csp=[];document.addEventListener('securitypolicyviolation',e=>window.__csp.push(e.violatedDirective))")
        p.goto(ORIGEM)
        p.wait_for_selector("#telaLogin:not([hidden])")
        p.wait_for_timeout(400)
        ev = p.evaluate
        b = p.locator("#btnLoginGoogle")
        assert b.inner_text().strip() == "Entrar com Google"
        estilo = ev("(()=>{const s=getComputedStyle($('#btnLoginGoogle'));return [s.backgroundColor,s.color,s.borderTopColor,s.borderTopWidth,s.columnGap]})()")
        assert estilo == ["rgb(255, 255, 255)", "rgb(31, 31, 31)", "rgb(116, 119, 117)", "1px", "10px"], estilo
        g = p.locator("#btnLoginGoogle .marca-google")
        assert ev("$('#btnLoginGoogle .marca-google').getAttribute('src')") == "assets/google-g.svg"
        assert ev("$('#btnLoginGoogle').firstElementChild.classList.contains('marca-google')"), "o G vem antes do texto"
        if com_g:
            assert g.is_visible()
            caixa, texto = g.bounding_box(), p.locator("#btnLoginGoogle span").bounding_box()
            assert round(caixa["width"]) == 20 and round(caixa["height"]) == 20, caixa
            assert abs((texto["x"] - (caixa["x"] + caixa["width"])) - 10) < 1, "10px entre o G e o texto"
            assert abs((caixa["y"] + caixa["height"] / 2) - (texto["y"] + texto["height"] / 2)) < 2, "alinhados ao centro"
            # O G real carregou (imagem com tamanho natural) e é o ficheiro oficial.
            assert ev("$('#btnLoginGoogle .marca-google').naturalWidth") > 0
            if CAPTURAS:
                p.locator(".login-caixa").screenshot(path="docs/revisao18-1/botao-google.png")
                p.screenshot(path="docs/revisao18-1/entrada-telefone.png")
        else:
            assert not g.is_visible(), "sem o ficheiro, nada de imagem quebrada"
        assert b.bounding_box()["height"] >= 48
        b.tap()
        p.wait_for_function("() => (__oauth.length===1)")
        assert ev("__oauth[0]") == "google"
        assert ev("window.__csp") == [] and not erros, (ev("window.__csp"), erros)
        p.close()
    print("OK · item 36 (18.1): G oficial carregado e conferido; botão no tema claro oficial (fundo branco, contorno 1px #747775, texto #1F1F1F, 10px entre G e texto), G de 20px antes do texto e alinhado; sem o ficheiro, só o texto; continua a chamar o Google; sem violação da CSP")
    browser.close()
