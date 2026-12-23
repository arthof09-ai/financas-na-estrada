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
    print("Revisão 9 ·", "minificado" if mini else "fontes")
    assert ev("REVISAO_APP===18.1")
    paleta=ev("coresInstituicoes")
    assert len(paleta)==len(set(paleta.values()))==48
    assert ev("""marcasBancarias.every(([k,banco])=>{
      const b=identidadeBanco({banco});
      return b.arquivo===k && /^#[0-9a-f]{6}$/.test(b.cor) && b.cor===coresInstituicoes[k];
    })""")
    # Distância euclidiana no espaço OKLab, independente da ordem no gráfico.
    def lab(cor):
        def linear(c):
            a=c/255
            return ((a+.055)/1.055)**2.4 if a>.04045 else a/12.92
        r,g,b=map(linear,bytes.fromhex(cor[1:]))
        l=(.412221*r+.536333*g+.051446*b)**(1/3)
        m=(.211903*r+.680699*g+.107397*b)**(1/3)
        s=(.088302*r+.281719*g+.629979*b)**(1/3)
        return (.210454*l+.793618*m-.004072*s,1.977998*l-2.428592*m+.450594*s,.025904*l+.782772*m-.808676*s)
    cores={k:lab(v) for k,v in paleta.items()}
    menor=min(math.dist(a,b) for a,b in itertools.combinations(cores.values(),2))
    assert menor>.06
    for a,b in [('inter','itau'),('santander','bradesco'),('picpay','sicredi'),('caixa','btg')]:
        assert cores[a][0]-cores[b][0]>.10,(a,b)
    print(f"OK · 48 marcas, 1.128 pares, distância mínima em OKLab {menor:.3f} e quatro duplas com luminosidade distinta")

    def cabe():
        assert ev("""document.documentElement.scrollWidth<=innerWidth &&
          $$('.por-banco,.chave-banco,.nome-legenda,.numeros-banco,.abertura-banco,.identidade')
            .every(el=>el.scrollWidth<=el.clientWidth+1)"""),p.viewport_size

    def captura(nome,w,h):
        p.set_viewport_size({"width":w,"height":h})
        ev("window.scrollTo({top:0,behavior:'instant'})")
        ev("document.fonts.ready")
        ev("Promise.all($$('img.banco').map(i=>i.decode()))")
        cabe()
        if mini and '--capturas' in sys.argv:
            p.wait_for_timeout(400)  # Deixar acabar o realce nativo do toque.
            p.screenshot(path=f"docs/revisao9/{nome}.png")

    ev("""S.contas=['077','Itaú','Santander','Bradesco','PicPay','Sicredi','Caixa','BTG Pactual']
      .map((banco,i)=>({id:'cc'+i,nome:'Corrente',banco,saldo:[1000,1300,1500,1300,800,900,700,500][i]}));
      S.contas.push({id:'mais',nome:'Reserva',banco:'Banco Inter',saldo:100});
      S.investimentos=[
        {id:'i',nome:'CDB',banco:'Inter',valor:1000},
        {id:'j',nome:'XP',banco:'Caixa',ponteId:'x',instituicaoPonte:'Itaú Unibanco (Open Finance)',valor:600},
        {id:'k',nome:'Reserva',banco:'Pic Pay',valor:300}];
      S.cartoes=[{id:'c',nome:'Gold',banco:'Inter',fatura:1200,vencDia:17,final:'9876'}];
      irPara('contas')""")
    assert ev("""$('.soma-carteira strong').textContent===fmt(10000) &&
      $$('.composicao b').every((e,i)=>e.textContent===fmt([8100,1900][i]))""")
    assert ev("""$$('.chave-banco').length===8 && $$('.anel-carteira circle').length===8 &&
      $$('.chave-banco').every((e,i)=>{
        const k=['inter','itau','santander','bradesco','picpay','sicredi','caixa','btg'][i],
          valor=[2100,1900,1500,1300,1100,900,700,500][i],
          fatia=$$('[data-fatia]')[i], nome=marcasBancarias.find(([chave])=>chave===k)[1];
        return $('.nome-legenda',e).textContent===nome && $('img',e).src.endsWith('/'+k+'.png')
           && e.style.getPropertyValue('--cor-banco')===coresInstituicoes[k]
           && fatia.getAttribute('stroke')===coresInstituicoes[k]
           && Math.abs(parseFloat(fatia.getAttribute('stroke-dasharray'))-valor/100)<.56
           && $('b',e).textContent===fmt(valor) && $('.numeros-banco span',e).textContent===valor/100+'%';
      })""")
    assert ev("""$$('.identidade').length===13 && $$('.identidade').every(e=>{
      const k=$('img',e).src.split('/').pop().split('.')[0];
      return e.style.getPropertyValue('--cor-banco')===coresInstituicoes[k] &&
        getComputedStyle(e,'::before').backgroundColor===getComputedStyle($('.chave-banco:has(img[src$="/'+k+'.png"]) .marca-cor'),'::before').backgroundColor;
    })""")
    antes=ev("JSON.stringify(S)")
    captura('oito-instituicoes',1200,970)
    for w in [320,360,390,600,740,992,1400]:
        p.set_viewport_size({"width":w,"height":820})
        cabe()
    # Toque real em uma fatia a 30 graus do topo, sem disparar onclick por script.
    rect=p.locator('.anel-carteira').bounding_box()
    raio=rect['width']*49/120
    p.touchscreen.tap(rect['x']+rect['width']/2+raio/2,rect['y']+rect['height']/2-raio*math.cos(math.pi/6))
    assert ev("""$('.miolo b').textContent==='Inter' && $('.chave-banco').ariaPressed==='true' &&
      $$('.atenuada').length===7 && $$('.abertura-banco b').length===2 &&
      $$('.abertura-banco b').every((b,i)=>b.textContent===fmt([1100,1000][i]))""")
    p.locator('[data-banco-indice="1"]').press('Enter')
    assert ev("""$('.miolo b').textContent==='Itaú' && $$('.abertura-banco b').every((b,i)=>b.textContent===fmt([1300,600][i]))""")
    toque('[data-banco-indice="1"]')
    assert not p.locator('.atenuada,.abertura-banco').count()
    assert antes==ev("JSON.stringify(S)")
    print("OK · contas + aplicações, ponte, códigos, aliases, totais, proporções, cartão fora do saldo, toque, teclado e estado intacto")
    ev("S.contas=S.contas.filter(c=>!['cc4','cc5','cc6','cc7'].includes(c.id));S.investimentos.pop();render()")
    captura('laranjas-vermelhos',390,960)
    toque('.chave-banco')
    captura('inter-aberto',390,1020)
    assert ev("pendencias().includes(coresInstituicoes.inter) && pendencias().includes('9876')")
    toque('[data-edit-cartao]')
    assert ev("$('.previa-banco img').src.endsWith('/inter.png')")
    p.fill('#fBanco','Banco do Brasil')
    assert ev("$('.previa-banco span').style.getPropertyValue('--cor-banco')===coresInstituicoes.bb")
    toque('#fCanc')
    ev("""bancoPendentes=[{id:'tx',banco:'Banco Inter final 0012',valor:10,tipo:'CREDIT',data:'2026-12-17'}];irPara('lancamentos')""")
    assert ev("""$$('.selo-banco').some(e=>e.textContent.includes('final 0012') &&
        e.style.getPropertyValue('--cor-banco')===coresInstituicoes.inter)""")
    ev("bancoPendentes[0].banco='077';render()")
    assert ev("$$('.selo-banco').some(e=>e.textContent==='Inter · 077' && $('img',e).src.endsWith('/inter.png'))")
    ev("irPara('perfil')")
    toque("#configProduto summary")
    p.fill("#pBancoBolo","Itaú")
    assert ev("$('#pBancoBolo + .previa-banco span').style.getPropertyValue('--cor-banco')===coresInstituicoes.itau")
    ev("""S.contas=['BTG Pactual','Caixa','Sicredi','PicPay'].map((banco,i)=>({id:'n'+i,nome:'Conta',banco,saldo:[500,700,900,800][i]}));
      S.investimentos=[{id:'q',nome:'CDB',banco:'PicPay',valor:300}];irPara('contas')""")
    captura('verdes-azuis',390,960)
    assert ev("$('.chave-banco').style.getPropertyValue('--cor-banco')===coresInstituicoes.picpay")
    print("OK · cores estáveis ao reordenar, avisos, extrato, formulários, Perfil e largura de 320 a 1400 px")
    ev("""S.contas=[{id:'a',nome:'Conta',banco:'077',saldo:-50},{id:'b',nome:'Conta',banco:'Itaú',saldo:500}];
      S.investimentos=[];render()""")
    assert not p.locator('.anel-carteira,.numeros-banco span').count()
    assert ev("""$('.soma-carteira strong').textContent===fmt(450) && $$('.numeros-banco b')[1].textContent===fmt(-50)""")
    toque('[data-banco-indice="1"]')
    assert ev("$('.abertura-banco b').textContent===fmt(-50)")
    ev("S.contas.forEach(c=>c.saldo=0);render()")
    assert 'Sem saldo' in p.inner_text('.por-banco')
    ev("S.contas[0].saldo=.1;S.investimentos=[{id:'s',nome:'Fundo',banco:'Banco Inter',valor:.2}];render()")
    assert ev("""$$('[data-fatia]').length===1 && $('.numeros-banco span').textContent==='100%' &&
      $('.numeros-banco b').textContent===fmt(.30) && $$('.numeros-banco span')[1].textContent==='0%'""")
    ev("S.contas.push({id:'c',nome:'Conta',banco:'Inter',saldo:-.4},{id:'d',nome:'Conta',banco:'Inter',saldo:.3});render()")
    toque('.chave-banco')
    assert ev("$('.abertura-banco b').textContent===fmt(0)")
    ev("S.contas[1].saldo=3000;render()")
    assert p.locator('.numeros-banco span').all_inner_texts()==['>99,9%','<0,1%']
    ev("""S.contas=[{id:'x',nome:'Conta',banco:'<img onerror=alert()> Banco Árvore',saldo:10},
      {id:'y',nome:'Conta',banco:'Z'.repeat(80),saldo:25}];
      S.investimentos=[{id:'z',nome:'Reserva · CDB XP',valor:15}];render()""")
    assert ev("""!$('.chave-banco img') && $$('.chave-banco').length===3 &&
      $('.por-banco').textContent.includes('<img onerror=alert()>') && $('.por-banco').textContent.includes('Sem instituição') &&
      identidadeBanco({banco:'ÁRVORE'}).cor===identidadeBanco({banco:'árvore'}).cor""")
    toque('.chave-banco')
    p.set_viewport_size({"width":320,"height":740})
    cabe()
    ev("S.contas=[{id:'p',banco:'Inter',saldo:.004},{id:'q',banco:'Itaú',saldo:.004}];S.investimentos=[];render()")
    assert 'frações' in p.inner_text('.explica-saldos') and not p.locator('[data-fatia]').count()
    ev("S.contas=[];S.investimentos=[];render()")
    assert not p.locator('.por-banco').count() and p.is_visible('[data-acionar=addConta]')
    ev("S.contas=marcasBancarias.map(([id,banco],i)=>({id,banco,nome:'Conta',saldo:1000000+i}));render()")
    assert p.locator('.chave-banco').count()==p.locator('[data-fatia]').count()==48
    cabe()
    print("OK · saldo negativo, zero, centavos, fração mínima, nome longo, HTML escapado, origem ausente, carteira vazia e 48 bancos juntos")
    print(ev("""()=>{
      let seed=90017;
      const rand=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n);
      const before=JSON.stringify(S);
      for(let j=0;j<500;j++){
        const contas=[],invs=[],totais=new Map();
        for(let i=0;i<1+j%90;i++){
          const [k,nome]=marcasBancarias[rand(48)];
          const cents=rand(9999999)-(j%2?5000000:0);
          totais.set(k,(totais.get(k)||0)+cents);
          if(i%2) contas.push({banco:nome,saldo:cents/100});
          else invs.push({ponteId:'X',instituicaoPonte:nome,banco:'XP',valor:cents/100});
        }
        const grupos=composicaoPorBanco(contas,invs);
        if(grupos.length!==totais.size || grupos.some(g=>Math.round(g.valor*100)!==totais.get(g.arquivo))) throw Error(j);
        const total=[...totais.values()].reduce((a,b)=>a+b,0);
        const temGrafico=graficoBancos(grupos,total/100).includes('anel-carteira');
        if(temGrafico!==(total>0 && Math.min(...totais.values())>=0))throw Error('anel '+j);
      }
      if(before!==JSON.stringify(S))throw Error('estado');
      return 'OK · 500 carteiras determinísticas, semente 90017, comparação independente em centavos';
    }"""))
    print(ev("""()=>{
      const bot=$$('.chave-banco');
      for(const [i,b] of bot.entries()){
        b.click()
        if($('.miolo b').textContent!==$('.nome-legenda',b).textContent ||
            $('#dados-instituicao strong').textContent!==$('.nome-legenda',b).textContent ||
            $$('.atenuada').length!==47 || $('[data-fatia]:not(.atenuada)').dataset.fatia!==String(i))
              throw Error(i);
        if($('#dados-instituicao').getBoundingClientRect().y < b.getBoundingClientRect().bottom) throw Error('sobreposto '+i)
      }
      return 'OK · seleções sucessivas das 48 marcas a 320 px, centro, legenda, posição dos detalhes e fatia';
    }"""))
    assert not erros,erros
    browser.close()
