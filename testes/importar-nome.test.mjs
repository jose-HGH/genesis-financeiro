// O seletor de arquivo não filtra por extensão: o iPhone/Mac deixava cinza "fatura.ofx 2" (arquivo baixado
// de novo) e não dava para escolher. O tipo é descoberto pelo conteúdo. Dados inventados.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { iniciarServidor, abrirNavegador, abrirPainel, importarArquivo } from "./ambiente.mjs";

let servidor, browser;
before(async () => { servidor = await iniciarServidor(); browser = await abrirNavegador(); });
after(async () => { await browser?.close(); servidor?.srv.close(); });

const OFX = `OFXHEADER:100
DATA:OFXSGML
VERSION:102
<OFX><SIGNONMSGSRSV1><SONRS><STATUS><CODE>0</CODE></STATUS><FI><ORG>NU PAGAMENTOS S.A.</ORG><FID>260</FID></FI></SONRS></SIGNONMSGSRSV1>
<CREDITCARDMSGSRSV1><CCSTMTTRNRS><CCSTMTRS><CURDEF>BRL</CURDEF><CCACCTFROM><ACCTID>conta-ficticia</ACCTID></CCACCTFROM>
<BANKTRANLIST><DTSTART>20261108000000[-3:BRT]</DTSTART><DTEND>20261208000000[-3:BRT]</DTEND>
<STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20261110000000[-3:BRT]</DTPOSTED><TRNAMT>-5.01</TRNAMT><FITID>id-repetido</FITID><MEMO>IOF de compra internacional</MEMO></STMTTRN>
<STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20261110000000[-3:BRT]</DTPOSTED><TRNAMT>-143.38</TRNAMT><FITID>id-repetido</FITID><MEMO>LOJA FICTICIA ONLINE</MEMO></STMTTRN>
<STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20261112000000[-3:BRT]</DTPOSTED><TRNAMT>-49.90</TRNAMT><FITID>id-3</FITID><MEMO>MERCADO TESTE</MEMO></STMTTRN>
<STMTTRN><TRNTYPE>CREDIT</TRNTYPE><DTPOSTED>20261108000000[-3:BRT]</DTPOSTED><TRNAMT>300.00</TRNAMT><FITID>id-4</FITID><MEMO>Pagamento recebido</MEMO></STMTTRN>
</BANKTRANLIST><LEDGERBAL><BALAMT>-198.29</BALAMT><DTASOF>20261208000000[-3:BRT]</DTASOF></LEDGERBAL></CCSTMTRS></CCSTMTTRNRS></CREDITCARDMSGSRSV1></OFX>
`;

test("seletor sem filtro de extensão e OFX com nome \"fatura.ofx 2\" é lido", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "genesis-ofx-"));
  const arq = path.join(dir, "Nubank_2026-12-15.ofx 2");
  fs.writeFileSync(arq, OFX);
  const { ctx, page, erros } = await abrirPainel(browser, servidor.base);
  try {
    assert.equal(await page.getAttribute("#pdfFileInput", "accept"), null);
    const r = await importarArquivo(page, arq);
    assert.equal(r.erroTela, null);
    const valores = r.previa.linhas.map((l) => l.valor).sort((a, b) => a - b);
    assert.ok(valores.includes(5.01) && valores.includes(143.38), "duas compras com o mesmo FITID entram as duas");
    assert.ok(valores.includes(49.9));
    assert.deepEqual(erros, []);
  } finally { await ctx.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});
