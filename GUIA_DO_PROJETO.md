# 📖 Guia de Arquitetura e Especificação Técnica
# Guia de Posicionamento Radiográfico & Espessômetro Digital (PWA)

---

## 🎯 1. Visão Geral e Proposta de Valor

O **Guia de Posicionamento Radiográfico & Espessômetro Digital** é uma aplicação web progressiva (**PWA**) de alta performance, projetada para servir como uma ferramenta de cabeceira de leito, laboratório e sala de exames para técnicos, tecnólogos e estudantes de radiologia.

### 💡 O Problema que Resolve:
1. **Falta de Praticidade no Plantão:** Consultar livros pesados (ex.: Bontrager de 800+ páginas) durante o atendimento ou conferir tabelas de técnica impressas e desatualizadas é inviável na agilidade exigida pelo pronto-socorro.
2. **Ambiente Hostil à Conexão (Efeito Bunker):** Salas de raios X possuem blindagens de chumbo e argamassa baritada que bloqueiam ou degradam sinais móveis (4G/5G). O aplicativo precisa funcionar **100% offline**.
3. **Cálculo de Dose e Exposição Empírico:** Frequentemente os fatores de exposição são decididos "no olho", elevando a repetição de exames e a dose no paciente. O aplicativo oferece uma **Calculadora de Parâmetros Técnicos baseada no espessômetro ($kV = 2e + C$)** com compensação real de distância (+4 kV a cada 10 cm acima de 1 m), valores canônicos de mAs e critério de grade Bucky vs. mesa direta.

---

## 👥 2. Público-Alvo e Cenários de Uso

* **Estudantes do Curso Técnico em Radiologia (Senac e congêneres):** Apoio em aulas práticas de laboratório, simulações de posicionamento e preparação para provas e estágios.
* **Estagiários e Técnicos Recém-Formados em Plantão:** Consulta rápida de incidências de rotina e especiais em ortopedia e trauma antes de disparar o feixe.
* **Docentes e Monitores:** Demonstração didática de como a variação milimétrica de espessura tecidual impacta diretamente o espectro de raios X e o Princípio ALARA (*As Low As Reasonably Achievable*).

---

## 🏗️ 3. Arquitetura Tecnológica (Stack Moderna)

A aplicação é construída com a stack padrão ouro de desenvolvimento web moderno:

| Camada | Tecnologia | Justificativa Técnica |
| :--- | :--- | :--- |
| **Bundler & Dev Server** | **Vite** | Inicialização instantânea (HMR em milissegundos) e geração de builds ultra-otimizados. |
| **Framework de UI** | **React 19** | Componentização modular e gerenciamento de estado reativo para os cálculos e filtros. |
| **Linguagem** | **TypeScript** | Blindagem contra erros de tipagem em parâmetros clínicos, fórmulas físicas e estruturas anatômicas. |
| **Estilização** | **Tailwind CSS** | Design responsivo *mobile-first*, utility-first e suporte nativo a Dark Mode (sala de laudo). |
| **Ícones** | **Lucide React** | Biblioteca vetorial médica/técnica leve e consistente. |
| **PWA & Offline** | **vite-plugin-pwa (Workbox)** | Service worker automático com estratégias de cache, manifesto e instalação na tela inicial. |
| **Ambiente Local** | **Nix Flake (`flake.nix`)** | Reprodutibilidade absoluta no NixOS sem atrito de binários dinâmicos. |
| **Hospedagem & CI/CD** | **GitHub Pages + Actions** | Build e deploy automatizados a cada push na nuvem, com HTTPS e zero custo de infraestrutura. |

---

## 🦴 4. Modelagem de Dados Radiológicos (TypeScript)

A estrutura de dados central que alimenta a aplicação é estritamente tipada:

