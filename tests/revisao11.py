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
        p.wait_for_function('!navegando && !agendado')
    def texto(sel="#tela-gastos"):
        return p.inner_text(sel)
    def sem_agregador():
        assert "pluggy" not in p.inner_text("body").lower()
    print("Revisão 11 ·", "minificado" if mini else "fontes")
    assert ev("REVISAO_APP===11")
    # Item 23: só "Estrada" fica verde no nome ao lado da logo.
    assert ev("""$$('.brand > span').every(s=>s.innerHTML.replace(/\\s+/g,' ')==='Finanças<br>na <em>Estrada</em>') &&
      $$('.brand em').every(e=>e.textContent==='Estrada' && getComputedStyle(e).color!==getComputedStyle(e.parentElement).color)""")
    print("OK · item 23: só Estrada em verde no cabeçalho")

    # Cartão cadastrado à mão (perfil Completo): continua igual e explica.
    toque('.barra-baixo [data-go="contas"]')
    assert ev("$$('#carteira-cartoes .acoes-cartao').every(a=>a.textContent.includes('Ver gastos') && a.textContent.includes('Editar'))")
    assert ev("$('#carteira-cartoes .plastico').getAttribute('role')==='button' && $('#carteira-cartoes .plastico').tabIndex===0")
    toque('#carteira-cartoes .plastico')
    assert ev("UI.secao==='gastos' && UI.gastos.cartao===S.cartoes[0].id")
    assert "cadastrado à mão" in texto()
    print("OK · cartão manual: tocar abre a gestão dele, com a explicação; Editar e Marcar como paga continuam")

    # Perfil "Carteira real" com compras na forma real.
    ev("localStorage.setItem('perfilDemo','3')")
    p.reload()
    p.wait_for_function("perfilDemo===3 && S.contas.length===4 && !navegando && !agendado")
    antes=ev("JSON.stringify({...S,settings:{...S.settings,categoriasLoja:undefined,foraDaGestao:undefined}})")
    ev("irPara('contas')")
    p.wait_for_function("!navegando && !agendado")
    inter=ev("S.cartoes.find(c=>c.nome==='Inter MASTERCARD').id")
    toque(f'.plastico[data-gastos-cartao="{inter}"]')
    p.wait_for_function("UI.secao==='gastos' && !!$('.lista-compras')")
    t=texto()
    assert "Inter MASTERCARD" in t and "Fatura item a item" in t and "Dezembro de 2026" in t
    assert ev("$('.resumo-gastos strong').textContent")==ev("fmt(645.05)"), ev("$('.resumo-gastos strong').textContent")
    itens=ev("$$('.lista-compras .compra').map(li=>[li.querySelector('strong').textContent, li.querySelector('small').textContent, li.querySelector('.chip-categoria')?.textContent||li.querySelector('.fora')?.textContent])")
    nomes=[i[0] for i in itens]
    # Pendente que já foi lançada não conta duas vezes; a compra fica guardada.
    assert nomes.count("Lanchonete Caminho Olinda PE")==1, nomes
    assert ev("comprasCartao.filter(c=>c.descricao==='LANCHONETE CAMINHO OLINDA PE' && c.data.startsWith('2026-12')).length")==2
    det={i[0]+"|"+i[1]:i[2] for i in itens}
    # Hora só quando o banco deu; sem hora, só a data.
    assert "Supermercado Bom Preco Paulista PE|03/12/26 · 18:42" in det, det
    assert "Posto Estrada Real Olinda PE|06/12/26" in det, det
    assert "Padaria da Praca Olinda PE|15/12/26 · 07:58 · Pendente no banco" in det, det
    # Categoria vazia no banco: a categorização é nossa.
    assert ev("comprasCartao.find(c=>c.descricao.startsWith('STREAMING')).categoria_banco")==None
    assert det["Streaming de Video Sao Paulo BRA|02/12/26"]=="Assinaturas e serviços digitais"
    # Pagamento aparece na fatura, mas não conta como gasto.
    assert "não conta como gasto" in det["Pagamento On Line|01/12/26"]
    sem_agregador()
    print("OK · cartão Inter: fatura item a item, hora só quando o banco dá, pendente não duplica, categoria vazia categorizada, pagamento fora dos gastos")

    # Parcelas: a parcela futura conta no mês dela, também sem o total.
    itau=ev("S.cartoes.find(c=>c.nome==='Itaú MASTERCARD').id")
    toque(f'[data-ver-cartao="{itau}"]')
    dez=texto()
    assert "Parcela 3/3" in dez, dez
    assert ev("$$('.lista-compras small').some(s=>/· Parcela 2$/.test(s.textContent))")
    assert ev("$('.resumo-gastos strong').textContent")==ev("fmt(506.08)")
    toque('[data-mes-gastos]:not([disabled])')
    assert ev("UI.gastos.mes")=="2026-11"
    assert "Parcela 2/3" in texto() and "Parcela 3/3" not in texto() and "Parcela 1/3" not in texto()
    toque('[data-mes-gastos]:not([disabled])')
    assert ev("UI.gastos.mes")=="2026-10" and "Parcela 1/3" in texto()
    print("OK · parcelas: 1/3, 2/3 e 3/3 nos meses delas; parcela sem total no mês dela")

    # Gestão geral: o cartão da Caixa (da mãe) fica fora; incluir e excluir é reversível.
    ev("UI.gastos.mes='2026-12'")
    toque('[data-ver-cartao=""]')
    caixa=ev("S.cartoes.find(c=>c.nome==='Caixa Visa Gold').id")
    assert ev(f"S.settings.foraDaGestao['{caixa}']===true")
    assert ev("$('.resumo-gastos strong').textContent")==ev("fmt(1151.13)")
    assert "fora da gestão" in ev(f"$('[data-ver-cartao=\"{caixa}\"]').textContent")
    toque(f'.lista-gestao [data-gestao="{caixa}"]')
    assert ev(f"S.settings.foraDaGestao['{caixa}']===false")
    # Saldo da fatura anterior e boleto não contam: só anuidade e mercado.
    assert ev("$('.resumo-gastos strong').textContent")==ev("fmt(1629.89)")
    toque(f'.lista-gestao [data-gestao="{caixa}"]')
    assert ev(f"S.settings.foraDaGestao['{caixa}']===true")
    assert ev("$('.resumo-gastos strong').textContent")==ev("fmt(1151.13)")
    assert ev("S.cartoes.length===3")
    # O cartão fora da gestão continua com a gestão dele ao tocar nele.
    toque(f'[data-ver-cartao="{caixa}"]')
    assert "Fora da gestão geral" in texto() and "Saldo da fatura anterior · não conta como gasto" in texto()
    assert ev("$('.resumo-gastos strong').textContent")==ev("fmt(478.76)")
    toque('[data-ver-cartao=""]')
    ass=ev("$$('.grupo').find(g=>g.querySelector('h2')?.textContent.trim()==='Assinaturas').innerText")
    assert "Streaming de Video" in ass and "Nuvem de Fotos" in ass and "Posto" not in ass and "Anuidade" not in ass, ass
    rep=ev("$$('.grupo').find(g=>g.querySelector('h2')?.textContent.trim()==='Gastos que se repetem').innerText")
    assert "Supermercado Bom Preco" in rep and "Loja de Pecas" not in rep, rep
    sem_agregador()
    print("OK · gestão geral sem o cartão da Caixa; incluir e excluir reversível, sem apagar; assinaturas e gastos que se repetem")

    # Correção de categoria por estabelecimento, para trás e para a frente.
    toque(f'[data-ver-cartao="{inter}"]')
    toque('[data-categoria="mercado"]')
    assert ev("$$('.lista-compras .compra').length===2 && $$('.lista-compras .chip-categoria').every(c=>c.textContent==='Mercado')")
    toque('.lista-compras .chip-categoria')
    toque('#modal [data-cat="casa"]')
    chave=ev("chaveLoja({descricao:'SUPERMERCADO BOM PRECO PAULISTA PE'})")
    assert ev(f"S.settings.categoriasLoja['{chave}']")=="casa"
    assert ev("comprasValidas().filter(c=>c.loja===%r).every(c=>c.categoria.id==='casa' && c.categoria.sua)" % chave)
    assert ev("$$('.lista-compras .chip-categoria').filter(c=>c.textContent==='Casa · sua').length")==2
    assert ev("UI.gastos.categoria")==None
    toque('.lista-compras .compra:has(strong:text-is("Supermercado Bom Preco Paulista PE")) .chip-categoria')
    assert "Automática" in ev("$('#modal').innerText") and "Mercado" in ev("$('#modal [data-cat=\"\"]').innerText")
    toque('#modal [data-cat=""]')
    assert ev(f"S.settings.categoriasLoja['{chave}']")==""
    assert ev("comprasValidas().filter(c=>c.loja===%r).every(c=>c.categoria.id==='mercado' && !c.categoria.sua)" % chave)
    print("OK · correção da categoria por estabelecimento vale para as compras guardadas e as próximas, e volta à automática")

    # Nada se perdeu: só as definições da gestão mudaram no estado.
    assert antes==ev("JSON.stringify({...S,settings:{...S.settings,categoriasLoja:undefined,foraDaGestao:undefined}})")
    for w in [320,390,1400]:
        p.set_viewport_size({"width":w,"height":820})
        assert ev("document.documentElement.scrollWidth<=innerWidth"), w
    if mini and "--capturas" in sys.argv:
        Path("docs/revisao11").mkdir(parents=True, exist_ok=True)
        p.set_viewport_size({"width":390,"height":1700})
        ev("$('#toast').classList.remove('visivel')")
        toque(f'[data-ver-cartao="{inter}"]')
        ev("window.scrollTo(0,0)")
        p.wait_for_timeout(300)
        p.screenshot(path="docs/revisao11/cartao-inter.png")
        toque('[data-ver-cartao=""]')
        ev("window.scrollTo(0,0)")
        p.wait_for_timeout(300)
        p.screenshot(path="docs/revisao11/gestao-geral.png")
        p.set_viewport_size({"width":390,"height":844})
    assert not erros, erros
    print("OK · estado intacto fora das definições da gestão, sem rolagem lateral de 320 a 1400 px")
    p.unroute_all(behavior="ignoreErrors")
    browser.close()
