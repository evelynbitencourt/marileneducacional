// Checa a estrutura de um caso: ligações, referências, nós inalcançáveis.
// Uso: node ferramentas/validar-caso.mjs [casos/marilene.json]
import { readFileSync } from 'node:fs';
import { validarCaso } from '../js/motor.js';
const arq = process.argv[2] || 'casos/marilene.json';
const r = validarCaso(JSON.parse(readFileSync(arq, 'utf8')));
console.log(`${arq}: ${r.nos} nós, ${r.finais} desfechos`);
r.erros.forEach(e => console.log('ERRO  ', e));
r.avisos.forEach(a => console.log('aviso ', a));
console.log(r.erros.length ? `${r.erros.length} erro(s)` : 'Sem erros.');
process.exit(r.erros.length ? 1 : 0);
