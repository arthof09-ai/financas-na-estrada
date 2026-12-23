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
    print("Revisão 10 ·", "minificado" if mini else "fontes")
    assert ev("REVISAO_APP===18.1")
    # Revisão 10.5: o nome do produto vendido não pode ser escondido pelo
    # nome dos cadastros (as duas funções tinham o mesmo nome na revisão 10).
    assert ev("nomeProduto()==='bolo de pote' && nomeProdutoTitulo()==='Bolo de pote' && nomeCadastro({nome:'MeuPluggy · 12345'})==='12345'")
    ev("S.settings.produtoNome='brigadeiro'")
    assert ev("nomeProduto()==='brigadeiro'")
    ev("S.settings.produtoNome='bolo de pote'")
    def sem_agregador(onde="body"):
        texto=p.inner_text(onde)
        assert "pluggy" not in texto.lower(), texto
        assert ev("![...document.querySelectorAll('input,select,textarea')].some(e=>/pluggy/i.test(e.value))")
    # Forma dos dados reais do dono em 18/12 às 06:00: banco="MeuPluggy" em tudo.
    ev("""S.contas=[
        {id:'carga0031',nome:'Caixa · Poupança final 3605-0',banco:'MeuPluggy',instituicaoPonte:'MeuPluggy',ponteId:'pluggy-contas-cx',final:'36050',saldo:350.21,atualizadoEm:'2026-12-18'},
        {id:'carga0032',nome:'Inter · Corrente final 4726-5',banco:'MeuPluggy',instituicaoPonte:'MeuPluggy',ponteId:'pluggy-contas-in',final:'47265',saldo:1200,atualizadoEm:'2026-12-18'},
        {id:'carga0033',nome:'Itaú',banco:'MeuPluggy',instituicaoPonte:'MeuPluggy',ponteId:'pluggy-contas-it',saldo:640,atualizadoEm:'2026-12-18'},
        {id:'manual-digio',nome:'Digio Uber Conta',banco:'MeuPluggy',instituicaoPonte:'MeuPluggy',ponteId:'pluggy-contas-dg',saldo:212.5,atualizadoEm:'2026-12-18'}];
      S.cartoes=[{id:'manual',nome:'Inter Gold',banco:'MeuPluggy',instituicaoPonte:'MeuPluggy',ponteId:'pluggy-cartoes-cart',final:'2345',vencDia:19,fatura:414,atualizadoEm:'2026-12-18'}];
      S.investimentos=[];
      irPara('contas')""")
    antes=ev("JSON.stringify(S)")
    ordem=['inter','itau','caixa','digio']; valores=[1200,640,350.21,212.5]
    assert ev("""(([ordem,valores])=>$$('.chave-banco').length===4 && $$('[data-fatia]').length===4 &&
      $$('.chave-banco').every((e,i)=>{
        const k=ordem[i], nome=marcasBancarias.find(([c])=>c===k)[1];
        return $('.nome-legenda',e).textContent===nome && $('img',e).src.endsWith('/'+k+'.png') &&
          $$('[data-fatia]')[i].getAttribute('stroke')===coresInstituicoes[k] && $('b',e).textContent===fmt(valores[i]);
      }))""",[ordem,valores])
    assert ev("$('.soma-carteira strong').textContent===fmt(2402.71)")
    # Cada conta com a própria logo; nenhuma inicial genérica no lugar da marca.
    assert ev("""$$('.ativos .identidade').length===4 && !$('.ativos span.marca.banco') &&
      $$('.ativos .identidade img').map(i=>i.src.split('/').pop()).join()==='caixa.png,inter.png,itau.png,digio.png' &&
      $$('.ativos .instituicao').map(e=>e.textContent).join()==='Caixa,Inter,Itaú,Digio'""")
    sem_agregador()
    if mini and '--capturas' in sys.argv:
        ev("window.scrollTo({top:0,behavior:'instant'})")
        ev("Promise.all($$('img.banco').map(i=>i.decode()))")
        p.set_viewport_size({"width":390,"height":1100})
        p.wait_for_timeout(300)
        p.screenshot(path="docs/revisao10/contas-dados-reais.png")
        p.set_viewport_size({"width":320,"height":740})
    toque('[data-banco-indice="2"]')
    assert ev("$('.miolo b').textContent==='Caixa' && $$('.abertura-banco b')[0].textContent===fmt(350.21)")
    toque('[data-banco-indice="2"]')
    assert antes==ev("JSON.stringify(S)")
    print("OK · forma real: 4 logos, 4 fatias (Inter, Itaú, Caixa, Digio), totais e nenhum agregador em Contas")

    # Cartão e aviso de fatura.
    assert ev("$('.cartoes .identidade img, .identidade img[src$=\"/inter.png\"]') !== null")
    assert ev("!/pluggy/i.test(pendencias()) && pendencias().includes('inter.png') && pendencias().includes('Inter Gold')")
    # Formulários: instituição reconhecida no cadastro, somente leitura na ponte.
    toque('[data-conta="carga0031"]')
    assert ev("$('#fBanco').value==='Caixa' && $('#fBanco').readOnly && $('#fNome').value==='Caixa · Poupança final 3605-0' && $('.previa-banco img').src.endsWith('/caixa.png')")
    sem_agregador('.modal') if p.locator('.modal').count() else None
    toque('#fCanc')
    toque('[data-edit-cartao]')
    assert ev("$('#fBanco').value==='Inter' && $('#fBanco').readOnly && $('.previa-banco img').src.endsWith('/inter.png')")
    assert ev("![...document.querySelectorAll('input')].some(e=>/pluggy/i.test(e.value))")
    toque('#fCanc')
    assert antes==ev("JSON.stringify(S)")
    print("OK · cartão, aviso de fatura e formulários de conta e cartão sem agregador, estado intacto")

    # Extrato: o rótulo do movimento vem da conta ligada quando o gravado é o agregador.
    ev("""bancoPendentes=[
      {id:'t1',banco:'MeuPluggy',account_id:'cx',valor:-10,tipo:'DEBIT',data:'2026-12-17',descricao:'COMPRA',fonte_sugerida:'gasto'},
      {id:'t2',banco:'MeuPluggy',account_id:'dg',valor:50,tipo:'CREDIT',data:'2026-12-17',descricao:'REPASSE',fonte_sugerida:'uber99'},
      {id:'t3',banco:'MeuPluggy',account_id:'apagada',valor:5,tipo:'CREDIT',data:'2026-12-17',descricao:'SEM CONTA',fonte_sugerida:'outros'},
      {id:'t4',banco:'077',account_id:'in',valor:7,tipo:'CREDIT',data:'2026-12-17',descricao:'PIX',fonte_sugerida:'pix'}];
      irPara('lancamentos')""")
    assert ev("""(()=>{const s=$$('.selo-banco').map(e=>[e.textContent,$('img',e)?.src.split('/').pop()]);
      return JSON.stringify(s)===JSON.stringify([['Caixa','caixa.png'],['Digio','digio.png'],['Inter · 077','inter.png']]);})()"""), ev("$$('.selo-banco').map(e=>e.textContent)")
    assert ev("fontePadraoTx(bancoPendentes[1])==='uber' && arquivoTx(bancoPendentes[1])==='digio'")
    sem_agregador()
    print("OK · extrato com instituição da conta ligada, COMPE preservado, Uber Conta e movimento sem conta sem rótulo")

    # Um campo que não casa nunca esconde outro que casa; emissor não vira custódia.
    ev("""S.contas=[{id:'m1',nome:'Itaú · Corrente',banco:'Banco Desconhecido',saldo:10},
        {id:'m2',nome:'Conta',banco:'Banco Desconhecido',saldo:20},
        {id:'m3',nome:'MeuPluggy · 12345',banco:'MeuPluggy',instituicaoPonte:'Meu Pluggy',ponteId:'pluggy-contas-z',saldo:30}];
      S.investimentos=[{id:'v1',nome:'Reserva · CDB XP',banco:'Cooperativa Local',valor:40},
        {id:'v2',nome:'Inter · CDB',banco:'MeuPluggy',ponteId:'pluggy-investimentos-v2',instituicaoPonte:'MeuPluggy',valor:50}];
      S.cartoes=[];irPara('contas')""")
    assert ev("""identidadeBanco(S.contas[0]).arquivo==='itau' && identidadeBanco(S.contas[1]).nome==='Banco Desconhecido' &&
      identidadeBanco(S.contas[2]).nome==='' && identidadeBanco(S.investimentos[0],true).nome==='Cooperativa Local' &&
      identidadeBanco(S.investimentos[1],true).arquivo==='inter'""")
    assert 'Sem instituição' in p.inner_text('.por-banco')
    assert ev("$$('.ativos .identidade small').some(e=>e.textContent.includes('12345'))")
    sem_agregador()
    toque('[data-conta="m3"]')
    assert ev("$('#fBanco').value==='' && $('#fNome').value==='12345'")
    toque('#fCanc')
    for w in [320,390,1400]:
        p.set_viewport_size({"width":w,"height":820})
        assert ev("document.documentElement.scrollWidth<=innerWidth")
    # Catálogo: o agregador nunca é instituição, em nenhuma grafia.
    assert ev("""['MeuPluggy','Meu Pluggy','meu-pluggy','PLUGGY','Pluggy'].every(b=>identidadeBanco({banco:b}).nome==='' && seloBanco({banco:b})==='')""")
    # Perfil "Carteira real" do modo de teste, escolhido pelos toques do dono:
    # botão "Modo de teste" no topo → "Carteira real" → Contas.
    p.set_viewport_size({"width":320,"height":740})
    ev("irPara('hoje')")
    toque('button.teste[data-go="perfil"]')
    assert ev("$$('[data-demo]').map(b=>b.textContent).join()")=="Completo,Semanal,Só Uber,Carteira real"
    assert ev("document.documentElement.scrollWidth<=innerWidth && $('.seg').scrollWidth<=$('.seg').clientWidth+1")
    if mini and '--capturas' in sys.argv:
        p.screenshot(path="docs/revisao10/escolher-perfil.png")
    p.locator('[data-demo="3"]').tap()
    p.wait_for_function("() => (perfilDemo===3 && S.contas.length===4 && !navegando && !agendado)")
    assert ev("""S.contas.length===4 && S.contas.every(c=>c.banco==='MeuPluggy' && c.instituicaoPonte==='MeuPluggy') &&
      S.contas.map(c=>c.nome).join('|')==='Caixa · Poupança final 3605-0|Inter · Corrente final 4726-5|Itaú|Digio Uber Conta' &&
      S.cartoes.length===3 && [...S.contas,...S.cartoes].every(c=>c.banco==='MeuPluggy' && c.instituicaoPonte==='MeuPluggy' && !('instituicao' in c) && c.ponteId) &&
      S.cartoes.map(c=>[c.id,c.nome,c.final,c.vencDia].join('/')).join('|')===
        'carga0034/Caixa Visa Gold/4380/28|pluggy-cartoes-demo-inter/Inter MASTERCARD/6607/12|pluggy-cartoes-demo-itau/Itaú MASTERCARD/4668/10' && !S.investimentos.length""")
    toque('.barra-baixo [data-go="hoje"]')
    assert ev("UI.secao==='hoje' && !!$('.hero')")
    sem_agregador()
    toque('.barra-baixo [data-go="contas"]')
    ordem=['caixa','inter','itau','digio']; valores=[1240,860.35,415.9,212.5]
    assert ev("""(([ordem,valores])=>$$('.chave-banco').length===4 && $$('[data-fatia]').length===4 &&
      $$('.chave-banco').every((e,i)=>{
        const k=ordem[i], nome=marcasBancarias.find(([c])=>c===k)[1];
        return $('.nome-legenda',e).textContent===nome && $('img',e).src.endsWith('/'+k+'.png') &&
          e.style.getPropertyValue('--cor-banco')===coresInstituicoes[k] &&
          $$('[data-fatia]')[i].getAttribute('stroke')===coresInstituicoes[k] && $('b',e).textContent===fmt(valores[i]);
      }))""",[ordem,valores])
    assert ev("$('.soma-carteira strong').textContent===fmt(2728.75) && !$('.ativos span.marca.banco')")
    assert ev("$$('img.banco').filter(i=>/(inter|itau)\\.png$/.test(i.src)).length>=4")
    sem_agregador()
    if mini and '--capturas' in sys.argv:
        ev("window.scrollTo({top:0,behavior:'instant'})")
        ev("Promise.all($$('img.banco').map(i=>i.decode()))")
        p.set_viewport_size({"width":390,"height":1500})
        p.wait_for_timeout(300)
        p.screenshot(path="docs/revisao10/perfil-carteira-real.png")
        p.locator('#tela-contas .identidade img[src$="/caixa.png"]').nth(1).scroll_into_view_if_needed()
        p.wait_for_timeout(300)
        p.screenshot(path="docs/revisao10/perfil-carteira-real-cartoes.png")
        p.set_viewport_size({"width":320,"height":740})
    # Nenhum atraso inventado nos cartões do exemplo.
    assert ev("S.cartoes.every(c=>!vencimentoCartao(c,hojeISO()).estado || vencimentoCartao(c,hojeISO()).estado!=='atrasado')")
    # Os três cartões reais com a logo e a cor do banco; nenhum cartão inventado.
    assert ev("""S.cartoes.map(c=>identidadeBanco(c).arquivo).join()==='caixa,inter,itau' &&
      ['caixa','inter','itau'].every(k=>$$('#tela-contas .identidade').filter(e=>$('img',e)?.src.endsWith('/'+k+'.png')).length===2)""")
    toque('.barra-baixo [data-go="lancamentos"]')
    assert ev("$$('.selo-banco').some(e=>e.textContent==='Digio' && $('img',e).src.endsWith('/digio.png'))")
    sem_agregador()
    # Perfil e guia "Conectar banco": o serviço de conexão nunca é nomeado,
    # nem nos trechos ocultos no modo de teste; o link continua no guia.
    ev("irPara('perfil')")
    p.wait_for_function("() => (!navegando && !agendado && !!$('#verTutorial'))")
    assert "pluggy" not in ev("$('#tela-perfil').textContent").lower()
    toque('#verTutorial')
    for _ in range(6):
        assert "pluggy" not in ev("$('#modal').textContent").lower()
        if ev("$('#guiaSeguir').textContent.includes('Concluir')"): break
        toque('#guiaSeguir')
    toque('#guiaSeguir')
    fonte=Path("app.min.js").read_text() if mini else check_output(["node","--input-type=module","-e","import {fontes} from './fontes.mjs';process.stdout.write(fontes())"]).decode()
    import re
    # Texto entre etiquetas HTML; trechos com sinais de código são expressões, não texto.
    visiveis=[t for t in re.findall(r">([^<>]*)<", fonte) if "pluggy" in t.lower() and not re.search(r'[(){}="]', t)]
    assert not [t for t in re.findall(r'"([^"\n]{0,200})"', fonte) if re.search(r"(?i)\bmeu ?pluggy\b|\bpela pluggy\b", t) and " " in t]
    assert not visiveis, visiveis
    assert 'href="https://meu.pluggy.ai/"' in fonte
    # Os outros perfis continuam como estavam.
    ev("irPara('perfil')")
    p.wait_for_function("() => (!navegando && !agendado && !!$('[data-demo=\"0\"]'))")
    p.locator('[data-demo="0"]').tap()
    p.wait_for_function("() => (perfilDemo===0 && S.contas.length===1 && !navegando && !agendado)")
    assert ev("S.contas.length===1 && S.contas[0].banco==='Inter' && S.cartoes[0].nome==='Cartão principal' && S.investimentos[0].banco==='Caixa'")
    print("OK · perfil de teste \"Carteira real\": escolhido por toque, forma exata de produção, 4 logos, 4 fatias e cores, sem agregador em Hoje, Contas, Extrato, Perfil e guia de conexão")
    assert not erros, erros
    print("OK · campo que casa vence, nome manual mantido, emissor não decide, agregador nunca é instituição e 320 a 1400 px")
    p.unroute_all(behavior="ignoreErrors")
    browser.close()
