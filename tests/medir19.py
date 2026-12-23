"""Revisão 19 · medições (não é teste de passa/falha; quem julga é revisao19.py).

  python tests/medir19.py            tempo de resposta dos toques principais
  python tests/medir19.py --pesado   o mesmo com um histórico de 6.600 lançamentos
  python tests/medir19.py --posicoes  posição de cada elemento de cada tela, em
                                      repouso (para comparar duas revisões)
  python tests/medir19.py --alvos    tamanhos e distâncias dos alvos (Fitts)

O tempo é o da Event Timing API do próprio Chrome: do toque até à pintura
seguinte, ou seja, até a pessoa VER a resposta. O processador é abrandado 6×
para aproximar um telefone modesto; não é um telefone.
"""
from datetime import datetime
from pathlib import Path
from shutil import which
from statistics import median
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import json, sys

URL = "http://localhost:4029/"
ABRANDAR = 6
EDITAR = "#tela-lancamentos [data-lanc]"
# Histórico pesado: 6 lançamentos por dia durante cerca de 3 anos.
PESADO = """(()=>{const fs=['uber','f99','outros'];for(let d=0;d<1100;d++)for(let i=0;i<6;i++)
 S.lancamentos.push({id:'pes'+d+'-'+i,data:somaDias(hojeISO(),-d),hora:'10:0'+i,valor:20+i+d%37,fonte:fs[i%3],nota:'',estado:'confirmado'});
 guardar();render()})()"""
OBSERVAR = """window.__ev=[];new PerformanceObserver(l=>{for(const e of l.getEntries())
 if(e.interactionId)window.__ev.push([e.interactionId,e.duration])}).observe({type:'event',durationThreshold:16,buffered:true});"""

# (nome, preparação em JS, seletor a tocar)
TOQUES = [
    ("Abrir + (novo lançamento)", "fecharTudo();irPara('hoje')", ".barra-baixo [data-mais]"),
    ("Escolher a fonte Uber", "fecharTudo();irPara('hoje');folhaFontes()", "#folha [data-f=uber]"),
    ("Valor rápido R$ 10", "fecharTudo();irPara('hoje');folhaValor('uber')", "#chipsValor [data-v='10']"),
    ("Confirmar o lançamento", "fecharTudo();irPara('hoje');folhaValor('uber');$('#vCustom').value=(7+(window.__n=(window.__n||0)+1)/100).toFixed(2)", "#fConf"),
    ("Dia anterior", "fecharTudo();UI.dia=hojeISO();irPara('hoje')", "[aria-label='Dia anterior']"),
    ("Hoje", "fecharTudo();irPara('contas')", ".barra-baixo [data-go=hoje]"),
    ("Extrato", "fecharTudo();irPara('hoje')", ".barra-baixo [data-go=lancamentos]"),
    ("Contas", "fecharTudo();irPara('hoje')", ".barra-baixo [data-go=contas]"),
    ("Mais (menu)", "fecharTudo();irPara('hoje')", ".barra-baixo [data-menu]"),
    ("Gastos", "fecharTudo();irPara('hoje');$('[data-menu]').click()", "#folha [data-go=gastos]"),
    ("Metas", "fecharTudo();irPara('hoje');$('[data-menu]').click()", "#folha [data-go=metas]"),
    ("Calendário", "fecharTudo();irPara('hoje');$('[data-menu]').click()", "#folha [data-go=calendario]"),
    ("Recordes", "fecharTudo();irPara('hoje');$('[data-menu]').click()", "#folha [data-go=recordes]"),
    ("Perfil", "fecharTudo();irPara('hoje');$('[data-menu]').click()", "#folha [data-go=perfil]"),
    ("Avisos (sino)", "fecharTudo();irPara('hoje')", "#avisos"),
    ("Fechar a janela", "fecharTudo();irPara('hoje');$('#avisos').click()", "#modal .fechar"),
    ("Editar um lançamento", "fecharTudo();irPara('lancamentos')", EDITAR),
]


def servir(r):
    if not r.request.url.startswith(URL):
        return r.abort()
    arq = Path(urlparse(r.request.url).path[1:] or "index.html")
    return r.fulfill(path=arq) if arq.is_file() else r.abort()


def pagina(browser, largura=390, altura=844, perfil="0"):
    p = browser.new_page(viewport={"width": largura, "height": altura}, service_workers="block", is_mobile=True,
                         has_touch=True, timezone_id="America/Recife", locale="pt-BR", device_scale_factor=2)
    p.set_default_timeout(8000)
    p.route("**/*", servir)
    p.clock.set_fixed_time(datetime.fromisoformat("2026-12-19T10:30:00-03:00"))
    p.add_init_script(OBSERVAR + f"localStorage.setItem('perfilDemo','{perfil}')")
    p.goto(URL)
    p.wait_for_selector(".hero")
    return p


def assentar(p):
    p.wait_for_function("() => !navegando && !agendado")
    p.wait_for_timeout(350)


