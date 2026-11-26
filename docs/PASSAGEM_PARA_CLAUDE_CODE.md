# Passagem para o Claude Code — Jogo de casos SM na APS

Use junto com o briefing do jogo (`attachment.txt`). Este pacote traz o **conteúdo** do caso demonstrativo; o motor e a interface ainda não foram construídos.

## Regra principal

**Não inventar conteúdo clínico.** Tudo no caso vem das fontes listadas em `referencias` dentro do JSON. Onde faltava dado, o conteúdo está marcado como provisório ou placeholder (ver abaixo). Na dúvida, perguntar à Evelyn em vez de preencher.

## Decisões já tomadas com a Evelyn

| Decisão | Escolha |
| --- | --- |
| Caso demonstrativo | **Marilene**, lido do Google Doc “Caso Marilene” e dos “Roteiros de dramatização” |
| Quem joga | **O participante escolhe a categoria**: enfermeira, ACS, técnica de enfermagem ou médica. As opções mudam conforme o escopo de cada uma |
| Referência de estratificação | **Linha de cuidado SM na APS**: dois eixos (PHQ-9 + C-SSRS no Eixo 1; fatores sociais no Eixo 2, que podem elevar a faixa) |
| Devolutivas e risco | **Rascunho baseado nas fontes + ramo de risco de suicídio com placeholders** para os especialistas preencherem |

## Regras do cuidado no jogo (definição da coordenação, nov. 2026)

- O caso se passa em **Recife**.
- **Todas as categorias** (ACS, técnica de enfermagem, enfermeira, médica) aplicam **PHQ-9** e **Columbia** (risco de suicídio) e fazem o **acolhimento único**.
- Quem **precisar ou pedir mais de um acolhimento** é encaminhado pelo profissional ao **serviço de teleatendimento de saúde mental**, com encaminhamento combinado e a equipe mantendo o acompanhamento.
- A médica também começa pelo acolhimento e, depois do encaminhamento, avalia a indicação de medicação.
- Casos graves ou com risco alto seguem para a rede especializada e o fluxo de urgência.
- A matriz de competências STS2 está **desatualizada** nesse ponto e deixou de ser citada. As divergências sobre ACS e técnica listadas abaixo foram resolvidas por esta definição.

## O que está pronto

- `casos/marilene.json` — 35 nós, 9 desfechos, 4 perfis, ficha do paciente, 12 referências com links. Validado: todos os `proximo`, `revela` e `fontes` apontam para algo que existe.

### Caminhos narrativos (perfil enfermeira)

1. **Moderado direto**: escuta → instrumentos → estratificação moderada → acompanhamento estruturado (4 encontros) → encerramento. Desfecho do caso original (PHQ-9 17→8).
2. **Leve por engano**: classifica como leve → acolhimento breve → reavaliação em 2 semanas → reestratifica → entra no moderado com atraso (ou encerra cedo demais).
3. **Grave por engano**: encaminha ao CAPS → CAPS devolve → retoma na APS com matriciamento (ou fica “entre dois serviços”).
4. **Oportunidade perdida**: aconselha antes de escutar e deixa Marilene ir.
5. **Variante de risco** (hipotética, fora do caso original): treina a conduta diante de risco alto e volta ao caso.

ACS e técnica de enfermagem terminam encaminhando à enfermeira, com opção de **continuar o caso como enfermeira** (`continuar` no nó final; as flags `veio_de_acs` / `veio_de_tecnico` mudam a narração inicial). A médica entra como retaguarda clínica.

## Contrato do JSON (para o motor)

- `nos.<id>`: `etapa` (1–5, índice em `etapas`), `cenario`, `narracao[]` e `falas[]` (com `quando` opcional), `info[]` (painéis com itens condicionais e `alerta`), `pergunta`, `tipo_interacao`, `opcoes[]`, `revela_ao_entrar[]`, `status` opcional, `tipo` = `"hub"` ou `"final"`.
- `opcoes[]`: `rotulo`, `respostas[]` (quem: `paciente` | `narrador`), `revela[]` (chaves de `ficha`; também viram flags `true`), `set{}` (flags), `requer{}` (flags; ausente = `false`), `feedbacks[]`, `proximo`, `encerra`, `sem_feedback`.
- `feedbacks[]`: o motor usa **o primeiro cujo `quando` bate** (o último, sem `quando`, é o padrão). Campos: `tom` (`adequada` | `parcial` | `rever` | `neutra`), `titulo`, `texto`, `considerar`, `alternativa`, `placeholder`, `fontes[]`.
- Nós `hub` (`enf_escuta`, `acs_escuta`): o participante explora várias opções e volta ao mesmo nó; as opções somem via `requer`. A opção com `encerra: true` sai do hub.
- Laços “tente de novo” usam `set` + `requer` para a opção errada não reaparecer.
- Finais: `titulo`, `desfecho[]`, `aprendizados[]`, `fontes[]`, `continuar` opcional `{rotulo, perfil, no}` (mantém as flags).
- Mapeamento para o briefing §6: `texto` = o que a escolha demonstra e o que foi adequado; `considerar` = o que poderia ser melhor investigado; `alternativa` = alternativa possível e por quê.