```typescript
export type RegiaoAnatomica = 
  | 'MMSS' 
  | 'MMII' 
  | 'Cintura Escapular & Tórax' 
  | 'Bacia & Pelve' 
  | 'Coluna Vertebral' 
  | 'Crânio & Face';

export type TipoIncidencia = 'Rotina' | 'Especial / Trauma';

export interface IncidenciaRadiografica {
  id: string;
  nome: string;
  regiao: RegiaoAnatomica;
  subregiao: string; // Ex: "Mão e Dedos", "Punho", "Joelho", "Quadril"
  tipo: TipoIncidencia;
  
  // Parâmetros de Aquisição Padrão
  espessuraMediaCm: number;
  masBase: number;
  dffCm: number; // 100 cm, 180 cm
  tamanhoChassi: string; // Ex: "24×30 cm longitudinal"
  gradeRecomendada: boolean;
  
  // Parâmetros Canônicos do Motor Senac
  cmr: number; // 1.0 (Osso), 0.8 (Tecidos Moles/Abdome), 0.05 (Ar/Tórax)
  divisorMas: number; // 1 (não divide), 2 (divide por 2), 12 (divide por 12)
  
  // Técnica de Posicionamento
  raioCentral: {
    direcao: string;
    angulacao: string;
    pontoIncidencia: string;
  };
  posicionamentoPaciente: string;
  posicionamentoEstrutura: string;
  
  // Critérios Radiológicos Canônicos Exclusivos (Bontrager 10ª edição)
  criteriosBontrager: string;
  
  // Biossegurança e Proteção Radiológica (RDC 611 / ALARA)
  cuidadosProtecao: string[];
  
  // Metadados
  eponimos?: string[]; // Ex: ["Neer", "Stecher", "Farill", "Cleaves"]
  postBlogUrl?: string; // Link de aprofundamento teórico no Blog de Estudos
}
```

---

## ⚡ 5. Motor de Cálculo Radiográfico (Espessômetro Digital — Padrão Senac / Radiologia Brasil)

A lógica operacional implementa o conjunto de fórmulas consagradas da formação técnica e rotina de exames no Brasil (Fórmulas de Charbonnier, CMR e Regra de Divisão da Gaveta Bucky extraída das aulas práticas do Senac):

### 1. Tensão ($kV$ — Fórmula de Charbonnier com Compensação de Distância):
$$kV = (2 \times e) + C + \Delta kV_{DFF}$$
* $e$: Espessura medida com espessômetro (em cm) no ponto de incidência do raio central.
* $C$: Constante do gerador de raios X (calibrável pelo usuário; faixa típica brasileira: $25$ a $35$, padrão $25$).
* $\Delta kV_{DFF}$: **Compensação de Distância Foco-Filme (DFF)**:
  * Para exames a $1{,}00\text{ m}$ ($100\text{ cm}$): $\Delta kV_{DFF} = 0\text{ kV}$.
  * Para exames com **$DFF > 100\text{ cm}$**: acréscimo de **$+4\text{ kV}$ para cada $10\text{ cm}$ acima de $1\text{ m}$**.
  * *Exemplo (Tórax PA a 180 cm):* $\Delta kV_{DFF} = \lfloor(180 - 100) / 10\rfloor \times 4 = 8 \times 4 = \mathbf{+32\text{ kV}}$.

### 2. Carga Base ($mAs_{\text{base}}$ pela CMR):
$$mAs_{\text{base}} = kV \times CMR$$
* **CMR (Constante Miliamperimétrica Regional)**:
  * **Osso / Esqueleto:** $CMR = 1{,}0$ (MMSS, MMII, Coluna, Cabeça, Bacia, Gradil Costal).
  * **Tecidos Moles / Abdômen / Pelve:** $CMR = 0{,}8$.
  * **Ar / Tórax / Pulmões:** $CMR = 0{,}05$.

### 3. Regra de Atenuação e Divisão da Carga: "Dentro ou Fora do Bucky (Gaveta)":
* **Fora do Bucky (Mesa Direta / Sem Grade — Extremidades):**
  * Aplicado a Mão, Punho, Polegar, Antebraço, Cotovelo, Pé, Tornozelo, Perna.
  * Regra: **Dividir diretamente por 12 ($\div 12$)** (equivalente ao desdobramento didático $(kV \div 3) \div 4$):
    $$mAs = \frac{kV \times 1{,}0}{12}$$
    *Exemplo da lousa:* Mão ($E=3\text{ cm}, C=35 \implies kV=41$) $\implies 41 \div 12 = \mathbf{3{,}41\text{ mAs}}$.
* **Dentro do Bucky (Gaveta / Grade Antidifusora):**
  * **Ossos (MMSS, MMII, Coluna, Crânio, Bacia):** **Divide por 2 ($\div 2$)**:
    $$mAs = \frac{kV \times 1{,}0}{2}$$
    *Exemplo da lousa:* Fêmur ($E=14\text{ cm}, C=35 \implies kV=63$) $\implies 63 \div 2 = \mathbf{31{,}5\text{ mAs}}$.
  * **Tórax / Pulmões:** **Não divide**:
    $$mAs = kV \times 0{,}05$$
  * **Abdômen / Tecidos Moles:** **Não divide**:
    $$mAs = kV \times 0{,}8$$
    *Exemplo da lousa:* Abdome ($E=24\text{ cm}, C=35 \implies kV=83$) $\implies 83 \times 0{,}8 = \mathbf{66{,}4\text{ mAs}}$.

