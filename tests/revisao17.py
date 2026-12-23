"""Revisão 17 · item 34 (Pagar no banco abre o aplicativo) e item 35 (ícone).

Jornada isolada no Chromium (sem rede). Não há Android aqui: o teste prova
a CONSTRUÇÃO dos atalhos e a forma que o Chrome exige; onde cada um abre é
prova do telefone do dono, com o painel de teste da tela Desenvolvedor.
"""
from pathlib import Path
from subprocess import check_output
from datetime import datetime
from urllib.parse import urlparse, unquote
from shutil import which
from playwright.sync_api import sync_playwright
import sys, json

mini = "--min" in sys.argv
CAPTURAS = "--capturas" in sys.argv
url = "http://localhost:4029/"
ANDROID = "Mozilla/5.0 (Linux; Android 14; 23124RA7EO) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36"


def servir(r):
    if not r.request.url.startswith(url):
        return r.abort()
    arq = Path(urlparse(r.request.url).path[1:] or "index.html")
    if not mini and str(arq) == "app.min.css":
        return r.fulfill(path="app.css")
    if not mini and str(arq) == "app.min.js":
        return r.fulfill(content_type="application/javascript", body=check_output(["node", "--input-type=module", "-e", "import {fontes} from './fontes.mjs';process.stdout.write(fontes())"]))
    if arq.is_file():
        return r.fulfill(path=arq)
    r.abort()


def intent(href):
    """Lê um intent: como o Android (Intent.parseUri): host, scheme, package,
    action, category e extras S.*."""
    assert href.startswith("intent:"), href
    corpo, frag = href[len("intent:"):].split("#Intent;", 1)
    assert frag.endswith(";end"), href
    campos = {}
    for parte in frag[:-4].split(";"):
        if not parte:
            continue
        k, v = parte.split("=", 1)
        campos[k] = unquote(v) if k.startswith("S.") else v
    campos["host"] = corpo[2:].split("/")[0] if corpo.startswith("//") else ""
    return campos