## Conteúdo provisório ou pendente (precisa da equipe clínica)

Mostrar esses marcadores visualmente no jogo (selo de “rascunho”/“provisório”) e listar num modo de revisão.

1. **Resultado da escala de risco de Marilene** (`ficha.risco`, `status: provisorio`): o caso original não registra. Usei “risco não identificado” por ser compatível com o desfecho (acompanhada na APS), mas **precisa ser confirmado**.
2. **Variante de risco alto** (`risco_variante`, `status: validacao_obrigatoria`): fala da paciente e detalhamento do protocolo de segurança estão como `[placeholder]`. A conduta geral (acionar avaliação médica e fluxo de urgência; risco alto eleva para grave) vem da linha de cuidado e do fluxo STS2.
3. **Manejo de psicofármaco** (`med_psicofarmaco`, `status: placeholder`): o turno está marcado como “a criar” na trilha. Só usei os princípios do fluxo (evitar subdose, reavaliação, desmame, complementar ao psicossocial).
4. **Narrativas sem base no caso original** (`provisorio`): Marilene “segue cansada” na reavaliação de 2 semanas (`enf_leve_reavaliacao`) e o CAPS devolvendo o caso (`enf_grave_retorno`, inspirado em relato da síntese de Santos).
5. **Falas adaptadas**: as falas de Marilene saem dos roteiros de dramatização; algumas foram adaptadas ou encurtadas para caber na cena (ex.: “Me pediram pra passar aqui com você”, “Tá bom. Acho que eu preciso mesmo de ajuda”). O último trecho do folheto de encerramento estava cortado no documento e terminei em “pedir apoio na igreja”.
6. **Sobrecarga de cuidadora e insegurança financeira** não aparecem nominalmente no Eixo 2. Ficou como ponto para discussão, sem elevar a faixa.

## Divergências entre documentos (decidir qual vale)

- **ACS aplica escala?** A matriz de competências STS2 diz que não (identificação qualitativa). O fluxo de cuidado STS2 (tabela de objetivos) diz que aplica PHQ-9. O roteiro metodológico por categoria fala em SRQ-20. O jogo segue a matriz e mostra a divergência num placeholder (`acs_inicio` › `phq_acs`).
- **Técnica de enfermagem aplica escala?** Matriz: não. Fluxo STS2 (tabela de objetivos): aplica PHQ-9 e escala de risco. O jogo segue a matriz (`tec_proximo` › `phq_tec`).
- **Estratificação**: linha de cuidado (dois eixos, com faixa “sem risco”) × fluxo STS2 (faixa do PHQ-9 + trilho transversal). Seguimos a linha de cuidado, por decisão da Evelyn.

## O que falta construir

1. Motor do jogo separado do conteúdo (HTML/CSS/JS sem dependências), lendo `casos/*.json`.
2. Interface: avatar de Marilene (dados de cor em `paciente.avatar`), balões de fala, cartões de decisão, indicador das 5 etapas, devolutiva visual por `tom` (não punitiva), histórico de decisões, ficha “o que você já sabe” alimentada por `revela`, tela final com síntese (escolhas, aprendizados, referências), reiniciar e trocar de categoria.
3. Selos de `status` e um modo de revisão para a equipe clínica (mostra ids dos nós, fontes e placeholders).
4. Identidade ImpulsoGov: navy, coral, periwinkle, tipografia Inter. Responsivo e leve.
5. Validador de casos (links, referências, alcançabilidade, nenhum estado sem saída) — a checagem básica de links já passa.
6. Documentação da estrutura de dados e instruções para rodar localmente (o `fetch` do JSON precisa de servidor local, ex.: `python3 -m http.server`, ou uma versão em arquivo único).

## Fontes consultadas

Notion (filhas de “Qualificação e tutoria – SM na APS” e “Linha de cuidado SM na APS”): Linha de cuidado; STS2 Fluxo de cuidado; STS2 Matriz de competências; AIP 1 | Depressão; Roteiro AIP sessão única; Adaptação AIP 4 encontros; Roteiros metodológicos por categoria; Critérios de supervisão (escala 1 a 4); Guia de discussão de caso em supervisão; Exercícios com o caso Marilene; Síntese de experiência Santos turma 2; Visão geral da frente de Formação e Supervisão.
Google Drive: “Caso Marilene” e “Roteiros de dramatização – Caso Marilene”.
Links completos em `referencias` no JSON.