def tempos(browser, repeticoes=5, pesado=False):
    p = pagina(browser)
    if pesado:
        p.evaluate(PESADO)
    cdp = p.context.new_cdp_session(p)
    saida = {}
    for nome, preparo, alvo in TOQUES:
        ds = []
        for _ in range(repeticoes):
            p.evaluate("() => {" + preparo + "}")
            assentar(p)
            if not p.locator(alvo).count():
                break
            p.locator(alvo).first.scroll_into_view_if_needed()
            p.evaluate("window.__ev.length=0")
            cdp.send("Emulation.setCPUThrottlingRate", {"rate": ABRANDAR})
            caixa = p.locator(alvo).first.bounding_box()
            p.touchscreen.tap(caixa["x"] + caixa["width"] / 2, caixa["y"] + caixa["height"] / 2)
            p.wait_for_timeout(700)
            cdp.send("Emulation.setCPUThrottlingRate", {"rate": 1})
            evs = p.evaluate("window.__ev")
            ds.append(max([d for _, d in evs], default=16))
        saida[nome] = (round(median(ds)), round(max(ds))) if ds else None
    p.close()
    return saida


def alvos(browser):
    p = pagina(browser)
    js = """sel=>$$(sel).filter(e=>e.offsetWidth).map(e=>{const r=e.getBoundingClientRect();
      return [(e.getAttribute('aria-label')||e.textContent).trim().replace(/\\s+/g,' ').slice(0,34),Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]})"""
    cenas = [
        ("Barra de baixo", "irPara('hoje')", ".barra-baixo button"),
        ("Navegação do dia", "irPara('hoje')", ".navega button, #headActions button"),
        ("Folha do +", "folhaFontes()", "#folha button"),
        ("Folha de valor", "folhaValor('uber')", "#folha button"),
        ("Menu Mais", "fecharTudo();$('[data-menu]').click()", "#folha button"),
        ("Editar lançamento", "fecharTudo();irPara('lancamentos');$('" + EDITAR + "').click()", "#modal button"),
        ("Contas", "fecharTudo();irPara('contas')", "#tela-contas button, #tela-contas summary, #tela-contas a"),
        ("Gastos", "fecharTudo();irPara('gastos')", "#tela-gastos button, #tela-gastos summary, #tela-gastos a"),
        ("Extrato", "fecharTudo();irPara('lancamentos')", "#tela-lancamentos button, #tela-lancamentos summary"),
    ]
    saida = {}
    for nome, preparo, sel in cenas:
        p.evaluate("() => {" + preparo + "}")
        assentar(p)
        saida[nome] = p.evaluate(js, sel)
    p.close()
    return saida


def posicoes(browser):
    """Tudo o que se vê em cada tela e janela: etiqueta, texto e retângulo."""
    ler = """raiz=>$$(raiz+','+raiz+' *').filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();
      return [e.tagName,(e.id&&!/\\d{4}/.test(e.id)?e.id:''),e.children.length?'':e.textContent.trim().slice(0,40),Math.round(r.x*2)/2,Math.round((r.y+scrollY)*2)/2,Math.round(r.width*2)/2,Math.round(r.height*2)/2]})"""
    janelas = {"folha +": "folhaFontes()", "folha valor": "folhaValor('uber')", "folha tirar": "folhaValor('ajuste')", "lote": "abrirLote()",
               "bolo": "folhaBolo()", "avisos": "$('#avisos').click()", "conta": "formConta(null)", "cartão": "formCartao(S.cartoes[0].id)",
               "editar": "irPara('lancamentos');$('" + EDITAR + "').click()", "fonte": "formFonte()", "confirmar": "confirmar('T','x','Apagar',()=>{})"}
    saida = {}
    for perfil in "03":
        for largura, altura in [(360, 740), (390, 844), (1280, 800)]:
            p = pagina(browser, largura, altura, perfil)
            for s in p.evaluate("SECOES_ATIVAS.map(s=>s.id)"):
                p.evaluate("s=>{fecharTudo();irPara(s)}", s)
                assentar(p)
                saida[f"{perfil} {largura} {s}"] = p.evaluate(ler, "body")
            for nome, js in janelas.items():
                p.evaluate("() => {fecharTudo();irPara('hoje');" + js + "}")
                assentar(p)
                saida[f"{perfil} {largura} janela {nome}"] = p.evaluate(ler, "body")
            p.close()
    return saida


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=which("chromium"))
        if "--posicoes" in sys.argv:
            print(json.dumps(posicoes(browser), ensure_ascii=False))
        elif "--alvos" in sys.argv:
            for cena, ls in alvos(browser).items():
                menores = [x for x in ls if min(x[3], x[4]) < 44]
                print(f"## {cena}: {len(ls)} alvos, {len(menores)} abaixo de 44 px")
                for x in (menores if len(ls) > 14 else ls)[:14]:
                    print("  ", x)
        else:
            r = tempos(browser, pesado='--pesado' in sys.argv)
            if "--json" in sys.argv:
                print(json.dumps(r, ensure_ascii=False))
            else:
                for k, v in r.items():
                    print(f"{k:32} mediana {v[0]:4} ms · pior {v[1]:4} ms" if v else f"{k:32} sem alvo")
        browser.close()