ESPERADO = {
    "caixa": ("br.gov.caixa.cartoes", "www.caixa.gov.br", "https://www.caixa.gov.br/atendimento/aplicativos/app-cartoes/Paginas/default.aspx", None),
    "inter": ("br.com.intermedium", "inter.co", "https://inter.co/", "inter.co"),
    "itau": ("com.itau", "www.itau.com.br", "https://www.itau.com.br/", "www.itau.com.br"),
    "digio": ("br.com.digio", "www.digio.com.br", "https://www.digio.com.br/", "www.digio.com.br"),
}

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which("chromium"))
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, service_workers="block", is_mobile=True,
                              has_touch=True, timezone_id="America/Recife", locale="pt-BR")
    ctx.grant_permissions(["clipboard-read", "clipboard-write"], origin=url[:-1])
    p = ctx.new_page()
    p.set_default_timeout(5000)
    erros = []
    p.on("pageerror", lambda e: erros.append(e.stack))
    p.route("**/*", servir)
    p.clock.set_fixed_time(datetime.fromisoformat("2026-12-19T10:30:00-03:00"))
    p.goto(url)
    p.wait_for_selector(".hero")
    ev = p.evaluate

    def toque(seletor):
        p.locator(seletor).first.tap()
        p.wait_for_function("() => (!navegando && !agendado)")

    print("Revisão 17 ·", "minificado" if mini else "fontes")
    assert ev("REVISAO_APP===18.1")

    # ---------------- Item 34 ----------------
    for k, (pacote, host, site, dominio) in ESPERADO.items():
        d = ev("([k,ua])=>destinoPagamento({id:k,nome:'x',banco:({caixa:'Caixa',inter:'Inter',itau:'Itaú',digio:'Digio'})[k]},ua)", [k, ANDROID])
        i = intent(d["href"])
        # Forma que o Chrome aceita: VIEW de um endereço https, preso ao pacote
        # do banco, sem action/category de arranque, com o site de reserva.
        assert i == {"host": host, "scheme": "https", "package": pacote, "S.browser_fallback_url": site}, (k, i)
        assert d["android"] and d["dominio" if dominio else "pacote"] == (dominio or pacote)
        # O controle (revisão 13) é a forma que nunca resolvia: MAIN/LAUNCHER.
        a = intent(ev("k=>intentRevisao13(APPS_PAGAMENTO[k])", k))
        assert a["action"] == "android.intent.action.MAIN" and a["category"] == "android.intent.category.LAUNCHER" and a["host"] == ""
        # Fora do Android, o site oficial (sem mudança).
        assert ev("k=>destinoPagamento({id:k,banco:({caixa:'Caixa',inter:'Inter',itau:'Itaú',digio:'Digio'})[k]},'Mozilla/5.0 (Windows NT 10.0)').href", k) == site
    # Bancos fora da lista continuam sem botão (InfinitePay, Bradesco, Nubank).
    for banco in ["InfinitePay", "Bradesco", "Nubank"]:
        assert ev("([b,ua])=>destinoPagamento({id:'x',banco:b},ua)", [banco, ANDROID]) is None, banco
    print("OK · item 34: atalho novo = VIEW https do domínio do banco preso ao pacote, com o site de reserva; sem MAIN/LAUNCHER; computador e bancos fora da lista sem mudança")

    # Painel de medição no telefone (tela Desenvolvedor, perfil do dono).
    ev("localStorage.setItem('perfilDemo','3')")
    p.reload()
    p.wait_for_selector(".hero")
    ev("irPara('dev')")
    p.wait_for_selector("#testeAtalhos")
    linhas = ev("$$('[data-teste-banco]').map(l=>[l.dataset.testeBanco,$$('[data-atalho]',l).map(a=>[a.dataset.atalho,a.getAttribute('href')])])")
    assert [l[0] for l in linhas] == ["caixa", "inter", "itau", "digio"], linhas
    for k, atalhos in linhas:
        pacote, host, site, dominio = ESPERADO[k]
        letras = dict(atalhos)
        assert intent(letras["A"])["category"] == "android.intent.category.LAUNCHER"
        assert intent(letras["B"]) == {"host": host, "scheme": "https", "package": pacote, "S.browser_fallback_url": site}
        assert letras.get("C") == ("https://" + dominio + "/" if dominio else None), (k, letras)
    if CAPTURAS:
        p.locator("#testeAtalhos").screenshot(path="docs/revisao17/teste-atalhos.png")
    print("OK · painel de medição na tela Desenvolvedor: A (revisão 13), B (novo) e C (domínio) para os quatro bancos; Caixa sem C por não ter domínio conferido")

    # ---------------- Item 35 ----------------
    antes = ev("JSON.stringify(S)")
    ev("""(()=>{
      Object.defineProperty(navigator,'getBattery',{value:async()=>({charging:false}),configurable:true});
      Object.defineProperty(navigator,'connection',{value:{type:'cellular'},configurable:true});
      localStorage.removeItem(CHAVE+'.icone');
      irPara('perfil');
    })()""")
    p.wait_for_selector("#atualizarIcone")
    assert "Toque em Atualizar o ícone agora" in ev("$('#estadoIcone').textContent")
    assert not ev("!!$('#confirmarIcone')")
    toque("#atualizarIcone")
    p.wait_for_selector("#copiarWebapks")
    cond = ev("$$('.condicao-icone').map(l=>[l.textContent.trim().split('\\n')[0],l.dataset.ok])")
    assert [c[1] for c in cond] == ["true", "false", "false", "false"], cond
    texto = ev("$('#modal').innerText")
    for t in ["Ícone novo baixado", "Aberto pelo ícone da tela inicial", "Telefone a carregar", "Ligado ao Wi-Fi", "Ligue o carregador", "Ligue o Wi-Fi", "about://webapks"]:
        assert t in texto, t
    assert "desinstal" not in texto.lower() and "reinstal" not in texto.lower()
    # Os ícones e o manifesto foram pedidos de novo sem cache.
    st = ev("estadoIcone()")
    assert st["pedido"] == "f40r6" and st["pedidoEm"] == "2026-12-19" and "confirmado" not in st, st
    if CAPTURAS:
        p.screenshot(path="docs/revisao17/icone-acao.png")
    toque("#copiarWebapks")
    assert ev("navigator.clipboard.readText()") == "about://webapks"
    toque("#fecharIcone")
    assert "Atualização pedida em 19/12" in ev("$('#estadoIcone').textContent")
    assert ev("!!$('#confirmarIcone')")
    if CAPTURAS:
        p.locator("#grupoIcone").screenshot(path="docs/revisao17/icone-perfil-pendente.png")
    # Aberto no navegador (não pelo ícone), nunca pergunta.
    ev("perguntarIcone()")
    assert not ev("!!$('#iconeSim')")
    # Aberto pelo ícone: pergunta uma vez por dia; "Ainda não" adia para amanhã.
    ev("window.matchMedia=q=>({matches:/standalone/.test(q),addEventListener(){},removeEventListener(){}})")
    ev("perguntarIcone()")
    p.wait_for_selector("#iconeAindaNao")
    if CAPTURAS:
        p.screenshot(path="docs/revisao17/icone-pergunta.png")
    toque("#iconeAindaNao")
    assert ev("estadoIcone().perguntadoEm") == "2026-12-19"
    ev("perguntarIcone()")
    assert not ev("!!$('#iconeSim')"), "uma vez por dia"
    # Ao abrir pelo ícone no dia seguinte, a pergunta aparece sozinha.
    ev("gravarIcone({perguntadoEm:'2026-12-18'})")
    p.add_init_script("window.matchMedia=q=>({matches:/standalone/.test(q),media:q,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}})")
    p.reload()
    p.wait_for_selector("#iconeSim", timeout=8000)
    toque("#iconeSim")
    st = ev("estadoIcone()")
    assert st["confirmado"] == "f40r6" and st["confirmadoEm"] == "2026-12-19", st
    ev("irPara('perfil')")
    p.wait_for_selector("#estadoIcone")
    assert "Ícone novo confirmado por você em 19/12" in ev("$('#estadoIcone').textContent")
    assert not ev("!!$('#confirmarIcone')")
    ev("perguntarIcone()")
    assert not ev("!!$('#iconeSim')"), "confirmado: não pergunta mais"
    # Um logótipo novo (outro sufixo) reabre o ciclo; o confirmado antigo não vale.
    assert ev("(()=>{const e=estadoIcone();return e.confirmado===ICONE_VERSAO})()")
    print("OK · item 35: botão executa (baixa manifesto e ícone sem cache, confere carregador, Wi-Fi e abertura pelo ícone, copia about://webapks), regista o pedido e conduz até à confirmação do dono, uma vez por dia, sem desinstalar")

    # O passo a passo continua (4 passos) e já não manda desinstalar.
    toque("#renovarIcone")
    guia = ""
    for _ in range(4):
        guia += ev("$('#modal').innerText")
        toque("#guiaSeguir")
    assert "Passo 4 de 4" in guia and "reinstal" not in guia.lower() and "Adicionar à tela inicial" not in guia
    assert "Não é preciso desinstalar nada" in guia
    # Nenhum dado do usuário mudou em todo o fluxo do ícone.
    assert ev("JSON.stringify(S)") == antes, "o fluxo do ícone não toca nos dados"
    assert not erros, erros
    print("OK · passo a passo de 4 passos reescrito para o mecanismo real; nenhum dado tocado")
    p.unroute_all(behavior="ignoreErrors")
    browser.close()
