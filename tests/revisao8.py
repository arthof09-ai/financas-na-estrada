"""Jornada isolada no Chromium. Nenhuma requisição sai do navegador."""
from pathlib import Path
from subprocess import check_output
from datetime import datetime
from urllib.parse import urlparse
from shutil import which
from playwright.sync_api import sync_playwright
import json, sys

mini = "--min" in sys.argv
url = "http://localhost:4028/"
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
    print("Revisão 8 ·", "minificado" if mini else "fontes")
    assert ev("REVISAO_APP===15.2")
    def cabe():
        assert ev("document.documentElement.scrollWidth<=innerWidth"), (p.viewport_size,ev("UI.secao"))
    ev("""UI.dia='2025-01-01';ativarFonte('outros',false);ativarFonte('bolo',false);render()""")
    for n in [3,4,3,4]:
        ev("n=>{ativarFonte('bolo',n===4);render()}",n)
        assert ev("""n=>{
          const [a,b,...resto]=$$('.lista-fontes .renda');
          return resto.length+2===n+1 && resto.at(-1).querySelector('[data-f=gasto]') &&
             (n===4 ? a.offsetTop===b.offsetTop && b.offsetLeft>a.offsetLeft : a.offsetTop<b.offsetTop);
        }""",n)
        cabe()
    print("OK · 3 rendas + Gastos em uma coluna, 4 rendas + Gastos em duas, nos dois sentidos")
    ev("""UI.cal={nivel:'mes',mes:'2026-12',ano:'2026'};
       S.dias['2026-12-13']={km:91,horas:3.5};
       S.lancamentos=S.lancamentos.filter(l=>l.data!=='2026-12-13');
       cacheDados=null;irPara('calendario')""")
    assert p.locator('.gradeMes button').count()==31
    assert p.locator('#tela-calendario [data-cal^="dia:"]').count()==31
    assert not p.locator('.dia-semana,.dias-mes,.dias-da-semana').count()
    assert p.locator(".abre-semana b").all_inner_texts()==["1 a 6","7 a 13","14 a 20","21 a 27","28 a 31"]
    assert ev("""$$('.abre-semana').every((btn,i)=>{
        const primeiro=[1,7,14,21,28][i],fim=[6,13,20,27,31][i];
        let total=0;
        for(let dia=primeiro;dia<=fim;dia++)total+=somaDia('2026-12-'+pad(dia)).entrou;
        return btn.querySelector('.valor-pos').textContent===fmt(r2(total));
    })""")
    toque('[data-atalho=mes-resumo]')
    assert ev("document.activeElement.id")== "mes-resumo"
    toque('[data-cal="semana:2026-12-07"]')
    assert p.locator('.dia-semana').count()==7
    for w in [320,360,390,740,992,1400]:
        p.set_viewport_size({"width":w,"height":820})
        cabe()
        assert ev("""$$('.gradeMes,.bloco-semana,.dia-semana').every(j=>j.scrollWidth<=j.clientWidth+1)""")
    p.set_viewport_size({"width":320,"height":820})
    dia='.dia-semana[data-cal="dia:2026-12-13"]'
    assert '91 km' in p.inner_text(dia) and '3,5h' in p.inner_text(dia)
    assert ev("""$$('.dia-semana').every(b=>{
        const dia=b.dataset.cal.slice(4),entrada=somaDia(dia).entrou;
        return !entrada||b.querySelector('b').textContent===fmt(entrada);
    })""")
    toque(dia)
    assert ev("UI.dia==='2026-12-13'&&UI.secao==='hoje'")
    p.go_back()
    p.wait_for_selector('.dias-da-semana')
    toque('[data-cal="semana:2026-12-01"]')
    assert p.locator('.dia-semana').count()==6 and not p.locator(dia).count()
    toque('[data-cal="semana:2026-12-01"]')
    assert not p.locator('.dia-semana').count()
    assert p.locator('#tela-calendario [data-cal^="dia:"]').count()==31
    for key,value in [('Km','2580'),('Horas','128.5')]:
        p.fill('#cal'+key,value)
        toque('#cal'+key+'Salvar')
        assert p.input_value('#cal'+key)==value
    print("OK · minimês sem dias soltos, subtotais, abrir/trocar/fechar semana, km, horas, Hoje, retorno e contadores")
    ev("""S.cartoes[0].pagoCiclo=null;Object.assign(S.cartoes[0],
       {limite:4567.89,minimo:0,limiteDisponivel:3000});irPara('contas')""")
    assert p.is_visible('.anel-carteira')
    # Revisão 12: limite, disponível e mínimo ficam nos detalhes do cartão.
    toque('.detalhes-cartao summary')
    assert p.locator('.limites .det-linha b').count()>=3 and '0,00' in p.inner_text('.limites')
    for grupo in ['saldos','invest','cartoes','fixas']:
        toque('[data-atalho=carteira-'+grupo+']')
        assert ev('document.activeElement.id')=='carteira-'+grupo
    for seletor in ['[data-edit-cartao]','[data-edit-comp]','[data-inv]','[data-conta]']:
        toque(seletor)
        assert p.is_visible('#fApagar') and p.is_visible('#fSalvar')
        toque('#fCanc')
    toque('[data-paga-cartao]')
    toque('[data-paga-comp]')
    assert ev('S.cartoes[0].pagoCiclo&&S.compromissos[0].pagoCiclo')
    for grupo,chave in [('Cartao','cartoes'),('Conta','contas'),('Inv','investimentos'),('Comp','compromissos')]:
        toque('#add'+grupo)
        p.fill('#fNome','Produto para testar um título extenso na tela do telefone')
        if grupo!='Comp':
            p.fill('#fBanco','Banco do Brasil')
        toque('#fSalvar')
        assert ev("k=>S[k].length===2",chave)
    for w in [320,360,390,740,992,1400]:
        p.set_viewport_size({"width":w,"height":820})
        cabe()
        assert ev("""$$('#tela-contas .grupo, .patrimonio, .plastico, .fixa').every(i=>i.scrollWidth<=i.clientWidth+1)"""),w
    print("OK · carteira, limites, mínimo zero, atalhos, inclusão, edição, pagamentos e títulos longos")
    marcas=json.loads(Path("tests/instituicoes8.json").read_text())
    for nome,arq in marcas.items():
        obtido=ev("nome=>identidadeBanco({ponteId:'x',nome:'XP',banco:'legado',instituicaoPonte:nome+' (Open Finance)'}).arquivo",nome)
        assert obtido==arq,(nome,arq,obtido)
    assert ev("""[...codigosBanco].every(([banco,k])=>identidadeBanco({banco}).arquivo===k)""")
    assert ev("""marcasBancarias.every(([k,banco])=>identidadeBanco({banco}).arquivo===k)""")
    for arq in Path('assets/bancos').glob('*.png'):
        assert str(arq) in Path('sw.js').read_text()
    assert ev("""async()=>{await Promise.all(marcasBancarias.map(async ([k])=>{
        const img=new Image();img.src='assets/bancos/'+k+'.png';await img.decode();
        if(!img.naturalWidth) throw Error(k);
      }));return marcasBancarias.length===48}""")
    ev("""S.investimentos=[
       {id:"a",nome:"XP",banco:"Caixa",valor:5},
       {id:"b",nome:"Caixa",banco:"XP",valor:10},
       {id:"c",nome:"CDB XP",banco:"XP",ponteId:"v",instituicaoPonte:"CAIXA ECONÔMICA FEDERAL",valor:20}
    ];render()""")
    for chave,slug,nome in [('a','caixa','Caixa'),('b','xp','XP Investimentos'),('c','caixa','Caixa')]:
        item=p.locator('[data-inv='+chave+'] .identidade')
        assert item.locator('img').get_attribute('src')=='assets/bancos/'+slug+'.png'
        assert item.locator('.instituicao').inner_text()==nome
        assert 'Produto' in item.locator('small').inner_text()
    print("OK · 48 marcas locais, 32 grupos por clientes, COMPE, ISPB, conector, XP e Caixa com títulos trocados")
    assert not erros, erros
    browser.close()
