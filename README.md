# Gestão de Contas

Controle financeiro pessoal: cadastro com aprovação do administrador, contas manuais e importadas de PDF, meta de reserva mensal e projeção de 12 meses. Funciona no navegador e pode ser instalado no celular (PWA).

**Tecnologia:** React + Vite + Tailwind CSS, Firebase Authentication e Cloud Firestore. Funciona no plano gratuito (Spark) do Firebase: a foto de perfil fica comprimida dentro do Firestore, e o PDF é lido no próprio aparelho, sem ser enviado para nenhum servidor.

---

## 1. Configurar o Firebase (uma vez)

No [Console do Firebase](https://console.firebase.google.com), projeto `gestaodegastos-1d4fa`:

1. **App Web e chaves**: vá em ⚙️ Configurações do projeto → Seus apps → `</>` e registre o app. Copie `apiKey` e `appId` para o arquivo `.env` (copie de `.env.example`).
2. **Authentication**
   - Em Métodos de login, ative **E-mail/senha**.
   - Em Modelos, troque o idioma para Português.
   - Em Configurações → Domínios autorizados, inclua o domínio onde o site for publicado (`gestaodegastos-1d4fa.web.app` já vem incluído).
3. **Administrador**
   - O usuário ADM precisa existir em Authentication → Usuários.
   - No `.env`, coloque em `VITE_ADMIN_EMAIL` o e-mail usado para criar esse usuário. Na tela de login, digitar `admin` equivale a digitar esse e-mail.
4. **Firestore Database**
   - Crie o banco em modo produção, na região `southamerica-east1` (São Paulo).
   - Crie a coleção **`admins`** com um documento cujo **ID é o UID do ADM** (`awnNEGihxYbqlHvXby6Y3BPn4Mc2`) e o campo `ativo` (booleano) = `true`.
5. **Regras de segurança**: em Firestore → Regras, cole o conteúdo de [`firestore.rules`](firestore.rules) e clique em Publicar. Outra opção é usar `npm run deploy` (item 4 abaixo).

Não é preciso criar índices: as consultas do app usam só os índices automáticos.

## 2. Rodar no computador

```powershell
npm install
npm run dev
```

O app abre em http://localhost:5173.

## 3. Testar sem tocar no projeto real (emuladores)

Precisa do Java instalado.

```powershell
npm run emuladores
```

Em outro terminal:

```powershell
npm run emuladores:seed
npm run testar:regras
npm run dev:emulador
```

- O `seed` cria um ADM de teste. O login e a senha estão no topo de `scripts/seed-emulador.mjs`.
- `testar:regras` verifica 26 situações das regras de segurança. Por exemplo: o ADM não lê salário nem contas, e um usuário pendente não lança contas.
- PDFs fictícios para testar a importação: `node scripts/gerar-pdfs-teste.mjs`, que grava os arquivos em `scripts/amostras-pdf/`.
- Para confirmar o e-mail de um cadastro de teste, abra o link exibido pelo emulador. A lista de links fica em http://127.0.0.1:9099/emulator/v1/projects/demo-gestao/oobCodes.

## 4. Publicar

### Opção A: GitHub Pages (automático a cada push na `main`)

Endereço: **https://victorhugomota.github.io/Gestao_Financeira/**

1. No GitHub, vá em Settings → Pages → Source e escolha **GitHub Actions**.
2. Em Settings → Secrets and variables → Actions → New repository secret, cadastre:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_ADMIN_EMAIL`
3. No Firebase, vá em Authentication → Configurações → Domínios autorizados e adicione `victorhugomota.github.io`.
4. Envie para a `main` (`git push`). O workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml) compila e publica. Acompanhe na aba **Actions**.

As regras do Firestore não vão junto com o GitHub Pages. Publique-as no console (item 1.5) ou com `npx firebase deploy --only firestore`.

### Opção B: Firebase Hosting

```powershell
npx firebase login
npm run deploy
```

O deploy publica o site no Firebase Hosting e as regras do Firestore. O endereço fica `https://gestaodegastos-1d4fa.web.app`.

Para instalar no celular (vale para qualquer uma das opções):
- **Android:** abrir no Chrome → menu ⋮ → Instalar app.
- **iPhone:** abrir no Safari → Compartilhar → Adicionar à Tela de Início.

---

## Como funciona

**Cadastro**
1. A pessoa se cadastra com nome, e-mail, celular, salário líquido e senha.
2. Ela confirma o e-mail pelo link enviado pelo Firebase.
3. O cadastro entra na fila do ADM, que aprova ou rejeita (o motivo é opcional).
4. No primeiro acesso, a pessoa define a meta de reserva mensal.

**Administrador**
- Vê apenas os dados cadastrais: nome, e-mail, celular, foto e situação.
- Pode aprovar, rejeitar, bloquear, editar nome e celular, e excluir.
- Salário, metas e contas ficam em documentos que as regras não deixam o ADM ler.

**Exclusão pelo ADM**
- Remove o cadastro e o acesso na hora.
- O login (e-mail e senha) continua no Authentication. Apagá-lo de forma automática exigiria Cloud Functions, que só existem no plano pago (Blaze).

**Entradas do mês (renda)**
- O salário de cada mês é **R$ 0 até você informar** o valor daquele mês. O Painel pede o salário do mês e oferece o atalho "usar o último salário informado".
- **Entradas extras** (freelance, 13º, venda…) entram no mês da data informada.
- Renda do mês = salário do mês + extras. É a base do painel: % usada, disponível, reserva e % de cada categoria.

**Data das contas**
- A data já vem preenchida com o dia do lançamento.
- A conta entra no mês da data informada: uma compra com data de novembro vai para as contas de novembro.
- **Parcelada:** cria uma parcela em cada mês.
- **Fixa mensal:** repete por N meses.

**Importar PDF**
- **Fatura de cartão:** cada compra vira um lançamento no mês do vencimento da fatura, e a data da compra é mantida.
  - Parcelas como "03/10" são reconhecidas.
  - Pagamentos e créditos vêm desmarcados.
  - O total é comparado com o total informado na fatura.
- **Boleto:** lê o vencimento e o valor, inclusive pela linha digitável (bancária com 47 dígitos, ou de concessionária com 48).
- **Fatura de cartão: você escolhe como lançar.** Pode ser **uma conta com o valor total**, com as compras descritas dentro dela, cada uma com sua categoria, ou **uma conta para cada compra**. No Painel e na Análise, a fatura em conta única entra compra por compra.
- Sempre aparece uma tela de revisão antes de salvar.
- O app avisa se o mesmo arquivo já foi importado.
- Uma importação pode ser desfeita.
- PDFs com senha são aceitos (a senha não é salva).
- PDFs escaneados, que são só imagem, precisam ser preenchidos à mão.

**Contas do mês**
- Ao lado de "paga", cada conta tem um botão para excluir. Parcelas e contas fixas perguntam se é para excluir só esta ou também as próximas.
- O botão **Marcar todas como pagas / Desmarcar todas** vale para as contas que estão aparecendo, respeitando a busca e o filtro.

**Análise de gastos** (inspirada no site "Controle de Gastos Victor e Maria", sem a parte de mercado)
- Indicadores do mês em foco comparados com o mês anterior: entradas, gastos, saldo e % da renda comprometida.
- Mês a mês: gastos, entradas e saldo dos últimos 3, 6 ou 12 meses.
- Para onde foi o dinheiro: categorias do mês com a variação em relação ao mês anterior, e alertas das que subiram R$ 50 ou mais.
- Onde você mais gastou (5 maiores) e lugares que você mais frequenta (2 compras ou mais), com o detalhe das compras.
- Contas que mudaram de valor de um mês para o outro, assinaturas detectadas e parcelas já comprometidas para os próximos 6 meses.

**Voltar à última tela:** ao atualizar ou reabrir o app (inclusive instalado no celular), ele volta para a última tela e o último mês escolhido, desde que tenham sido usados nas últimas 12 horas.

**Metas**
- **Meta mensal**: valor fixo (ex.: R$ 800) ou **% da renda** (ex.: 20%). Na meta em %, a meta de cada mês acompanha o salário informado naquele mês.
- **Meta do ano** = soma das metas dos meses do ano, a partir do mês em que a conta foi criada.
- **Já guardado** = soma das reservas (renda − gastos) dos meses que já terminaram.
- **Previsão até dezembro** = já guardado + mês atual e meses futuros:
  - mês com salário informado: renda − gastos previstos (fixos e parcelas lançados + média dos variáveis);
  - mês sem salário informado: o seu ritmo (média do que você guardou nos últimos meses fechados). Nenhum salário é inventado.
- Situação: previsão ≥ meta → no caminho; 80–99% → pede ajustes; abaixo → em risco, com quanto guardar por mês até dezembro e o maior gasto variável.
- A tela de Metas simula a meta antes de salvar e mostra o ano atual ou o próximo.

**Painel**
- Anel com a porcentagem do salário já usada no mês.
- Reserva prevista do mês.
- Resumo da projeção.
- "Para onde vai seu salário": cada categoria com a porcentagem do salário, ou do limite da categoria, se você definir limites em Configurações.

## Estrutura do banco (Firestore)

```
admins/{uid}                       { ativo: true }                       ← criado à mão no console
usuarios/{uid}                     nome, email, telefone, foto, status, emailVerificado, criadoEm, aprovadoEm, aprovadoPor, motivoRejeicao
usuarios/{uid}/privado/financeiro  metaTipo (valor|percentual), metaReservaMensal, metaPercentual, limites, salarioLiquido (último informado, só sugestão)   ← só o dono lê
usuarios/{uid}/privado/mes-AAAA-MM salario, extras [{ id, descricao, valor, data }]               ← só o dono lê
usuarios/{uid}/contas/{id}         descricao, valor, data, competencia (AAAA-MM), categoria, origem, pago, recorrente, parcela, grupoId, importacaoId
usuarios/{uid}/importacoes/{id}    nomeArquivo, tipo, hash, vencimento, competencia, totalItens, valorTotal
```
