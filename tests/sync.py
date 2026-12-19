"""Executa o cliente de produção contra uma simulação local sem tráfego externo."""
from pathlib import Path
from subprocess import check_output
import sys
from hashlib import sha256
MIN = "--min" in sys.argv
ORIGEM="https://arthof09-ai.github.io/financas-na-estrada/"

from urllib.parse import urlsplit
from shutil import which
from playwright.sync_api import sync_playwright

def route(request):
    if not request.request.url.startswith(ORIGEM):
        return request.abort()
    path = Path(urlsplit(request.request.url[len(ORIGEM):]).path or 'index.html')
    if str(path) == 'assets/supabase.min.js':
        return request.fulfill(content_type="application/javascript",body="""
        let writes=0, leituraOk=true, gravacaoOk=true, corrida=false;
        const registro={estado:{settings:{metaMes:12000},lancamentos:[{id:"a",data:"2025-08-12",valor:8,fonte:"uber99",estado:"confirmado"}],anos:{"2024":{total:120}}},atualizado_em:"v1"};
        window.supabase={createClient:()=>({
          auth:{getSession:async()=>({data:{session:{user:{id:localStorage.teste||"a",email:"a@example.org"}}}}),onAuthStateChange(){}},
          from(tabela){
            let campos,rev,id;
            return {
              select(){return this},eq(k,v){if(k==="atualizado_em")rev=v;if(k==="user_id")id=v;return this},
              update(v){campos=v;return this},order(){return this},limit(){return {data:[]}},
              maybeSingle(){
               if(id!=="a")return {data:null};
               if(!campos)return leituraOk?{data:structuredClone(registro)}:{error:"offline"};
               writes++;
               if(!gravacaoOk)return {error:"escrita recusada"};
               if(corrida){corrida=false;registro.atualizado_em="v2";registro.estado.lancamentos.push({id:"b",valor:7,data:"2025-08-12",fonte:"f99",estado:"confirmado"})}
               if(rev!==registro.atualizado_em)return {data:null};
               Object.assign(registro,campos);
               return {data:structuredClone(registro)};
              }
            }
          }
        })};
        """)
    if not MIN and str(path)=="app.min.js":
        body=check_output(["node","--input-type=module","-e","import {fontes} from './fontes.mjs';process.stdout.write(fontes())"])
        return request.fulfill(body=body,content_type="application/javascript")
    if path.is_file():
        return request.fulfill(path=path)
    request.abort()

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=which("chromium"))
    page=browser.new_page(service_workers="block")
    page.route('**/*',route)
    errors=[]
    page.on("pageerror",lambda e:errors.append(e.stack))
    with page.expect_response(ORIGEM+"app.min.js") as resp:
        page.goto(ORIGEM)
    if MIN:
        body=resp.value.body()
        assert body==Path("app.min.js").read_bytes()
        print("OK · sincronização com app.min.js intacto · SHA256",sha256(body).hexdigest())
    else:
        print("OK · sincronização com os fontes")
    page.wait_for_function("() => (ultimaSyncOk!==null)",timeout=4000)
    ev=page.evaluate
    ev(Path("tests/legado.js").read_text())
    print("OK · normalização de três perfis legados e isolamento de registros inválidos")
    assert ev("writes===0&&S.anos['2024'].total===120&&S.lancamentos.length===1")
    ev("leituraOk=false;S.lancamentos[0].valor=10;guardar();sincronizarEntrada()")
    assert ev("!writes&&pendente")
    ev("leituraOk=true;gravacaoOk=false;sincronizarEntrada()")
    assert ev("writes===1&&pendente&&S.lancamentos[0].valor===10")
    ev("gravacaoOk=true;corrida=true;sincronizarEntrada()")
    assert ev("!pendente&&registro.estado.lancamentos.length===2&&registro.estado.lancamentos.find(l=>l.id==='a').valor===10")
    ev("""()=>{
        S.settings.metaMes=8900;S.settings.diasPlanejados=19;
        S.lancamentos.find(l=>l.id==='a').valor=34;
        S.lancamentos.push({id:'novo',data:'2025-09-08',valor:38,fonte:'uber',estado:'confirmado'});
        guardar();
        Object.assign(registro.estado.settings,{metaMes:9500,diasPlanejados:20});
        registro.estado.lancamentos.find(l=>l.id==='a').valor=41;
        return sincronizarEntrada()
    }""")
    assert ev("conflitos.length===3&&pendente&&registro.estado.settings.metaMes===9500")
    assert ev("registro.estado.lancamentos.some(x=>x.id==='novo')&&S.settings.metaMes===8900")
    ev("carregar();S.lancamentos.push({id:'depois',data:'2025-09-10',valor:12,fonte:'uber',estado:'confirmado'});guardar();sincronizarEntrada()")
    assert ev("conflitos.length===3&&registro.estado.lancamentos.some(x=>x.id==='depois')")
    ev("sincronizarEntrada({...conflitos.find(c=>c.caminho.at(-1)==='metaMes'),usar:'local'})")
    assert ev("registro.estado.settings.metaMes===8900&&conflitos.length===2")
    ev("sincronizarEntrada({...conflitos.find(c=>c.caminho.at(-1)==='diasPlanejados'),usar:'nuvem'})")
    assert ev("S.settings.diasPlanejados===20&&conflitos.length===1")
    ev("revisarConflito()")
    page.click('[data-resolver=local]')
    page.wait_for_function("() => (!pendente)",timeout=3000)
    assert ev("registro.estado.lancamentos.find(l=>l.id==='a').valor===34")
    ev("localStorage.teste='b'")
    page.reload()
    page.wait_for_function("() => (ultimaSyncOk!==null)",timeout=4000)
    assert ev("!S.lancamentos.length&&!S.settings.metaMes")
    ev("""()=>{
      localStorage.clear();
      localStorage.setItem("financasNaEstrada.v1",JSON.stringify({
        settings:{metaMes:12000},lancamentos:[{id:"offline",data:"2025-08-11",valor:30.15,fonte:"uber99",estado:"confirmado"}]
      }));
      localStorage.setItem("financas-lugar",JSON.stringify({secao:"calendario",dia:"2025-08-11",cal:{nivel:"mes",ano:"2025",mes:"2025-08"}}));
    }""")
    page.reload()
    page.wait_for_function("() => (ultimaSyncOk!==null)",timeout=4000)
    assert ev("UI.secao==='calendario'&&UI.dia==='2025-08-11'&&UI.cal.mes==='2025-08'")
    assert ev("registro.estado.lancamentos.length===2&&somaDia('2025-08-11').entrou===30.15")
    ev("localStorage.teste='b'")
    page.reload()
    page.wait_for_function("() => (ultimaSyncOk!==null)",timeout=4000)
    assert ev("!S.lancamentos.length&&UI.secao==='hoje'")
    ev(Path("tests/compat.js").read_text())
    print("OK · RPC ausente, erro de permissão e retomada de confirmação")
    print("OK · migração automática de lançamento pendente e lugar, sem compartilhamento")
    ev("""()=>{
        localStorage.clear();
        localStorage.setItem(LEGADO, "{");
    }""")
    page.reload()
    page.wait_for_function("() => (ultimaSyncOk!==null)",timeout=4000)
    assert ev("S.lancamentos.length===1 && !writes && localStorage.getItem(LEGADO)==='{' && !$('#avisoLegado').hidden")
    ev("""()=>{
        localStorage.clear();
        localStorage.teste="b";
        localStorage.setItem(LEGADO,JSON.stringify({lancamentos:[registro.estado.lancamentos[0],{id:"fora",data:"2025-08-12",valor:5,fonte:"uber",estado:"confirmado"}]}));
        vincularLegado(null);
    }""")
    page.reload()
    page.wait_for_function("() => (ultimaSyncOk!==null)",timeout=4000)
    assert ev("!S.lancamentos.length && !writes && !$('#avisoLegado').hidden")
    ev("localStorage.teste='a'")
    page.reload()
    page.wait_for_function("() => (ultimaSyncOk!==null)",timeout=4000)
    assert ev("registro.estado.lancamentos.length===2 && writes===1 && $('#avisoLegado').hidden")
    print("OK · cópia ilegível preservada e migração sem sessão após identificar a conta")
    ev("""()=>{
       localStorage.clear();
       localStorage.setItem(CHAVE,"{corrompida");
    }""")
    page.reload()
    page.wait_for_function("() => (ultimaSyncOk!==null)",timeout=4000)
    assert ev("!writes && S.lancamentos.length===1 && quarentenas().length===1 && !$('#recuperacao').hidden")
    with page.expect_download(timeout=4000) as arquivo:
        page.click("#recuperacao button")
    assert arquivo.value.path().read_text()=="{corrompida"
    ev("localStorage.teste='b'")
    page.reload()
    page.wait_for_function("() => (ultimaSyncOk!==null)",timeout=4000)
    assert ev("$('#recuperacao').hidden && !quarentenas().length && !writes")
    ev("""()=>{localStorage.teste='a';localStorage.setItem(LEGADO+'.a',JSON.stringify({estado:[],pendente:true}))}""")
    page.reload()
    page.wait_for_function("() => (ultimaSyncOk!==null)",timeout=4000)
    assert ev("!writes && quarentenas().length===2 && S.lancamentos[0].valor===8")
    ev("""()=>{
      const estado=structuredClone(S);
      estado.lancamentos.push({id:"offline",data:"2025-08-02",fonte:"uber",estado:"confirmado",valor:"1.234,56"});
      localStorage.setItem(CHAVE,JSON.stringify({estado,pendente:true,base:"inválida"}));
    }""")
    page.reload()
    page.wait_for_function("() => (ultimaSyncOk!==null)",timeout=4000)
    assert ev("writes===1 && quarentenas().length===3 && registro.estado.lancamentos.some(l=>l.id==='offline' && l.valor===1234.56)")
    assert ev("""numeroLegado('-1.234.567,80')===-1234567.8 && numeroLegado('1.234')===1.234 &&
         numeroLegado('12.34,56')===null && numeroLegado('1.234.567')===1234567""")
    print("OK · cópia 40 corrompida, download, isolamento, base danificada e valores pt-BR")
    ev("""()=>{
      localStorage.clear();
      localStorage.setItem(MARCA39,"{");
      localStorage.setItem(CHAVE+".pluggy","{");
      localStorage.setItem(CHAVE+".lugar",JSON.stringify({secao:"perfil",cal:{nivel:"mes",mes:3}}));
      limpando=true;
    }""")
    page.reload()
    page.wait_for_function("() => (ultimaSyncOk!==null)",timeout=4000)
    assert ev("UI.secao==='perfil' && UI.cal.nivel==='anos' && localStorage.getItem(MARCA39)==='{' && !writes")
    ev("""async()=>{
       const novo=structuredClone(S);
       novo.lancamentos.push({id:'outra',valor:101,data:'2025-08-12',fonte:'uber',estado:'confirmado'});
       localStorage.setItem(CHAVE,JSON.stringify({estado:novo,base:S,pendente:true}));
       await sincronizarEntrada()
    }""")
    assert ev("registro.estado.lancamentos.some(l=>l.id==='outra')")
    print("OK · calendário e chaves auxiliares inválidas, pendência de outra aba")
    ev(Path("tests/conciliacao.js").read_text())
    print("OK · dois aparelhos, mesmo Pix integral, divisão parcial, venda e lançamento independente")
    assert not errors,errors
    print("OK · entrada do build 39, leitura e escrita recusadas, corrida, conflito e segunda conta")
    browser.close()
