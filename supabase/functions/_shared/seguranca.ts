// Revisão 14 (V6 e V7) · autorização das funções agendadas.
// Compara o Bearer recebido com a chave do projeto em tempo constante:
// os dois lados passam por SHA-256 (mesmo tamanho) e a diferença é
// acumulada byte a byte, sem sair cedo. Chave ausente no ambiente nunca
// autoriza (antes, "Bearer undefined" passaria onde faltasse a guarda).
export async function autorizado(
  req: Request,
  chave: string | undefined | null,
): Promise<boolean> {
  if (!chave) return false;
  const recebido = req.headers.get("Authorization") ?? "";
  const cod = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", cod.encode(recebido)),
    crypto.subtle.digest("SHA-256", cod.encode("Bearer " + chave)),
  ]);
  const x = new Uint8Array(a),
    y = new Uint8Array(b);
  let diferenca = 0;
  for (let i = 0; i < x.length; i++) diferenca |= x[i] ^ y[i];
  return diferenca === 0;
}

// Revisão 14 (Parte 2) · só se envia Web Push a serviços de push conhecidos.
// Sem isto, quem tem sessão podia gravar um endpoint qualquer (até da rede
// interna) e a função agendada faria um POST para lá a cada dia (SSRF cego).
// A mesma regra está no CHECK de inscricoes_push (revisao14-defesa.sql).
const SERVICOS_PUSH =
  /^https:\/\/(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)\//;
export function endpointPushValido(endpoint: unknown): boolean {
  return (
    typeof endpoint === "string" &&
    endpoint.length <= 1024 &&
    SERVICOS_PUSH.test(endpoint)
  );
}

// Lista vinda de um estado JSON gravado pelo cliente: o que não for lista
// vira lista vazia, para um estado malformado não derrubar a função inteira.
export function lista(valor: unknown): any[] {
  return Array.isArray(valor) ? valor : [];
}
