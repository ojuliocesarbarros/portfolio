# Administração do JCDAVP

O portfólio funciona no GitHub Pages com HTML, CSS, JavaScript e A-Frame. O painel usa Supabase Auth, PostgreSQL com Row Level Security e um bucket privado no Supabase Storage. Na instalação inicial, o catálogo público usa os arquivos incluídos no site.

## Ativar o painel

1. Crie ou selecione um projeto no [Supabase](https://supabase.com/dashboard). Confirme que a API de dados está habilitada.
2. No SQL Editor, execute [`supabase/setup.sql`](supabase/setup.sql). A carga inicial importa as quatro obras e só roda uma vez. Em Authentication, desative novos cadastros públicos e crie um usuário confirmado para o artista. Configure a senha na interface de autenticação, com acesso restrito ao titular.
3. Copie o UUID do usuário em Authentication → Users. No SQL Editor, execute a instrução abaixo substituindo o UUID. O painel só autoriza os usuários dessa tabela privada.

   ```sql
   insert into jcdavp_private.admins (user_id)
   values ('UUID-DO-USUARIO'::uuid)
   on conflict do nothing;
   ```

4. Em Project Settings → API Keys, copie a URL do projeto e a chave **Publishable**, que começa com `sb_publishable_`. Preencha `js/backend-config.js` na pasta publicada `jcdavp/` com os dois valores. No pacote local, o arquivo correspondente fica em `dist/js/backend-config.js`. Use apenas a chave publicável. Mantenha senhas, chaves Secret e chaves service_role fora do GitHub e do navegador.
5. Abra [o painel do JCDAVP](https://ojuliocesarbarros.github.io/portfolio/jcdavp/admin/) e entre com o usuário autorizado. Faça um teste com uma obra em rascunho e confira que ela só aparece no painel. Publique-a, recarregue Projetos e confirme a presença da obra. Se possível, teste também com um usuário autenticado fora da lista administrativa e confirme que ele não consegue gravar.

Para revogar o acesso, remova a linha do usuário em `jcdavp_private.admins`. O Supabase verifica a autorização nas operações de banco e armazenamento, inclusive em sessões abertas. O painel mantém a sessão na memória da aba e solicita login após recarregar.

## Editar o catálogo

- **Nova imagem.** Selecione **Nova obra**, escolha **Imagem** e envie JPG, PNG ou WebP de até 12 MB, de 64 a 8192 px por lado e até 32 megapixels. O painel prepara uma imagem para ampliação e outra menor para as miniaturas e a galeria. Use **Visualizar prévia** e **Salvar**. Marque **Publicada no portfólio** quando a obra estiver pronta.
- **Novo vídeo.** Escolha **Vídeo do YouTube**, cole o endereço e adicione uma capa opcional. São aceitos links HTTPS `watch`, `youtu.be`, `shorts` e `embed`. Ative a incorporação no YouTube e teste no player da prévia. Qualquer pessoa com o link consegue acessar um vídeo não listado.
- **Curadoria e substituição.** Abra uma obra no Catálogo para alterar título, técnica, ano, dimensões, texto curatorial ou descrição alternativa. Para substituir a mídia na mesma posição, edite a obra existente e envie outro arquivo ou troque o link.
- **Ordem e posições.** A ordem em Projetos segue o número de exibição. A galeria tem quatro posições com atribuição explícita. Para trocar obras de lugar, salve uma como **Somente em Projetos** para liberar sua posição, atribua a posição à outra obra e reajuste a primeira. As obras adicionais aparecem em Projetos.
- **Excluir ou ocultar.** Desmarque **Publicada no portfólio** para criar um rascunho. Use **Excluir obra** para remover sua ficha. Os arquivos enviados pelo painel usam links temporários. Um link já emitido pode permanecer ativo por até uma hora; as imagens originais distribuídas com a versão inicial permanecem acessíveis na pasta pública de arquivos.

## Testar a galeria

Abra **Galeria virtual**, selecione **Entrar na galeria** e **Começar visita**. Caminhe pelas curvas com WASD e arraste para olhar ou use o controle direcional no celular. As quatro posições vêm antes do largo. O menu **Pontos de visita** inclui um atalho opcional para a igreja. Ao entrar no largo, aparecem os links para retornar ao início, consultar Projetos ou ler Sobre mim.

Abra a ficha do vídeo, clique em **Carregar vídeo** e inicie a reprodução no player do YouTube. Feche a ficha para descarregar o player e retomar os controles no mesmo ponto. O vídeo só pode ser reproduzido no site se o YouTube permitir a incorporação.

## Arquivos

| Área | Arquivos do pacote |
| --- | --- |
| Página, identidade, retrato e estrutura dos diálogos | `dist/index.html`, `dist/style.css`, `dist/assets/logo-jcdavp.png`, `dist/assets/artista-horizontal.jpg` |
| Catálogo, contatos e player | `dist/js/data.js`, `dist/js/catalog.js`, `dist/js/backend-config.js`, `dist/js/site.js`, `dist/js/video.js` |
| Cena, percurso e controles | `dist/js/architecture.js`, `dist/js/gallery.js` |
| Painel de administração | `dist/admin/index.html`, `dist/admin/admin.css`, `dist/admin/admin.js`, `dist/admin/uploads.js` |
| Banco, permissões e Storage | `supabase/setup.sql` |
