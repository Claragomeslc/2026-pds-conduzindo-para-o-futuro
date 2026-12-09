# CONDUZINDO PARA O FUTURO

> UM WEBSITE QUE BUSCA CONECTAR INSTRUTORES À ALUNOS QUE TEM INTERESSE EM TER AULAS DE DIREÇÃO DE MANEIRA AUTÔNOMA

**Disciplina:** Projeto e Desenvolvimento de Sistemas (PDS) · IFPR – Centro de Referência Ponta Grossa · 2026  
**Curso:** Técnico em Informática Integrado ao Ensino Médio  
**Orientador:** Prof. Me. Osmar Ansbach  
**Coorientador:** Bach. Lucas Martini

---

## 👥 Equipe

| Nome | GitHub (@usuário) | Função no projeto |
|---|---|---|
| Kelvin Lotti Roman da Silva | [@Kelvin2026254](https://github.com/Kelvin2026254) | docs / banco de dados |
| Maria Clara Gomes de Andrade | [@Claragomeslc](https://github.com/Claragomeslc) | front-end / docs |
| William Martini Junior | [@WMJR07](https://github.com/WMJR07) | back-end / líder / docs |

---

## 🔗 Links do projeto

| O quê | Link |
|---|---|
| 📄 **Documento do Projeto Final (público)** | [link](https://1drv.ms/w/c/417c2328fef55df1/IQDmdcb7mL-BS7Js8gZzsc86AbzteP_znUbOtXVYVgiKirc?e=mhjWzK) |
| 🖥️ Sistema / deploy | O sistema não foi publicado em um site. Ele roda localmente ou no GitHub Codespaces, seguindo os passos da seção "Como rodar o sistema", no fim desta página. |

---

## 🎯 Sobre o projeto

**Problema:** Alunos que desejam tirar a CNH enfrentam dificuldades para encontrar instrutores autônomos de direção, comparar opções e organizar as aulas. Ao mesmo tempo, os instrutores têm dificuldade para divulgar seus serviços e gerenciar seus horários.

**Solução proposta:** Desenvolver uma plataforma web que conecta alunos a instrutores autônomos de direção, permitindo o cadastro de usuários, a criação de perfis profissionais, a divulgação de horários disponíveis, o agendamento de aulas e a avaliação dos instrutores.

**Público-alvo:** Pessoas que desejam obter a CNH e instrutores autônomos de direção.

**Tecnologias e ferramentas:** JavaScript, Node.js, Next.js, React, PostgreSQL, Docker, Git, GitHub, GitHub Codespaces e draw.io.

---

## 🗂️ Estrutura do repositório

```
.
├── README.md  ← este arquivo (identificação + links)
├── docs/  ← documentação do Projeto Final (entregas)
│   ├── E1-pre-projeto-corrigido/
│   ├── aprovacao-e-termos-de-concordancia/
│   ├── E2-introducao/
│   ├── E3-fundamentacao-teorica/
│   ├── E4-metodologia/
│   ├── E5-desenvolvimento/
│   └── E6-entrega-final/
├── database/  ← database.sql
├── diagramas/  ← .drawio + exportações PNG
├── prototipos/  ← a equipe não fez protótipo (ver README da pasta)
└── src/  ← código-fonte do sistema
```

> Cada pasta de entrega tem um `README.md` feito a partir do Modelo de Entrega.

---

## 📦 Entregas (status)

| # | Entrega | Peso | Status | Onde está |
|---|---|---|---|---|
| E1 | Pré-Projeto corrigido (banca) | 10% | ✅ feito | `docs/E1-pre-projeto-corrigido/` |
| 📄 | Aprovação do Pré-Projeto + Termos de Concordância | 10% | ✅ feito | `docs/aprovacao-e-termos-de-concordancia/` |
| E2 | Capa, Folha de Rosto e Introdução | 10% | ✅ feito | `docs/E2-introducao/` |
| E3 | Fundamentação Teórica | 10% | ✅ feito | `docs/E3-fundamentacao-teorica/` |
| E4 | Metodologia / Materiais e Métodos | 10% | ✅ feito | `docs/E4-metodologia/` |
| E5 | Desenvolvimento do Sistema | 30% | ✅ feito | `docs/E5-desenvolvimento/` + `src/` |
| 📦 | Entrega Final (documento .docx, .pdf e apresentação) | — | ✅ a feito | `docs/E6-entrega-final/` |

> **E6 (Conceito do Orientador, 20%)** é avaliação contínua — não vai para o repositório.

---

## ▶️ Como rodar o sistema

**O que é preciso instalar:** Node.js 24, Docker e Git. No GitHub Codespaces, tudo isso já vem pronto.

```bash
# 1. Clonar o repositório (não é preciso no Codespaces)
git clone https://github.com/Claragomeslc/2026-pds-conduzindo-para-o-futuro.git
cd 2026-pds-conduzindo-para-o-futuro

# 2. Entrar na pasta do código
cd src

# 3. Usar a versão 24 do Node.js (se tiver o nvm instalado)
nvm use 24

# 4. Instalar as dependências
npm install

# 5. Subir o banco de dados e o servidor de e-mails (Docker), rodar as migrações e iniciar o sistema
npm run dev
```

Depois disso:

- o sistema abre em **http://localhost:3000**;
- os e-mails enviados pelo sistema (ativação de conta, recuperação de senha, confirmações) aparecem em **http://localhost:1080**.

No Codespaces, os dois endereços aparecem na aba **Ports**, nas portas 3000 e 1080.

Para rodar os testes automatizados, dentro da pasta `src`:

```bash
npm test
```

Mais detalhes estão no [`src/README.md`](src/README.md).
