"""Jornada isolada no Chromium. Nenhuma requisição sai do navegador."""
from pathlib import Path
from subprocess import check_output
from datetime import datetime
from urllib.parse import urlparse
from shutil import which
from playwright.sync_api import sync_playwright
import json, sys

mini = "--min" in sys.argv
url = "http://localhost:4026/"
def servir(r):
    if not r.request.url.startswith(url):
        return r.abort()
    arq = Path(urlparse(r.request.url).path[1:] or 'index.html')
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
    hora("03:59:59")
    with p.expect_response(url+"app.min.js") as pacote:
        p.goto(url)
    if mini:
        assert pacote.value.body()==Path("app.min.js").read_bytes()
    p.wait_for_selector('.hero')
    ev=p.evaluate
    def toque(seletor):
        p.locator(seletor).first.tap()
        p.wait_for_function('() => (!navegando && !agendado)')
    def voltar(condicao):
        p.go_back()
        p.wait_for_function("() => (" + condicao + ")")
    print("Revisão 6 ·", "minificado" if mini else "fontes")
    assert ev("UI.dia==='2026-12-16'&&!$('.voltar-hoje')")
    assert 'estrada-proposta.svg' in ev("getComputedStyle($('.hero')).backgroundImage")
    manifest=json.loads(Path("manifest.webmanifest").read_text())
    for icon in manifest["icons"]:
        assert 'f40r6' in icon['src'] and icon['src'] in Path("sw.js").read_text()
    toque("[data-menu]")
    toque(".menuMobile [data-go=calendario]")
    toque('[data-cal="ano:2025"]')
    toque('[data-cal="mes:2025-11"]')
    assert ev("Array.from(document.querySelectorAll('.bloco-semana button b'),b=>b.innerText)")==["1 a 2","3 a 9","10 a 16","17 a 23","24 a 30"]
    toque('[data-cal="semana:2025-11-17"]')
    toque('.dia-semana[data-cal="dia:2025-11-21"]')
    assert p.inner_text(".hero time")=="21/11/2025" and p.is_visible(".voltar-hoje")
    assert ev("document.documentElement.scrollWidth===320")
    toque(".barra-baixo [data-mais]")
    toque("#folha [data-nova]")
    voltar("!$('#modal.aberto')&&!!$('#folha.aberto')")
    voltar("!$('.aberto')&&UI.dia==='2025-11-21'")
    voltar("UI.secao==='calendario'&&!!$('.dia-semana')")
    voltar("!$('.dia-semana')&&UI.cal.nivel==='mes'")
    voltar("UI.cal.nivel==='ano'")
    voltar("UI.cal.nivel==='anos'")
    voltar("UI.secao==='hoje'&&UI.dia===hojeISO()")
    for instante,dia in [('03:59:59','2026-12-16'),('04:00:00','2026-12-17')]:
        toque('.navega button[aria-label="Dia anterior"]')
        hora(instante)
        toque('.voltar-hoje')
        assert ev("UI.dia")==dia and not p.locator('.voltar-hoje').count()
        assert ev("JSON.parse(localStorage.getItem(CHAVE+'.lugar')).acompanha")
        toque('.renda [data-f=uber]')
        assert p.input_value("#vData")==dia
        toque('#folha [data-sair]')
    print('OK · arte 02, ícones, calendário, voltar em camadas e retorno em um toque às 03:59:59 e 04:00')
    for forma in ['pix','dinheiro']:
        for venda in [False, True]:
            grupo="#bForma" if venda else "#vForma"
            toque('.renda [data-f='+('bolo' if venda else 'uber')+']')
            assert p.locator(grupo+' .sel').get_attribute("data-forma")=='pix'
            assert ev("s=>$(s+' [data-forma=pix]').getBoundingClientRect().x<$(s+' [data-forma=dinheiro]').getBoundingClientRect().x",grupo)
            if forma=='dinheiro':
                toque(grupo+' [data-forma=dinheiro]')
            if not venda:
                p.fill("#vCustom","124.36" if forma=="pix" else "127.98")
            antes=ev("S.lancamentos.length")
            toque("#fConf")
            if venda:
                assert ev("S.vendasBolo.at(-1).pagamento")==forma
                assert ev("S.vendasBolo.at(-1).estado")==("aguardando" if forma=="pix" else "confirmada")
            else:
                assert ev("S.lancamentos.at(-1).nota")==("Recebido por Pix" if forma=="pix" else "Recebido em dinheiro")
            assert ev("S.lancamentos.length")==antes+int(not(venda and forma=="pix"))
    print('OK · Pix à esquerda e selecionado nos dois formulários, Dinheiro, venda aguardando e confirmada')
    ev("irPara('perfil')")
    for seletor,passos in [('#verTutorial',5),('#renovarIcone',4)]:
        toque(seletor)
        toque("#guiaSeguir")
        toque("#guiaVoltar")
        for i in range(1,passos+1):
            assert 'Passo '+str(i)+' de '+str(passos) in p.inner_text('#modal')
            toque("#guiaSeguir")
        assert not p.is_visible("#modal.aberto")
    ev("""()=>{irPara("hoje"); S.avisosHForte={'tx-1':{data:hojeISO(),valor:211.80},'tx-2':{aguardando:true}}; guardar();render()}""")
    antes=ev("[S.lancamentos.length,bancoPendentes.length]")
    toque('#avisos')
    assert p.locator('#modal [data-visto]').count()==1
    toque('#modal [data-visto]')
    assert ev("[S.lancamentos.length,bancoPendentes.length]")==antes
    p.reload()
    p.wait_for_selector(".hero")
    assert ev("S.avisosHForte['tx-1'].visto&&!pagamentosEmpresa().length")
    print("OK · guias, aviso H.Forte persistente e reconhecimento sem conciliação")
    ev(Path("tests/metas6.js").read_text())
    print("OK · dia, semana e mês independentes, atrasos, folgas, ajuste, extra, fronteiras e fatura")
    ev("UI.dia='2025-11-21';irPara('hoje')")
    ev("irPara('perfil')")
    toque('[data-demo="2"]')
    p.wait_for_function("() => (perfilDemo===2&&!!$('.hero'))")
    voltar("UI.secao==='hoje'&&UI.dia===hojeISO()")
    assert ev('UI.dia===hojeISO()')
    assert not erros,erros
    browser.close()
    print("OK · histórico separado por perfil")
