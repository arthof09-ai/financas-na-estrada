from pathlib import Path
import json
from hashlib import sha256
from functools import partial
import sys
diretorio=Path(sys.argv[1]) if len(sys.argv)>1 else Path(".")

"""Testes locais do PWA. Executar da raiz com python tests/app.py."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from shutil import which
from playwright.sync_api import sync_playwright

class Arquivos(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Arquivos,directory=str(diretorio)))
Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which("chromium"))
    static = browser.new_page(java_script_enabled=False)
    static.goto(url)
    assert static.locator("#arranque").is_visible()
    assert static.locator('link[rel="stylesheet"]').get_attribute("href") == "app.min.css"
    assert "@import" not in Path("app.min.css").read_text()
    assert static.locator("#arranque img").evaluate("(img)=>img.naturalWidth===192")
    static.close()
    if (diretorio/"assets/supabase.min.js").exists():
        sdk=browser.new_page(service_workers="block")
        sdk.goto(url+"versao-app.json")
        sdk.add_script_tag(url=url+"assets/supabase.min.js")
        assert sdk.evaluate("typeof supabase.createClient === 'function'")
        sdk.close()
        print("OK · SDK minificado servido localmente")
    page = browser.new_page(viewport={"width": 390, "height": 840})
    errors = []
    page.on("pageerror", lambda e: errors.append(e.stack))
    page.set_default_timeout(4000)
    with page.expect_response(url+"app.min.js") as resposta:
        page.goto(url)
    corpo=resposta.value.body()
    assert corpo==(diretorio/"app.min.js").read_bytes()
    print("OK · HTTP app.min.js",len(corpo),"bytes · SHA256",sha256(corpo).hexdigest())
    assert not page.evaluate("performance.getEntriesByType('resource').some(r=>r.name.includes('supabase'))")
    ev = page.evaluate
    click, fill = page.click, page.fill
    page.wait_for_selector(".hero")
    ev("navigator.serviceWorker.ready.then(()=>true)")
    assert ev("Array.from(document.querySelectorAll('.brand .logo')).every(i=>i.naturalWidth===192)")
    for icon in json.loads((diretorio/"manifest.webmanifest").read_text())["icons"]:
        assert ev("""async src=>{const i=new Image();i.src=src;await i.decode();return i.naturalWidth+'x'+i.naturalHeight}""",icon["src"])==icon["sizes"]
    print("PWA instalado · ícones e abertura OK")
    for w in [320,390,740,992,1400]:
        page.set_viewport_size({"width":w,"height":840})
        for sec in ev("Object.keys(secoes)"):
            ev("s=>irPara(s)",sec)
            assert ev("document.documentElement.scrollWidth")<=w,(w,sec)
            if sec=="metas":
                assert ev("""['#kmMesSalvar','#horasMesSalvar'].every(s=>{let r=document.createRange();r.selectNodeContents($(s));return r.getClientRects().length===1})"""),w
    page.set_viewport_size({"width":390,"height":840})
    ev("irPara('hoje')")
    click(".barra-baixo [data-mais]")
    click("#folha [data-nova]")
    fill("#novaFonte","Frete & Viagens")
    click("#salvaFonte")
    click("#folha [data-sair]")
    click('.renda [data-f^=r_]')
    fill("#vCustom","12.345")
    click("#fConf")
    assert page.is_visible("#vCustom")
    fill("#vCustom","12.34")
    click("[data-v='1']")
    click("#fConf")
    ev("window.frete=Object.keys(S.settings.fontes)[0]")
    assert ev("totalDiaFonte(hojeISO())[frete]") == 13.34
    for expr in ["totalMesFonte(mesDe(hojeISO()))","resumoAno(hojeISO().slice(0,4)).fontes"]:
        assert ev(expr+"[frete]")==13.34
    assert ev("recordesAtuais().geral.porFonte[frete].valor")==13.34
    assert "Frete & Viagens" in ev("semana(hojeISO()).replaceAll('&amp;','&')")
    click(".acoesDia [data-lote]")
    fill('[data-lote-f="uber"]',"40.20")
    fill('[data-lote-f="f99"]',"15.30")
    click("#salvaLote")
    assert ev("totalDiaFonte(hojeISO()).uber")==288.7
    ev("folhaValor('ajuste')")
    page.select_option("#vDeFonte",ev("frete"))
    fill("#vCustom","1.01")
    click("#fConf")
    assert ev("totalDiaFonte(hojeISO())[frete]")==12.33
    ev("irPara('lancamentos')")
    page.select_option("[data-fonte-tx]",ev("frete"))
    click("[data-conf-tx]")
    assert ev("S.lancamentos.at(-1).data===somaDias(hojeISO(),-1)")
    ev("irPara('hoje');folhaBolo()")
    click('#bForma [data-forma=pix]')
    fill("#bHora","23:50")
    click("#fConf")
    ev("folhaPix()")
    fill("#pValor","20.50")
    fill("#pHora","00:10")
    click("#fConf")
    assert ev("S.pix.at(-1).restante===20.5&&S.vendasBolo.at(-1).estado==='aguardando'")
    ev("folhaBolo()")
    click('#bForma [data-forma=pix]')
    fill("#bHora","00:20")
    click("#fConf")
    assert ev("S.pix.at(-1).restante")==10.5
    ev("irPara('lancamentos')")
    click("[data-dividir]")
    fill("[data-parte=uber]","1.23")
    click("#mDiv")
    assert ev("S.pix.at(-1).restante")==9.27
    click("[data-classif]")
    click("#modal [data-f=gasto]")
    assert ev("S.pix.length")==0
    print("Fontes, lançamento conjunto, ajuste, banco, Pix e produto OK")
    ev("irPara('metas')")
    click("#editMeta")
    click("#planoBtnSemana")
    click('[data-wd="1"]')
    click("#extraBtn")
    click("#mSalvar")
    assert ev("S.settings.testeExtraFolga && S.settings.folgasSemana.includes(1)")
    ev("irPara('calendario')")
    click('[data-cal="ano:2025"]')
    click('[data-cal="mes:2025-08"]')
    click('[data-cal="dia:2025-08-09"]')
    click('.renda [data-f=uber]')
    assert page.input_value("#vData")=="2025-08-09"
    click('#folha [data-sair]')
    assert ev("vencimentoCompromisso({vencDia:31,parcelasTotal:2,inicioCiclo:'2024-01',pagoCiclo:'2024-02'},'2024-02-29').quitado")
    assert ev("proximoVencimento(31,'2024-02-15',null).due")=="2024-02-29"
    assert ev("vencimentoCompromisso({vencDia:1,parcelasTotal:3,inicioCiclo:'2027-01'},'2026-12-30').futura")
    assert ev("semana(hojeISO()).includes('R$/km da semana')")
    page.context.set_offline(True)
    page.reload()
    page.wait_for_selector(".hero")
    assert ev("UI.dia")== "2025-08-09"
    assert ev("document.querySelector('header .logo').naturalWidth===192")
    assert ev("Object.keys(S.settings.fontes).length")==1
    ev("irPara('contas')")
    assert ev("""async()=>{const logos=[...document.querySelectorAll('#tela-contas img.banco')];
        await Promise.all(logos.map(img=>img.decode()));
        return logos.length>=3 && logos.every(img=>img.naturalWidth>0)}""")
    print("OK · marcas da conta, cartão e investimento disponíveis offline")
    page.context.set_offline(False)
    ev("irPara('perfil')")
    click('[data-demo="2"]')
    page.wait_for_function("() => (perfilDemo===2)")
    assert ev("fontesVisiveis()")==["uber"]
    ev(Path("tests/jornadas.js").read_text(),json.loads(Path("tests/jornadas.json").read_text()))
    print("OK · dias acima de R$ 100 · 8,86 / 100 / 100,01 / soma acima / soma exata · meta, calendário, folga e 260 → 243 sintético")
    ev(Path("tests/rodada3.js").read_text())
    print("OK · interrupção por saldo, meia-noite, defesa dos recordes e ações dos estados vazios")
    ev(Path("tests/regras.js").read_text())
    print("OK · ajustes, catálogo, horas, mês híbrido e taxas da semana e do ano")
    assert ev("!souDono() && !S.settings.testeExtraFolga")
    print("Planos, calendário, parcelas, PWA offline e isolamento dos perfis OK")
    ev("""()=>{
      let b=estadoVazio(); b.anos[2025]={total:5};b.lancamentos=[{id:'abc',valor:5}];
      let l=structuredClone(b),n=structuredClone(b);
      l.lancamentos[0].valor=7; n.settings.metaMes=9;
      let r=fundirEstados(l,n,b);
      if(r.lancamentos[0].valor!==7||!r.anos[2025]||r.settings.metaMes!==9)throw Error('merge');
      n.lancamentos[0].valor=8;
      const conflitos=[];fundirEstados(l,n,b,conflitos);
      if(conflitos.length!==1)throw Error('conflito');
      n.apagados=['abc'];if(fundirEstados(l,n,b).lancamentos.length)throw Error('exclusão');
    }""")
    print("Fusão, conflito e exclusão OK")
    print("Tempos de montagem em ms",ev("""()=>{
      const results={};
      for(const n of [500,5000,20000]){
       S=estadoVazio();
       S.lancamentos=Array.from({length:n},(_,i)=>({id:''+i,data:somaDias(hojeISO(),-Math.floor(i/4)),fonte:['uber','f99','gasto','outros'][i%4],valor:100,estado:'confirmado'}));
       let t=performance.now();irPara('calendario');results[n]=Math.round(performance.now()-t)
      }
      return results;
    }"""))
    ev("irPara('hoje')")
    page.clock.install(time=ev("new Date(2026,2,1,3,59,56).toISOString()"))
    assert ev("hojeISO()")=="2026-02-28"
    page.clock.fast_forward(10000)
    assert ev("hojeISO()")=="2026-03-01"
    assert not errors,errors
    browser.close()
server.shutdown()
print("Virada às 04h OK")
