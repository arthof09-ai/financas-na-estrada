"""Jornada isolada no Chromium. Nenhuma requisição sai do navegador."""
from pathlib import Path
from subprocess import check_output
from datetime import datetime
from urllib.parse import urlparse
from shutil import which
from playwright.sync_api import sync_playwright
import json, sys

mini = "--min" in sys.argv
url = "http://localhost:4027/"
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
    print("Revisão 7 ·", "minificado" if mini else "fontes")
    assert ev("REVISAO_APP===15.2 && fontesVisiveis().length===5")
    assert "Diária" in p.inner_text(".fontes h2") and "De onde veio" not in p.inner_text(".fontes h2")
    def conferir(n):
        assert ev("""n=>{
          const linhas=[...document.querySelectorAll('.lista-fontes .renda')];
          const [a,b]=linhas.map(el=>el.getBoundingClientRect());
          return linhas.length===n+1 && linhas.at(-1).querySelector('[data-f=gasto] use').getAttribute('href').endsWith('#minus')
             && (n+1>4 ? a.top===b.top && b.left>=a.right : a.bottom<=b.top)
             && linhas.every(el=>[...el.children].every(f=>f.getBoundingClientRect().right<=el.getBoundingClientRect().right+1)) &&
             document.documentElement.scrollWidth===innerWidth
        }""",n),(n,p.viewport_size,p.inner_text('.lista-fontes'))
    for w in [320,360,390,740,992,1400]:
        p.set_viewport_size({"width":w,"height":840})
        conferir(5)
        ev("ativarFonte('outros',false);render()")
        conferir(4)
        ev("""ativarFonte('outros',true);
            S.settings.fontes={r_teste:{nome:"Fretes particulares em horário noturno"}};
            ativarFonte("r_teste",true);render()""")
        conferir(6)
        ev("delete S.settings.fontes.r_teste;render()")
    p.set_viewport_size({"width":320,"height":800})
    ev("""S.lancamentos.push({id:'alto',fonte:'uber',estado:'confirmado',data:UI.dia,valor:10000});
        cacheDados=null;render()""")
    conferir(5)
    assert ev("""()=>{const r=document.createRange();r.selectNodeContents($('.renda.valor-longo b'));
        return r.getClientRects().length===1}""")
    ev("S.lancamentos.pop();cacheDados=null;render()")
    p.set_viewport_size({"width":360,"height":800})
    print("OK · duas colunas com 4, 5 e 6 fontes mais Gastos, nomes longos e Gastos no fim em 6 larguras")
    for anterior in [False,True]:
        if anterior:
            toque('.navega button[aria-label="Dia anterior"]')
        dia=ev('UI.dia')
        antes=ev('somaDia(UI.dia)')
        toque('.renda [data-f=gasto]')
        assert p.inner_text("#folha h3")=="Gasto" and not p.locator('#vForma').count()
        assert p.input_value("#vData")==dia
        p.fill('#vCustom','12.34')
        p.fill('#vNota','Gasolina')
        toque('#fConf')
        assert ev("""antes=>{
            const l=S.lancamentos.at(-1),d=somaDia(UI.dia);
            return l.fonte==='gasto' && l.data===UI.dia && l.valor===12.34 &&
              d.entrou===antes.entrou && d.saiu===r2(antes.saiu+12.34) &&
              d.sobrou===r2(antes.sobrou-12.34) &&
              $('.despesas b').textContent===fmt(d.saiu)
        }""",antes)
    print("OK · menos lança gasto no dia exibido, altera saída e sobra, preserva ganhos")
    ev("irPara('contas')")
    for seletor,slug in [('[data-conta]','inter'),('.cartao-banco','itau'),('[data-inv]','caixa')]:
        logo=p.locator(seletor+' img.banco')
        assert logo.get_attribute('src')=='assets/bancos/'+slug+'.png'
        assert logo.evaluate("async img=>{await img.decode();return img.naturalWidth>0}")
    assert ev("""['Caixa Poupança','Inter Gold','ITAU','Uber Conta','CDB Inter',
        'Internacional','Caixa de emergência','Inter ou Itaú'].map(nome=>identidadeBanco({nome}).nome)""")==[
        'Caixa','Inter','Itaú','Digio','Inter','','','']
    assert ev("identidadeBanco({banco:'Digio',nome:'Inter'}).nome==='Digio'")
    ev("S.contas[0].atualizadoEm=S.investimentos[0].atualizadoEm='2025-01-01'")
    for chave,seletor in [('contas','[data-conta]'),('cartoes','[data-edit-cartao]'),('investimentos','[data-inv]')]:
        toque(seletor)
        p.fill('#fBanco','Banco <Local> & Cia')
        toque('#fSalvar')
        assert ev("k=>S[k][0].banco==='Banco <Local> & Cia'",chave)
    assert ev("[S.contas[0],S.investimentos[0]].every(c=>c.atualizadoEm==='2025-01-01')")
    p.reload()
    p.wait_for_selector('[data-inv]')
    assert p.locator('.instituicao').all_inner_texts()==['Banco <Local> & Cia']*3
    ev("""Object.assign(S.investimentos[0],{ponteId:'123',banco:'Itaú',nome:'Reserva',valor:1234567.89});
       Object.assign(S.cartoes[0],{ponteId:'456',banco:'Digio',pagoCiclo:null,limite:4000,minimo:30,limiteDisponivel:1000,atualizadoEm:hojeISO()});
       S.contas[0].saldo=-200;render()""")
    assert p.is_visible('[data-paga-cartao]') and p.is_visible('[data-conta] .valor-neg')
    # Revisão 12: o disponível fica nos detalhes do cartão.
    p.locator('.detalhes-cartao summary').first.tap()
    assert 'Disponível' in p.inner_text('.cartao-banco')
    toque('[data-inv]')
    assert not p.is_editable('#fBanco')
    toque('#fSalvar')
    assert ev("S.investimentos[0].banco==='Itaú'&&S.investimentos[0].ponteId==='123'")
    ev("""importarJSON({transactions:[],bankAccounts:[{bank:'Caixa',balance:100}],
       creditCards:[{name:'Gold',bankName:'Inter'}],investments:[{name:'CDB',banco:'',institution:{name:'XP'},amount:30}]});render()""")
    assert ev("[S.contas[0].banco,S.cartoes[0].banco,S.investimentos[0].banco]")==['Caixa','Inter','XP']
    ev("Object.assign(S.investimentos[0],{nome:'CDB XP',institution:'XP'});render()")
    toque('[data-inv]')
    p.fill('#fBanco','')
    toque('#fSalvar')
    assert p.inner_text("[data-inv] .instituicao")=="Informar instituição"
    assert ev("!bancoInformado(S.investimentos[0]) && S.investimentos[0].semBancoManual")
    print("OK · logos, origem explícita e legada, edição, persistência, banco conectado e limites")
    def media(valores,media,dias):
        ev("""valores=>{
            S=estadoVazio(); UI.dia='2026-12-01';
            S.lancamentos=valores.map(([i,valor,fonte='uber',estado='confirmado'],id)=>({
                id:String(id),data:somaDias('2026-11-30',i),valor,fonte,estado}));
            irPara('hoje');
        }""",valores)
        toque('.semanaCard summary')
        assert p.inner_text('.media-dia b').replace('\xa0',' ')==media
        assert p.inner_text('.media-dia small')==dias
    media([[0,400],[1,400],[2,600]],'R$ 466,67','3 dias trabalhados')
    media([[0,40],[0,60],[1,8.86],[2,150,'gasto'],[3,200,'uber','pendente']],'—','0 dias trabalhados')
    media([[0,60],[0,40.01,'f99'],[1,100],[2,10,'gasto'],[0,50,'ajuste']],'R$ 150,01','1 dia trabalhado')
    print("OK · média na virada do mês, regra estrita em centavos, pendências, ajuste, gasto e divisor zero")
    assert not erros,erros
    browser.close()