### 4. Sugestão Operacional de Corrente ($mA$) e Tempo de Disparo ($t$):
* **Tórax / Pulmões:** $300\text{ mA}$ (Foco Grosso / Anti-movimento cardíaco).
* **Abdômen:** $200\text{ mA}$ (Foco Grosso).
* **Ossos em Bucky:** $150\text{ mA}$ (Foco Grosso).
* **Extremidades fora de Bucky:** $100\text{ mA}$ (Foco Fino / Máxima nitidez diagnóstica).
* **Tempo de disparo:** $t = \frac{mAs}{mA}\text{ segundos}$.

### 5. Boas Práticas, ALARA e RDC 611/2022:
* Os cálculos fornecem uma estimativa didática inicial de referência. Em sistemas com tecnologia digital (**CR / DR**), o profissional técnico deve conferir o **Índice de Exposição (EI / DI)** e adequar os parâmetros às tabelas do Protocolo Operacional Padrão (POP) do serviço, em estrito cumprimento das normas da ANVISA (RDC 611/2022) e do princípio ALARA (*As Low As Reasonably Achievable*).


---

## 📱 6. Sistema de Design & Experiência de Uso (UX)

* **Mobile-First Real:** Projetado para navegação com o polegar em smartphones de 5.5" a 6.7".
* **Dark Mode por Padrão (Tema "Radiology Dark"):**
  * Fundo em tons de *Slate/Zinc* escuros (`#090d16` / `#131b2e`).
  * Acentos em *Ciano Radiológico* (`#06b6d4` / `#0ea5e9`) e verde âmbar para doses e status.
  * Protege a adaptação visual do profissional em ambientes de penumbra (sala de exames e câmara escura).
* **Barra de Pesquisa Fuzzy:** Busca instantânea por qualquer fragmento (ex.: digitar *"faril"* acha *"Escanometria de Farill"*; digitar *"y"* acha *"Perfil em Y de Ombro"*).
* **Modal / Bottom-Sheet da Calculadora:** Abre de baixo para cima com controles de toque largos (`+` e `-` para uso com luvas cirúrgicas).
* **Persistência Local:** A constante $C$ do aparelho do plantonista e a lista de exames favoritos ficam salvas no `localStorage`.

---

## 📁 7. Estrutura de Diretórios
```text
guia_de_posicionamento/
├── .github/
│   └── workflows/
│       └── deploy.yml          # GitHub Actions (Build e Deploy no GitHub Pages)
├── public/
│   ├── favicon.svg
│   ├── icon-192.png            # Ícone PWA
│   ├── icon-512.png            # Ícone PWA Splash
│   ├── manifest.webmanifest    # Manifesto da PWA
│   ├── mockups/                # Fotos e referências anatômicas
│   └── robots.txt
├── src/
│   ├── assets/                 # Imagens vetoriais e complementares
│   ├── components/
│   │   ├── CardIncidencia.tsx  # Card visual de cada posicionamento
│   │   ├── Header.tsx          # Barra de topo com busca, favoritos e seletor
│   │   ├── HumanSilhouette.tsx # Mapa interativo da silhueta humana
│   │   ├── ModalCalculadora.tsx# Espessômetro Digital (kV/mAs) com tabela BR
│   │   └── ModalImagemPosicionamento.tsx # Lightbox de alta resolução
│   ├── data/
│   │   └── incidencias.ts      # Base tipada completa dos 48 posicionamentos (Critérios Bontrager 10ª ed)
│   ├── types/
│   │   └── radiologia.ts       # Interfaces TypeScript estritas
│   ├── utils/
│   │   └── assets.ts           # Resolução de caminhos com base no Vite
│   ├── App.tsx                 # Componente principal com orquestração e filtros
│   ├── index.css               # Diretivas do Tailwind CSS e tema escuro
│   ├── main.tsx                # Ponto de entrada React 19
│   └── vite-env.d.ts
├── flake.nix                   # Ambiente Nix reprodutível (Node 22, PNPM)
├── index.html                  # Ponto de entrada com meta tags PWA
├── package.json
├── tsconfig.json
├── tailwind.config.js
└── vite.config.ts              # Configuração do Vite + vite-plugin-pwa (Workbox)
```

---

## 🚀 8. Pipeline de Deploy (GitHub Pages)

O deploy ocorre automaticamente a cada `git push` na branch `main`:
1. O GitHub Actions provisiona um runner Ubuntu.
2. Instala dependências com cache rápido.
3. Roda `pnpm run build` gerando a pasta otimizada `dist/`.
4. Publica instantaneamente no endereço oficial:
   👉 **`https://henriquefreire.github.io/guia-posicionamento-radiografico/`**
