# Simulador de casos · Saúde mental na APS

Protótipo de jogo de simulação clínica para a trilha de formação do PROAPS. A interface imita um app de mensagens: o atendimento acontece numa conversa só, como um grupo com a **paciente simulada** (Marilene), o **Tutor digital** e você.

- O Tutor dá as boas-vindas e pede a categoria profissional. O caso se passa em Recife.
- Em todas as categorias você escuta, aplica PHQ-9 e Columbia, estratifica e conduz o acolhimento único. Quem precisa de mais de um acolhimento é encaminhado ao teleatendimento de saúde mental.
- Você conduz o atendimento escolhendo as respostas rápidas, que ficam no lugar do teclado. Falas viram balão verde; ações (aplicar escala, encaminhar) aparecem marcadas como "Ação".
- Depois de cada escolha, o Tutor responde **na própria conversa**, citando a sua mensagem, com a cor da devolutiva (✓ adequado, ! dá para avançar, ↺ vale rever). A sua mensagem também ganha essa reação; tocar nela leva até o comentário.
- No fim, o Tutor manda a síntese e oferece refazer ou trocar de categoria.

No celular, a tela segue o padrão do app de mensagens no telefone: abre direto na conversa, com seta para a lista de conversas, menu ⋮ (dados do caso, reiniciar, trocar de categoria, tema, sobre), campo de mensagem arredondado com botão verde e barra de navegação na lista. O botão **Ver conversa** recolhe as respostas para ler o histórico; tocar no campo de mensagem as traz de volta.

> Situações fictícias. O conteúdo clínico está em **rascunho para validação** da equipe clínica. Não usar como apoio à decisão em atendimentos reais.

## Rodar localmente

Os casos são carregados por `fetch`, então o simulador precisa de um servidor. Abrir o `index.html` direto do disco não funciona.

```bash
python3 -m http.server 8080
# ou
npm run dev
```

Depois, abra http://localhost:8080.

Para testes automáticos, `?rapido` remove as animações (http://localhost:8080/?rapido).

## Publicar no Netlify

O site é estático e não tem etapa de build.

1. Suba esta pasta para um repositório no GitHub.
2. No Netlify: **Add new site → Import an existing project → GitHub** e escolha o repositório.
3. Deixe o build command vazio e o publish directory como `.`. O `netlify.toml` já configura isso.

Também dá para arrastar a pasta inteira em https://app.netlify.com/drop.

Cada `git push` na branch principal republica o site.

## Estrutura

```
index.html                 estrutura da tela (lista, conversa, painel de dados)
css/app.css                visual (tokens de cor claro/escuro no topo)
js/motor.js                motor do jogo: estado, condições, navegação, validação (sem DOM)
js/ui.js                   interface: conversas, mensagens, notificações, painel
casos/index.json           lista de casos (o primeiro é carregado)
casos/marilene.json        caso demonstrativo
ferramentas/validar-caso.mjs  checagem do caso pela linha de comando
docs/ESTRUTURA_DE_DADOS.md como escrever um caso
docs/PASSAGEM_PARA_CLAUDE_CODE.md decisões, fontes e pendências do conteúdo
```

## Editar ou criar casos

O conteúdo fica todo no JSON. Para mudar textos, alternativas, devolutivas ou caminhos, não é preciso mexer no código. O formato está em `docs/ESTRUTURA_DE_DADOS.md`.

Depois de editar, rode a checagem:

```bash
npm run validar            # ou: node ferramentas/validar-caso.mjs casos/marilene.json
```

Ela aponta ligações quebradas, referências inexistentes e nós inalcançáveis.

## Modo revisão (equipe clínica)

Para ligar, clique no nome do contato ou no ícone de ficha e marque **Modo revisão** no painel "Dados do caso". O modo:

- mostra o id de cada nó e de cada alternativa, com o destino (`id → próximo`);
- marca trechos provisórios, a criar ou com fontes divergentes;
- roda a checagem do caso e lista erros e avisos.

## Testar

Roteiro sugerido:

- Jogar o caso inteiro em cada categoria (enfermeira, ACS, técnica de enfermagem, médica).
- Testar os desfechos alternativos da enfermeira:
  - classificar como leve;
  - classificar como grave;
  - aconselhar logo de início e deixar a paciente ir.
- Testar a variante de risco alto: depois de aplicar a escala de risco, escolher "Treinar uma variante".
- Testar também no celular.

## Visual

O layout e as cores seguem o WhatsApp Web para que o protótipo pareça familiar. Não há logo, nome nem ícones da marca. Antes de publicar para fora da equipe, avaliar se mantém essa aparência ou adota a identidade do PROAPS.
