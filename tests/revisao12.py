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
    print("Revisão 12.1 ·", "minificado" if mini else "fontes")
    assert ev("REVISAO_APP===18.1")
    # Forma real dos cartões do dono (números conferidos pela coordenação em
    # 17/12/2026) e os quatro casos pedidos: paga a aguardar ciclo, vencida,
    # mínimo zero e sem fatura; mais um cartão manual sem limites.
    ev("""S.cartoes=[
      {id:'inter',nome:'Inter MASTERCARD',banco:'MeuPluggy',instituicaoPonte:'MeuPluggy',ponteId:'pluggy-cartoes-in',final:'6607',vencDia:12,
       vencimento:'2027-01-12',fatura:1298,limite:2700,limiteDisponivel:751.93,minimo:0,atualizadoEm:'2026-12-17'},
      {id:'caixa',nome:'Caixa Visa Gold',banco:'MeuPluggy',instituicaoPonte:'MeuPluggy',ponteId:'pluggy-cartoes-cx',final:'4380',vencDia:28,
       vencimento:'2026-12-10',fatura:672.8,limite:5600,limiteDisponivel:354.98,minimo:134.56,atualizadoEm:'2026-12-17'},
      {id:'itau',nome:'Itaú MASTERCARD',banco:'MeuPluggy',instituicaoPonte:'MeuPluggy',ponteId:'pluggy-cartoes-it',final:'4668',vencDia:10,
       vencimento:'2026-12-10',pagoCiclo:'2026-12',fatura:9.2,limite:800,limiteDisponivel:790.8,minimo:9.2,atualizadoEm:'2026-12-17'},
      {id:'digio',nome:'Digio Visa',banco:'Digio',ponteId:'pluggy-cartoes-dg',final:'1111',fatura:0,limite:1000,limiteDisponivel:1000,atualizadoEm:'2026-12-17'},
      {id:'manual',nome:'Cartão da loja',banco:'',vencDia:5,fatura:120}];
      irPara('contas')""")
    p.wait_for_function("() => (!navegando && !agendado)")
    antes=ev("JSON.stringify(S)")
    caras=ev("$$('.cartao-banco').map(a=>a.querySelector('.plastico').innerText)")
    assert len(caras)==5
    for cara in caras:
        assert "Fatura do mês" in cara, cara
        for fora in ["Mínimo","Comprometido","Atualizado","já desconta"]:
            assert fora not in cara, (fora, cara)
    # Revisão 12.1: limite total e disponível também na cara, numa linha
    # secundária; sem limite conhecido, a linha não aparece.
    linhas=ev("$$('.cartao-banco').map(a=>[...(a.querySelectorAll('.limites-cara > span'))].map(x=>x.textContent).join(' ')||null)")
    linhas=[l.replace("\xa0"," ") if l else l for l in linhas]
    assert linhas==["Limite R$ 2.700,00 Disponível R$ 751,93","Limite R$ 5.600,00 Disponível R$ 354,98",
                    "Limite R$ 800,00 Disponível R$ 790,80","Limite R$ 1.000,00 Disponível R$ 1.000,00",None], linhas
    # Peso menor que a fatura: fonte menor.
    assert ev("$$('.limites-cara b').every(b=>parseFloat(getComputedStyle(b).fontSize) < parseFloat(getComputedStyle($('.fatura b')).fontSize)/1.5)")
    # Só um dos dois conhecido: só ele; nenhum zero falso.
    ev("S.cartoes[4].limite=900;render()")
    assert ev("[...$$('.cartao-banco')[4].querySelectorAll('.limites-cara > span')].map(x=>x.textContent).join(' ')").replace("\xa0"," ")=="Limite R$ 900,00"
    ev("delete S.cartoes[4].limite;render()")
    assert ev("!$$('.cartao-banco')[4].querySelector('.limites-cara')")
    # Detalhes fechados por omissão: na cara, só o essencial.
    assert ev("$$('.detalhes-cartao').every(d=>!d.open) && $$('.cartao-banco').every(a=>!a.innerText.includes('Comprometido'))")
    # Situações reais na cara do cartão.
    assert "aguardando próximo ciclo" in caras[2], caras[2]
    assert ev("$$('.cartao-banco .situacao')[1].classList.contains('atrasado')"), caras[1]
    assert "Sem valor a pagar" in caras[3], caras[3]
    print("OK · cara do cartão: fatura do mês, vencimento, situação e (12.1) limite e disponível em linha secundária; sem limite, sem linha")

    def detalhes(i):
        d=p.locator('.detalhes-cartao').nth(i)
        d.locator('summary').tap()
        assert ev("i=>$$('.detalhes-cartao')[i].open", i)
        # textContent: cartões fora da tela podem não ter innerText (content-visibility).
        return " ".join(d.text_content().replace("\xa0"," ").split())
    inter=detalhes(0)
    for t in ["Fatura do mês","R$ 1.298,00","Não inclui as parcelas","Limite","R$ 2.700,00","Disponível","R$ 751,93",
              "já desconta do disponível tudo o que está comprometido","a fatura do mês e as parcelas futuras",
              "Comprometido","R$ 1.948,07","R$ 650,07 são parcelas e compras dos meses seguintes",
              "Pagamento mínimo","R$ 0,00","não pede pagamento mínimo","Vencimento","12/01/27","Atualizado em 17/12/26"]:
        assert t in inter, (t, inter)
    caixa=detalhes(1)
    assert "R$ 5.245,02" in caixa and "R$ 4.572,22 são parcelas" in caixa and "R$ 134,56" in caixa, caixa
    itau=detalhes(2)
    assert "R$ 9,20" in itau and "Comprometido" in itau and "são parcelas" not in itau, itau
    manual=detalhes(4)
    assert "Cartão cadastrado à mão" in manual and "R$ 120,00" in manual and "Vencimento" in manual, manual
    print("OK · detalhes: fatura do mês, disponível que já desconta as parcelas futuras, comprometido (Inter 1.948,07; Caixa 5.245,02; Itaú = fatura), mínimo zero e cartão manual")

    # Abertos continuam abertos ao redesenhar; ações intactas.
    # O evento toggle chega depois do toque: esperar por ele antes de redesenhar.
    p.wait_for_function("() => (UI.cartoesAbertos && UI.cartoesAbertos.size===4)")
    ev("render()")
    assert ev("$$('.detalhes-cartao').map(d=>d.open).join()")=="true,true,true,false,true"
    assert ev("$$('.cartao-banco .acoes-cartao').every(a=>a.innerText.includes('Ver gastos') && a.innerText.includes('Editar'))")
    assert p.locator('[data-paga-cartao]').count()>=1
    # Tocar no cartão continua a abrir a gestão dele, com os detalhes abertos.
    toque('.plastico[data-gastos-cartao="inter"]')
    assert ev("UI.secao==='gastos' && $('#tela-gastos .detalhes-cartao').open")
    assert "R$ 1.948,07" in p.inner_text('#tela-gastos .detalhes-cartao').replace("\xa0"," ")
    assert antes==ev("JSON.stringify(S)")
    ev("irPara('contas')")
    p.wait_for_function("() => (!navegando && !agendado)")
    for w in [320,390,1400]:
        p.set_viewport_size({"width":w,"height":820})
        assert ev("document.documentElement.scrollWidth<=innerWidth"), w
        assert ev("$$('.cartao-banco, .plastico, .detalhes-cartao').every(i=>i.scrollWidth<=i.clientWidth+1)"), w
    if mini and "--capturas" in sys.argv:
        Path("docs/revisao12").mkdir(parents=True, exist_ok=True)
        p.set_viewport_size({"width":390,"height":1700})
        ev("UI.cartoesAbertos=new Set(['inter']);render();$('#carteira-cartoes').scrollIntoView()")
        p.wait_for_timeout(300)
        p.screenshot(path="docs/revisao12/cartoes.png")
    assert not erros, erros
    print("OK · aberto continua aberto, ações e toque para a gestão intactos, estado igual, 320 a 1400 px")
    p.unroute_all(behavior="ignoreErrors")
    browser.close()
