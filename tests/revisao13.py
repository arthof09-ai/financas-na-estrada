"""Jornada isolada no Chromium. Nenhuma requisição sai do navegador."""
from pathlib import Path
from subprocess import check_output
from datetime import datetime
from urllib.parse import urlparse
from shutil import which
from playwright.sync_api import sync_playwright
import sys, math, itertools

mini = "--min" in sys.argv
url = "http://localhost:4029/"
def servir(r):
    if not r.request.url.startswith(url):
        return r.abort()
    arq = Path(urlparse(r.request.url).path[1:] or 'index.html')
    if not mini and str(arq)=="app.min.css":
        return r.fulfill(path="app.css")
    if not mini and str(arq)=="app.min.js":
        return r.fulfill(content_type="application/javascript",body=check_output(["node","--input-type=module","-e","import {fontes} from './fontes.mjs';process.stdout.write(fontes())"]))
    if arq.is_file():
        return r.fulfill(path=arq)
    r.abort()

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=which("chromium"))
    p=browser.new_page(viewport={"width":320,"height":740},service_workers="block",is_mobile=True,
                       has_touch=True,timezone_id="America/Recife",locale="pt-BR")
    p.set_default_timeout(4000)
    erros=[]
    p.on("pageerror",lambda e:erros.append(e.stack))
    p.route('**/*',servir)
    def hora(h):
        p.clock.set_fixed_time(datetime.fromisoformat("2026-12-17T"+h+"-03:00"))
    hora("10:30:00")
    with p.expect_response(url+"app.min.js") as pacote:
        p.goto(url)
    if mini:
        assert pacote.value.body()==Path("app.min.js").read_bytes()
    p.wait_for_selector('.hero')
    ev=p.evaluate
    def toque(seletor):
        p.locator(seletor).first.tap()
        p.wait_for_function('() => (!navegando && !agendado)')
    print("Revisão 13 ·", "minificado" if mini else "fontes")
    assert ev("REVISAO_APP===18.1")
    ANDROID="Mozilla/5.0 (Linux; Android 14; 23124RA7EO) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
    # Os cartões do dono na forma real (banco "MeuPluggy"), um banco fora da
    # lista conferida, um cartão só com o agregador e um manual sem instituição.
    ev("""S.cartoes=[
      {id:'caixa',nome:'Caixa Visa Gold',banco:'MeuPluggy',instituicaoPonte:'MeuPluggy',ponteId:'pluggy-cartoes-cx',final:'4380',vencDia:28,fatura:672.8,limite:5600,limiteDisponivel:354.98},
      {id:'inter',nome:'Inter MASTERCARD',banco:'MeuPluggy',instituicaoPonte:'MeuPluggy',ponteId:'pluggy-cartoes-in',final:'6607',vencDia:12,fatura:1298,limite:2700,limiteDisponivel:751.93},
      {id:'itau',nome:'Itaú MASTERCARD',banco:'MeuPluggy',instituicaoPonte:'MeuPluggy',ponteId:'pluggy-cartoes-it',final:'4668',vencDia:10,fatura:9.2},
      {id:'digio',nome:'Digio Visa',banco:'Digio',vencDia:15,fatura:50},
      {id:'nubank',nome:'Roxinho',banco:'Nubank',vencDia:7,fatura:80},
      {id:'agregador',nome:'Cartão',banco:'MeuPluggy',instituicaoPonte:'MeuPluggy',ponteId:'pluggy-cartoes-zz',vencDia:3,fatura:10},
      {id:'manual',nome:'Cartão da loja',banco:'',vencDia:5,fatura:120}];
      irPara('contas')""")
    p.wait_for_function("() => (!navegando && !agendado)")
    antes=ev("JSON.stringify(S)")
    esperado={"caixa":("br.gov.caixa.cartoes","https://www.caixa.gov.br/atendimento/aplicativos/app-cartoes/Paginas/default.aspx","Caixa"),
              "inter":("br.com.intermedium","https://inter.co/","Inter"),
              "itau":("com.itau","https://www.itau.com.br/","Itaú"),
              "digio":("br.com.digio","https://www.digio.com.br/","Digio")}
    botoes=ev("$$('[data-pagar-banco]').map(a=>[a.dataset.pagarBanco,a.getAttribute('href'),a.target,a.rel,a.getAttribute('aria-label'),a.textContent.trim()])")
    assert [b[0] for b in botoes]==["caixa","inter","itau","digio"], botoes
    for cid,href,alvo,rel,aria,texto in botoes:
        pacote,site,banco=esperado[cid]
        # Computador ou iPhone: o site oficial, noutra aba.
        assert href==site and alvo=="_blank" and rel=="noopener" and texto=="Pagar no banco", (cid,href)
        assert aria=="Pagar no banco: abrir o site "+banco and "pluggy" not in (href+aria).lower()
        # Android: o aplicativo do banco pelo pacote; sem ele, o site.
        d=ev("([id,ua])=>destinoPagamento(S.cartoes.find(c=>c.id===id),ua)",[cid,ANDROID])
        assert d["android"] and d["banco"]==banco, d
        # Revisão 17 (item 34): o atalho da revisão 13 (MAIN/LAUNCHER) nunca
        # resolvia no Chrome; agora é VIEW de um https do banco preso ao pacote.
        host={"caixa":"www.caixa.gov.br","inter":"inter.co","itau":"www.itau.com.br","digio":"www.digio.com.br"}[cid]
        assert d["href"]==("intent://"+host+"/#Intent;scheme=https;package="
                          +pacote+";S.browser_fallback_url="+ev("s=>encodeURIComponent(s)",site)+";end"), d["href"]
        assert "LAUNCHER" not in d["href"] and "action=" not in d["href"]
    # Na dúvida, não mostrar: banco fora da lista, só o agregador ou sem instituição.
    for cid in ["nubank","agregador","manual"]:
        assert ev("id=>destinoPagamento(S.cartoes.find(c=>c.id===id))",cid)==None, cid
        assert ev("([id,ua])=>destinoPagamento(S.cartoes.find(c=>c.id===id),ua)",[cid,ANDROID])==None
    assert ev("$$('.cartao-banco').filter(a=>a.querySelector('[data-pagar-banco]')).length")==4
    print("OK · Pagar no banco: Caixa, Inter, Itaú e Digio levam ao banco certo (app no Android, site no computador); Nubank, só agregador e manual sem botão")

    # O link é visível no Android (atributo do pacote, sem nova aba).
    ev(f"""(()=>{{const real=navigator.userAgent;Object.defineProperty(navigator,'userAgent',{{get:()=>{ANDROID!r},configurable:true}});render();}})()""")
    a=ev("[$('[data-pagar-banco=\"inter\"]').getAttribute('href'), $('[data-pagar-banco=\"inter\"]').target, $('[data-pagar-banco=\"inter\"]').getAttribute('aria-label')]")
    assert a[0].startswith("intent://inter.co/#Intent;scheme=https;") and "package=br.com.intermedium" in a[0] and a[1]=="" and a[2]=="Pagar no banco: abrir o aplicativo Inter", a
    # Também na gestão do cartão, e nada mais mudou.
    toque('.plastico[data-gastos-cartao="inter"]')
    assert ev("!!$('#tela-gastos [data-pagar-banco=\"inter\"]')")
    ev("irPara('contas')")
    p.wait_for_function("() => (!navegando && !agendado)")
    assert ev("$$('.cartao-banco .acoes-cartao').every(a=>a.innerText.includes('Ver gastos') && a.innerText.includes('Editar'))")
    assert antes==ev("JSON.stringify(S)")
    for w in [320,390,1400]:
        p.set_viewport_size({"width":w,"height":820})
        assert ev("document.documentElement.scrollWidth<=innerWidth"), w
    if mini and "--capturas" in sys.argv:
        Path("docs/revisao13").mkdir(parents=True, exist_ok=True)
        p.set_viewport_size({"width":390,"height":1250})
        ev("$('#carteira-cartoes').scrollIntoView()")
        p.wait_for_timeout(300)
        p.screenshot(path="docs/revisao13/pagar-no-banco.png")
    assert not erros, erros
    print("OK · no Android abre o aplicativo (sem nova aba); botão também na gestão do cartão; ações e estado intactos; 320 a 1400 px")
    p.unroute_all(behavior="ignoreErrors")
    browser.close()
