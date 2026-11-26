# Estrutura de dados de um caso

Cada caso é um arquivo JSON em `casos/`, registrado em `casos/index.json`. O motor (`js/motor.js`) lê o arquivo e a interface só mostra o que ele devolve. Mudar conteúdo **não exige mudar código**.

## Visão geral

```json
{
  "id": "marilene",
  "titulo": "Caso Marilene",
  "resumo": "…",
  "duracao_estimada": "10 a 15 minutos",
  "aviso_status": "Conteúdo em rascunho…",
  "etapas": ["Chegada", "Escuta e investigação", "Avaliação", "Decisão de cuidado", "Continuidade"],
  "paciente": { "nome": "Marilene", "idade": 50, "descricao_curta": "…", "avatar": { "pele": "#B07A57", "cabelo": "#3B2A22", "roupa": "#6E7FCF" } },
  "perfis": [ { "id": "enfermeira", "rotulo": "Enfermeira(o)", "descricao": "…", "inicio": "enf_inicio" } ],
  "ficha": { "phq9": { "rotulo": "PHQ-9", "texto": "17 pontos…", "fontes": ["linha_cuidado"] } },
  "nos": { "enf_inicio": { … } },
  "referencias": { "linha_cuidado": { "titulo": "Linha de cuidado SM na APS", "url": "https://…" } }
}
```

| Campo | Para que serve |
| --- | --- |
| `etapas` | Nomes das etapas, usados na barra de progresso. O `etapa` de cada nó é o número (1 a N). |
| `perfis` | Categorias que o participante escolhe com o Tutor digital. `inicio` é o primeiro nó daquela categoria. |
| `ficha` | O que o participante pode descobrir. Aparece em "O que você sabe" quando um nó ou uma opção o **revela**. Use `status: "provisorio"` e `nota` para dados ainda não confirmados. |
| `referencias` | Documentos da formação citados nas devolutivas, com link. |

## Nós (`nos`)

Cada nó é um momento do atendimento.

```json
"enf_escuta": {
  "etapa": 2,
  "tipo": "hub",
  "cenario": "Unidade de Saúde da Família · sala de acolhimento",
  "narracao": [ { "texto": "Marilene se senta.", "quando": { "veio_de_acs": false } } ],
  "falas": [ { "quem": "paciente", "texto": "Meu pai teve um AVC…" } ],
  "info": [ { "titulo": "Eixo 1 · Gravidade clínica", "itens": [ { "texto": "PHQ-9: 17", "quando": { "phq9": true } } ], "fontes": [] } ],
  "revela_ao_entrar": ["contexto"],
  "pergunta": "O que você quer entender melhor?",
  "tipo_interacao": "Identificar o que ainda precisa ser investigado",
  "status": "provisorio",
  "opcoes": [ … ]
}
```

| Campo | Na interface |
| --- | --- |
| `cenario` | Selo de data/local no meio da conversa. Só aparece quando muda. |
| `narracao` | Aviso amarelo centralizado (o que acontece na cena). |
| `falas` | Balões da paciente, com "digitando…". |
| `info` | Cartão informativo (ex.: os dois eixos da estratificação). Os itens podem ter `quando` e `alerta`. |
| `pergunta` / `tipo_interacao` | Título e subtítulo das respostas rápidas. |
| `tipo: "hub"` | Nó ao qual se volta várias vezes (exploração livre). Narração e falas só aparecem na primeira visita. |
| `tipo: "final"` | Desfecho (ver abaixo). |
| `status` | `provisorio`, `placeholder`, `validacao_obrigatoria` ou `conflito_fontes`. Gera um aviso "trecho em construção". |

## Opções

```json
{
  "id": "so_phq",
  "rotulo": "Aplicar só o PHQ-9 e a escala de humor",
  "requer": { "phq9": false },
  "set": { "sem_risco": true },
  "revela": ["phq9", "humor"],
  "respostas": [ { "quem": "narrador", "texto": "PHQ-9: 17 pontos." }, { "quem": "paciente", "texto": "…" } ],
  "feedbacks": [ … ],
  "proximo": "enf_resultados"
}
```

