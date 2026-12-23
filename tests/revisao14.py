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
    p.route("**/*",servir)
    # Revisão 14: violações de CSP ficam registadas (eventos e consola).
    p.add_init_script("window.__csp=[];document.addEventListener('securitypolicyviolation',e=>window.__csp.push(e.violatedDirective+' '+e.blockedURI))")
    csp=[]
    p.on("console",lambda m: csp.append(m.text) if "Content Security Policy" in m.text else None)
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
    def ir(sec):
        ev("s=>irPara(s)", sec)
        p.wait_for_function('() => (!navegando && !agendado)')
    print("Revisão 14 ·", "minificado" if mini else "fontes")
    assert ev("REVISAO_APP===18.1")
    # V5 · CSP e referrer presentes; nenhuma violação em todas as telas e perfis.
    meta=ev("$('meta[http-equiv=\"Content-Security-Policy\"]')?.content||''")
    for d in ["default-src 'self'","script-src 'self'","object-src 'none'","base-uri 'none'","connect-src 'self' https://jlnsyyvrnnqwafrsyyob.supabase.co"]:
        assert d in meta, d
    assert "'unsafe-eval'" not in meta and "script-src 'self' 'unsafe-inline'" not in meta
    assert ev("$('meta[name=referrer]').content")=="no-referrer"
    for perfil in ["0","3"]:
        ev(f"localStorage.setItem('perfilDemo','{perfil}')")
        p.reload()
        p.wait_for_function("() => (!navegando && !agendado && !!$('.barra-baixo'))")
        for sec in ev("SECOES_ATIVAS"):
            ir(sec)
            p.wait_for_timeout(60)
        ir("contas")
        if p.locator('.detalhes-cartao summary').count():
            p.locator('.detalhes-cartao summary').first.tap()
        toque('.barra-baixo [data-go="hoje"]')
    p.wait_for_timeout(300)
    assert ev("window.__csp")==[] and csp==[], (ev("window.__csp"), csp)
    # Um script em linha injetado é bloqueado pela CSP (prova de que ela vale).
    ev("(()=>{const s=document.createElement('script');s.textContent='window.__inline=1';document.body.append(s)})()")
    p.wait_for_timeout(100)
    assert ev("window.__inline")==None and any("script-src" in v for v in ev("window.__csp"))
    ev("window.__csp=[]"); csp.clear()
    print("OK · V5: CSP restritiva e no-referrer; nenhuma violação em todas as telas dos perfis Completo e Carteira real; script em linha bloqueado")

    # V5 · dentro da moldura de outro site o aplicativo não se mostra e sai dela.
    moldura=browser.new_page(service_workers="block")
    moldura.route("**/*",lambda r: r.fulfill(content_type="text/html",body='<iframe src="'+url+'" width=300 height=300></iframe>') if r.request.url=="http://moldura.invalid/" else servir(r))
    moldura.goto("http://moldura.invalid/")
    # O navegador pode bloquear a saída da moldura sem um toque do utilizador;
    # o que tem de valer sempre é o aplicativo não se mostrar dentro dela.
    moldura.wait_for_timeout(1500)
    if moldura.url.startswith(url):
        print("   (o navegador deixou o aplicativo sair da moldura)")
    else:
        app=[f for f in moldura.frames if f.url.startswith(url)][0]
        app.wait_for_function("() => (document.readyState==='complete')")
        assert app.evaluate("getComputedStyle(document.documentElement).display")=="none"
    moldura.close()
    print("OK · V5: enquadrado por outro site, o aplicativo não se mostra (clickjacking)")

    # V4 · o Client Secret antigo some do aparelho e nunca volta ao DOM.
    chave=ev("CHAVE")
    ev(f"localStorage.setItem({chave!r}+'.pluggy', JSON.stringify({{pluggyId:'id-publico-123', pluggySecret:'SEGREDO-NAO-PODE-FICAR'}}))")
    ir("perfil")
    assert "SEGREDO-NAO-PODE-FICAR" not in ev("document.documentElement.outerHTML")
    assert ev("!$('#pPluggySecret') && $('#pPluggyId').value==='id-publico-123'")
    guardado=ev(f"localStorage.getItem({chave!r}+'.pluggy')")
    assert "SEGREDO" not in guardado and "pluggySecret" not in guardado and "id-publico-123" in guardado, guardado
    ev("$('#pPluggyId').value='id-novo'; $('#pSalvarPluggy').click()")
    assert ev(f"localStorage.getItem({chave!r}+'.pluggy')")=='{"pluggyId":"id-novo"}'
    assert "secret" not in ev("JSON.stringify(Object.fromEntries(Object.entries(localStorage)))").lower()
    print("OK · V4: segredo antigo apagado do aparelho, fora do DOM; só o Client ID fica")

    # Parte 2 · todo texto que vem de terceiros ou do utilizador é escapado
    # em todas as telas (inclui as das revisões 11 a 13). A carga tenta criar
    # elementos; a CSP sozinha não basta, por isso conta-se o DOM.
    carga='"><b data-xss>x</b><img data-xss src=x onerror="window.__xss=1">\'<svg data-xss onload=window.__xss=2>'
    ev("""(c)=>{
      const marcar=(o,ks)=>ks.forEach(k=>{ if(typeof o[k]==='string') o[k]+=c; else if(o[k]==null) o[k]=c; });
      [...S.contas,...S.cartoes,...S.investimentos].forEach(x=>marcar(x,['nome','banco']));
      S.compromissos.forEach(x=>marcar(x,['nome']));
      S.lancamentos.forEach(x=>marcar(x,['nota']));
      S.settings.produtoNome='bolo'+c; S.settings.bancoBolo='Inter'+c;
      S.settings.fontes={...(S.settings.fontes||{}), extra:{nome:'Extra'+c, cor:'#123456'}};
      S.settings.categoriasLoja={['x'+c]:'mercado'};
      bancoPendentes=[{id:'p'+c,banco:'Inter'+c,account_id:'demo-inter'+c,data:hojeISO(),valor:12,descricao:'PIX'+c,tipo:'CREDIT',fonte_sugerida:'outros'}];
      comprasCartao=(comprasCartao||comprasDemo()).map(x=>({...x,descricao:x.descricao+c,comerciante:c,categoria_banco:c,hora:x.hora?x.hora+c:null}));
      guardar(); render();
    }""", carga)
    telas=[]
    for sec in ev("SECOES_ATIVAS"):
        ir(sec); telas.append(sec)
        assert ev("$$('[data-xss]').length")==0 and ev("window.__xss")==None, sec
    ir("gastos")
    for k in ev("S.cartoes.map(c=>c.id)"):
        ev("id=>{UI.gastos={...UI.gastos,cartao:id};render()}", k)
        assert ev("$$('[data-xss]').length")==0, k
    if p.locator('.chip-categoria').count():
        toque('.chip-categoria')
        assert ev("$$('[data-xss]').length")==0
        ev("fecharModal()")
    ir("contas")
    for sel in ['[data-edit-cartao]','[data-edit-conta]','[data-edit-inv]']:
        if p.locator(sel).count():
            toque(sel)
            assert ev("$$('[data-xss]').length")==0, sel
            ev("fecharModal()")
    p.locator('.detalhes-cartao summary').first.tap()
    assert ev("$$('[data-xss]').length")==0 and ev("window.__xss")==None
    # A carga aparece como texto (escapada), prova de que chegou às telas.
    assert ev("document.body.textContent.includes('<b data-xss>x</b>')")
    print("OK · escape: carga de XSS em nomes, bancos, notas, fontes, descrições e lojas da ponte, extrato e chips não cria elemento em", len(telas), "telas, gestão de cada cartão, modais e formulários")
    assert not erros, erros
    p.unroute_all(behavior="ignoreErrors")
    browser.close()
