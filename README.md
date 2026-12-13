# Criptograma — Desafio de palavras

Gerador e jogo de criptogramas temáticos (palavras **bíblicas**, **animais** e **plantas e natureza**).
Roda 100% no navegador (React + TypeScript + Vite), sem back-end, sem APIs e sem serviços de terceiros.
O banco de palavras são arquivos JSON do próprio repositório; o histórico e o progresso ficam no LocalStorage.
Publicação exclusiva via **GitHub Pages + GitHub Actions**.

## Estado do banco de palavras

As cotas mínimas (500 palavras únicas por tamanho, 5 a 8 letras) **foram atingidas**, e o validador (`npm run validate`, modo estrito) confirma:

| Tamanho | Bíblicas | Animais | Plantas e natureza | Total | Meta |
|---|---:|---:|---:|---:|---:|
| 4 letras (auxiliar) | 167 | 34 | 68 | **269** | — |
| 5 letras | 331 | 73 | 154 | **558** | 500 |
| 6 letras | 306 | 90 | 151 | **547** | 500 |
| 7 letras | 301 | 65 | 182 | **548** | 500 |
| 8 letras | 235 | 75 | 191 | **501** | 500 |

Total: **2.423** palavras (2.154 de 5 a 8 letras + 269 do banco auxiliar). Nada foi inventado nem criado por variação gramatical para encher cota.
O banco de **8 letras tem só 1 palavra de folga**: se você remover entradas desse tamanho, o `build` volta a falhar até repor.

**O que o validador garante:** estrutura dos registros; ids e palavras únicos (também após normalização); tamanho correto; categoria permitida; livro bíblico dentro dos 66 do cânon protestante (apócrifos são rejeitados); dica presente, que **não contém a resposta** e que **não é igual à de outra palavra**.
**O que ele NÃO garante:** que cada fato esteja certo. Palavras, dicas e referências foram escritas sem acesso à internet, a partir de conhecimento do assistente; a referência bíblica tem granularidade de capítulo, `sourceUrl` está vazio, e em animais/plantas `reference` traz o nome científico ou o táxon. **Faça uma revisão humana por amostragem antes de divulgar.** Os pontos de maior risco são nomes genealógicos pouco conhecidos e nomes científicos.

### Decisões de curadoria que merecem a sua revisão
A regra do projeto proíbe palavras de outras categorias. Estes grupos são defensáveis, mas podem ser lidos como fronteira:
1. **Ofícios citados na Bíblia** (27 entradas, como escrivão, copeiro, cambista, ceifeiro, atalaia). Entraram como vocabulário bíblico, com dica e referência do texto; não há profissões genéricas.
2. **Elementos químicos** (20 entradas, `reference` = "Química", como oxigênio, sódio, cálcio) e **minerais/rochas** (`reference` = "Geologia").
3. **Nomes próprios da natureza** (cerca de 40: rios, montanhas, vulcões, desertos, ilhas, oceanos, planetas), todos com `reference` = "Geografia física" ou "Astronomia". Não há cidades não bíblicas.
4. **Palavras compostas com hífen** (17, como ARCO-ÍRIS, MICO-LEÃO, PEIXE-BOI). O jogo cifra só as letras; o hífen não vira célula.

Para listar qualquer grupo: `grep ";Química$" data/sources/*.csv`. Para remover, apague as linhas e rode `npm run bank:build`.
Foram retiradas, por não serem plantas nem elementos naturais: atividades agrícolas (cultivo, plantio...), períodos geológicos e materiais fabricados (bronze, gesso).

### Como ampliar o banco
1. Copie `data/import-template.csv` para `data/sources/lote-XX.csv` e preencha (regras no cabeçalho do modelo; **sem ";" dentro da dica**).
2. `npm run bank:build` regenera `public/data/words-4..8.json`; `npm run validate` mostra a contagem e acusa qualquer problema.
3. Dicas devem ser únicas: o validador rejeita duas palavras com a mesma dica.

## Requisitos e comandos
Node.js **22.12 ou superior** (os scripts e testes usam o suporte nativo a TypeScript do Node).