| Campo | Efeito |
| --- | --- |
| `rotulo` | Texto da alternativa. **Entre aspas curvas (“…”)** vira fala do profissional (balão verde). Sem aspas, vira **ação** (balão marcado "Ação"). |
| `requer` | Só mostra a opção se as condições baterem. Uma condição ausente vale `false`. |
| `set` | Grava marcadores (flags) no estado da partida. |
| `revela` | Adiciona itens à ficha e também grava cada chave como flag `true`. |
| `respostas` | O que acontece logo depois: `paciente` (balão) ou `narrador` (aviso). |
| `feedbacks` | Devolutiva enviada pelo Tutor digital (ver abaixo). |
| `proximo` | Nó seguinte. Pode ser o mesmo nó (hub) ou um anterior ("tente de novo"). |
| `sem_feedback` | Avança sem devolutiva (ex.: "Voltar ao caso"). |

**Laço "tente de novo" sem repetir a opção errada:** combine `set` e `requer` com a mesma flag:

```json
{ "id": "normalizar", "requer": { "normalizou": false }, "set": { "normalizou": true }, "proximo": "enf_escuta" }
```

## Devolutivas (`feedbacks`)

O motor usa **a primeira devolutiva cujo `quando` bate** e, se nenhuma bater, a que não tem `quando`. Assim a mesma escolha recebe comentários diferentes conforme o caminho anterior.

```json
"feedbacks": [
  { "quando": { "risco": false }, "tom": "parcial", "titulo": "Faixa coerente, segurança sem checagem", "texto": "…", "alternativa": "…", "fontes": ["linha_cuidado"] },
  { "tom": "adequada", "titulo": "Moderado", "texto": "…", "considerar": "…", "fontes": ["linha_cuidado", "fluxo_sts2"] }
]
```

| Campo | Papel (briefing §6) | Na interface |
| --- | --- | --- |
| `tom` | `adequada`, `parcial`, `rever` ou `neutra` | Cor e rótulo: "Caminho adequado", "Dá para avançar mais", "Vale rever", "Nota" |
| `titulo` | O que a escolha demonstra, em uma linha | Título da mensagem do tutor e da notificação |
| `texto` | O que foi adequado e por quê, e as consequências | Corpo |
| `considerar` | O que poderia ser mais investigado | "Para considerar:" |
| `alternativa` | Outra possibilidade e por quê | "Outra possibilidade:" |
| `placeholder` | Texto pendente de especialistas | Caixa tracejada "Pendente de validação" |
| `fontes` | Ids de `referencias` | Links "Base:" |

## Desfechos (`tipo: "final"`)

```json
"fim_moderado": {
  "tipo": "final", "etapa": 5,
  "titulo": "Cuidado estruturado na APS",
  "desfecho": ["…", "…"],
  "aprendizados": ["…"],
  "fontes": ["caso_marilene"],
  "continuar": { "rotulo": "Continuar o caso como enfermeira", "perfil": "enfermeira", "no": "enf_inicio" }
}
```

O `desfecho` aparece na conversa com a paciente. A síntese vai para o Tutor digital e reúne:

- o título do desfecho;
- a contagem por tom;
- os `aprendizados`;
- a lista de decisões;
- as referências citadas.

`continuar` é opcional e troca de categoria **mantendo as flags** (ex.: a ACS passa o caso para a enfermeira).

## Criar um caso novo

1. Copie `casos/marilene.json` e troque o conteúdo.
2. Registre o arquivo em `casos/index.json`. Hoje o primeiro da lista é o carregado.
3. Rode `npm run validar`.
4. Jogue todos os perfis no modo revisão.

## Regras de conteúdo

- Só personagens e situações fictícias.
- Toda conduta e devolutiva precisa de fonte em `referencias`. O que não tiver base deve ficar marcado como `placeholder` ou `provisorio`.
- Situações de risco (incluindo risco de suicídio) só saem do status `validacao_obrigatoria` depois da revisão por especialistas.