| Comando | O que faz |
|---|---|
| `npm install` | instala as dependências |
| `npm run dev` | servidor de desenvolvimento do Vite |
| `npm test` | 53 testes automatizados (`node:test`) |
| `npm run bank:build` | gera os JSON do banco a partir de `data/sources/*.csv` |
| `npm run validate` | validador do banco (falha se faltar cota ou houver erro) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build` | bank:build → validate → testes → `vite build` → check:dist |
| `npm run build:partial` | igual ao build, mas aceita banco abaixo da cota (útil se você reduzir o banco) |
| `npm run preview` | serve o `dist/` localmente |

## Arquitetura
```
data/sources/*.csv        fontes editáveis do banco (28 arquivos, por categoria e assunto)
data/import-template.csv  modelo de importação
public/data/              words-4..8.json (gerados) + themes.json (tags temáticas)
scripts/                  build-bank.ts · validate-bank.ts · check-dist.ts
src/types.ts              tipos e constantes (categorias, tamanhos)
src/lib/normalize.ts      normalização do vocabulário (sem acento, A–Z)
src/lib/random.ts         RNG seguro (crypto) + Fisher–Yates
src/lib/cipher.ts         26 símbolos SVG e chave de substituição aleatória
src/lib/selection.ts      algoritmo de seleção de palavras
src/lib/clues.ts          detecta dicas que se entregam ou se repetem
src/lib/themes.ts         tags temáticas (mensagem ⇄ palavras)
src/lib/generator.ts      monta o passatempo
src/lib/layout.ts         aplica a chave à mensagem e às palavras (fonte única da substituição)
src/lib/game.ts           validação de respostas, conflitos, progresso, conclusão
src/lib/history.ts        histórico no LocalStorage     src/lib/storage.ts  progresso e configuração
src/lib/bank.ts           carregamento dos JSON         src/lib/bank-validation.ts · canon.ts  validação do banco
src/components/           Glyph, CipherCell, PuzzleBoard, ConfigPanel
src/print/                PrintSheet.tsx + print.css (A4)
tests/                    testes automatizados (inclui testes sobre o banco real)
```

## Como o gerador decide (e as interpretações adotadas)
- **Prioridade:** bíblicas → animais → plantas e natureza, sempre no tamanho exato escolhido. Ao escolher uma categoria no seletor de tema, ela vem primeiro e as outras servem de reserva. Sem histórico, o modo automático usa só bíblicas.
- **Modo automático com mensagem:** as palavras da mensagem viram tags (singular/plural); se casarem com um tema de `themes.json`, as tags do tema entram. Palavras com maior afinidade vêm primeiro; sem relação, vale a ordem das categorias.
- **Não repetição:** nunca há palavra repetida no mesmo passatempo (comparação pela palavra normalizada). Entre passatempos: inéditas primeiro; depois, as que **não saíram nos últimos 12 passatempos**; só então as mais antigas (a afinidade temática não fura essa regra). Sorteio Fisher–Yates sobre `crypto.getRandomValues`.
- **Dicas que não se entregam:** o gerador não coloca no mesmo passatempo duas palavras cujas dicas se citam (ex.: a dica de uma menciona a outra). Se faltarem opções, aceita o conflito em vez de reduzir o tamanho.
- **Redução de uma letra:** só ocorre depois de esgotar todas as palavras do tamanho exato nas três categorias ("inédita" = ainda não usada **neste** passatempo; o histórico apenas reordena). As palavras menores ocupam as primeiras células e a última fica cinza-escura, sem símbolo e sem resposta. Sem palavras nem nesse tamanho, o gerador devolve menos palavras e avisa; nunca inventa.
- **Cifra:** substituição monoalfabética sorteada a cada passatempo; uma letra = um símbolo em toda a mensagem e em todas as palavras. Só letras são cifradas; espaços, pontuação e números são preservados (acentos são ignorados na cifra).
- **Jogo:** as respostas ficam indexadas pelo símbolo, então digitar em uma célula preenche todas as iguais, na mensagem e nas palavras. Uma letra não pode ser ligada a dois símbolos (aviso discreto, estado anterior mantido). O progresso conta símbolos preenchidos e não revela acertos; a conclusão só aparece com todas as letras corretas. A mensagem em destaque é opcional.
- **Teclado:** digite a letra; setas movem o foco; Backspace/Delete apagam; após digitar, o foco vai para a próxima célula ainda vazia.
- **Impressão:** o botão Imprimir abre o diálogo do navegador (permite salvar em PDF). A folha A4 (`src/print/`) mostra mensagem, palavras, símbolos, dicas e células escuras; fundo branco e texto preto; linhas nunca são partidas entre páginas. O gabarito é opcional (caixa "Incluir gabarito"), começa em página própria e **não existe no DOM** quando a caixa está desmarcada.

## Publicação no GitHub Pages (passo a passo)
1. Crie um repositório no GitHub (ex.: `criptograma`). Para Pages gratuito o repositório precisa ser público.
2. Na pasta do projeto: `git init`, `git add .`, `git commit -m "Criptograma"`, `git branch -M main`, `git remote add origin https://github.com/USUARIO/criptograma.git`, `git push -u origin main`.
3. No GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. Aba **Actions**: o workflow "Publicar no GitHub Pages" roda a cada push em `main` (ou manualmente). O site fica em `https://USUARIO.github.io/criptograma/`.
- O `vite.config.ts` usa `base: './'`, e o banco é carregado com caminhos relativos (`./data/words-N.json`); funciona em qualquer nome de repositório. `npm run check:dist` falha o build se o `dist/index.html` tiver caminho absoluto.
- Como o banco atinge as cotas, **não é preciso** definir a variável `ALLOW_PARTIAL_BANK`; ela só serve se você reduzir o banco abaixo de 500 por tamanho e quiser publicar assim mesmo.
- Se o GitHub avisar que alguma action está desatualizada, atualize o número de versão no workflow. Depois do primeiro `npm install`, faça commit do `package-lock.json` e troque `npm install` por `npm ci`.

## O que foi testado — e o que não foi
Executado na criação (ambiente sem acesso à internet):
- **`npm test`: 53 testes passando** (normalização, Fisher–Yates e uniformidade, 26 símbolos/chave bijetora, consistência da substituição, prioridades 1–4 da seleção, reservas, redução de uma letra, histórico com janela de recência, aleatoriedade, tags temáticas, dicas que se entregam, conflito de respostas, conclusão, validador, carregador com caminhos relativos, CSS de impressão e **120 passatempos por tamanho com o banco real**: sem dica conflitante, sem palavra repetida na janela, sem linha reduzida).
- **Validador estrito:** 0 erros e cotas atingidas. Também foram simulados 1.200 passatempos com o banco real e histórico acumulando: 0 conflitos de dica, 0 repetições na janela de 12, 0 reduções, 0 incompletos.
- **Verificação de tipos** com `tsc` sobre todo o código, usando declarações mínimas do React (o `@types/react` não estava disponível offline). Rode `npm run typecheck` com as dependências reais.
- **50 verificações em Chromium headless (Playwright)** sobre o app empacotado com esbuild e servido em `/criptograma-repo/` (simula o subcaminho do Pages): geração com 5/6/7/8 letras, bíblicas primeiro, reservas, redução com célula cinza e insuficiência, consistência dos símbolos no DOM, preenchimento global, conflito, apagar/alterar, teclado, conclusão, persistência após recarregar, histórico sem repetição, celular 360 px e tablet 820 px sem rolagem horizontal, PDF A4 de 8 palavras em 1 página, gabarito opcional em página própria, 20 palavras sem linha partida entre páginas, carregamento dos JSON sem 404.

**Não executado** (faça antes de divulgar): `npm install` e `vite build` reais, a execução do workflow no GitHub, teste em Firefox/Safari, em celular físico e em impressora real. Checklist manual: gerar nos quatro tamanhos; digitar no celular; imprimir/salvar em PDF em A4 com e sem gabarito; abrir `https://USUARIO.github.io/REPO/` e conferir que o banco carrega.
