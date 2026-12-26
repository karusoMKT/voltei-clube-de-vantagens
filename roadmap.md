# Múltiplas unidades por dono
- [x] Vínculos protegidos, migração dos dois donos atuais e autorização por unidade; sem acesso anônimo ou escrita direta.
- [x] Busca e vínculo pelo administrador, cadastro e contagem de unidades.
- [x] Seleção validada da unidade, equipe, caixa e avisos isolados; formulários remontados ao trocar.
- [x] 217 testes aprovados, incluindo seleção, vínculo e avisos isolados; páginas protegidas verificadas no navegador.
- [ ] Conferir seleção e vínculo nas telas com login real: este Supabase externo não disponibiliza sessão de teste; 82 testes de integração ficaram sem execução.

# Revisão de segurança
## Correção dos 41 avisos antigos
- [x] Inventariar os 41 avisos: 39 funções privilegiadas expostas, tabela interna sem política e proteção contra senhas vazadas.
- [x] Mover as 39 funções para private com pontes públicas sem privilégios, preservando corpos, assinaturas, permissões e isolamento; explicitar bloqueio dos marcos.
- [x] Revalidar o Advisor: restou somente proteção de senhas vazadas; conferir RLS e ausência de escrita direta em pontos e papéis.
- [x] Validar 199 testes, incluindo acesso real sem login negado e schema private não exposto; compilação sem erros.
- [ ] Reexecutar os 79 testes autenticados: faltam tokens de teste de cliente/dono/caixa; nenhuma sessão utilizável neste ambiente.
- [ ] Ativar proteção contra senhas vazadas no Supabase externo: depende do responsável pelo projeto, com validação da compatibilidade com PIN de 6 dígitos.
## Aviso por proximidade
- [x] Ponto e raio da loja nas Configurações do dono, com "Usar minha localização atual".
- [x] Interruptor do cliente (desligado por padrão) e convite no Início e no sino, no máximo 1 por loja a cada 24 horas.
- [x] Testes de distância, intervalo de 24 horas, sorteio das frases e substituição de loja e pontos; banner e sino reutilizam o mesmo texto.
- [ ] Conferir com celular de verdade perto de uma loja: depende de o dono marcar o ponto da loja.
- [ ] Cartão na Google Wallet com as coordenadas das lojas: o projeto ainda não tem integração com a Google Wallet.
## Notificações
- [x] Central com sino e contador em Cliente e Empresa, marcar todas como lidas e abrir a tela relacionada.
- [x] Avisos automáticos: novo prêmio, nova promoção, nova loja na cidade, marcos de clientes; resumos semanais agendados para segunda de manhã.
- [x] Preferências por categoria em Perfil e Configurações; notificações no celular por aparelho.
- [x] Testar: regras, sino, leitura e preferências conferidos no app com cliente de teste; gatilhos simulados no banco e desfeitos.
- [ ] Confirmar a chegada da notificação num celular de verdade: depende de ativar no app publicado e instalado.
## Fotos no Caixa
- [x] Reutilizar a fila do dono no Caixa da própria empresa Premium, preservando aprovação atômica e permissões.
- [x] Testar aprovação, recusa, atualização da fila e cache isolado por empresa: 112 testes aprovados; regras reais de aprovação e storage conferidas. Verificação visual com sessão do Caixa indisponível neste ambiente.
## Dois planos
- [x] Oferecer apenas Básico a R$ 97 e Premium a R$ 147; migrar Profissional sem perda de recursos.
- [x] Atualizar validações, seletores e avisos de upgrade, preservando acesso do Básico.
- [x] Rodar testes: 111 aprovados, incluindo 30 reais de planos, ações e convites; criar e editar loja nas telas autenticadas, conferir valores após recarregar e remover dados temporários.

## Pontos personalizados por ação
- [x] Permitir ao dono configurar compra, foto, pesquisa interna e indicação, aceitando zero e preservando planos.
- [x] Garantir crédito e histórico com os valores da loja, inclusive indicação global única com bônus zero.
- [x] Executar suíte: 101 testes aprovados, incluindo 24 reais de ações e indicação; salvamento após recarregar e crédito de 23 pontos conferidos nas telas mobile e desktop.

## Convite universal
- [x] Unificar código por cliente e vínculo global de indicação, preservando convites antigos.
- [x] Pagar uma única vez na primeira compra global, com histórico na loja da compra.
- [x] Atualizar compartilhamento e testar troca de loja, primeira compra, repetição e autoindicação: 84 testes aprovados, incluindo 11 reais; cadastro, troca de loja e compras em dois caixas confirmados nas telas.

- [x] Conferir permissões, funções e armazenamento reais.
- [x] Mostrar SQL e aplicar correções de acesso sem novas funcionalidades.
- [x] Testar bloqueios e acessos permitidos; registrar resultado (33 testes aprovados).

## Convite Google e PIN de todos os perfis
- [x] Manter convite Google imediatamente após pesquisa e no histórico/status, sem pontos extras.
- [x] Formulário compartilhado com PIN atual, novo e confirmação; acesso nos cabeçalhos de empresa, caixa e admin.
- [x] Testar validação e reautenticação com mocks; suíte com 57 aprovados, 46 testes reais ignorados; quatro áreas protegidas e entrada mobile sem erros.
- [ ] Verificar pesquisa e troca de PIN com conta real: sessão indisponível no Supabase externo.

# Pontos por foto
- [x] Proteger envios, limites diários e aprovação atômica no Supabase.
- [x] Criar envio com prévia e revisão dos prints no visual do Voltei.
- [x] Testar regras e fluxo completo: 7 testes de acesso reais; envio, recusa, aprovação, +30 pontos e bloqueio diário verificados.

# Prêmios e Resumo da empresa
- [x] Proteger edição de regras e prêmios pela equipe da própria loja.
- [x] Completar lista de prêmios, retorno e cadastro.
- [x] Completar indicadores mensais e contatos dos clientes ausentes.
- [x] Testar cálculos, isolamento e fluxos reais: 7 testes locais e 6 de acesso reais; regra, cadastro, ativação, resumo e mensagem de WhatsApp verificados.
- [x] Área /admin com planos (Básico, Profissional, Premium), MRR, nova empresa e acesso do dono; bloqueio por plano no painel da empresa.

# Sessão e botão Sair
- [x] Botão Sair no topo da tela /caixa: encerra a sessão, limpa o cache e volta para a entrada.
- [x] Redirecionar na entrada só com sessão ativa e válida; depois de Sair a tela de login permanece aberta.
- [x] Testar: 37 testes aprovados; entrada, Sair e botão Voltar verificados no app.
- [x] Botão Sair também no cabeçalho de /empresa, /cliente e /admin, com o mesmo padrão visual.
- [x] Testar nas três áreas: entrada, Sair e botão Voltar verificados; 37 testes aprovados.

## Prêmios: limite Básico, sugestão e edição
- [x] Limite 3 ativos no Básico, sugestão 5%, editar prêmio

## Pesquisa de satisfação Premium
- [x] Adicionar configuração e pesquisa interna com pontos atômicos, uma resposta por cliente/loja.
- [x] Configuração do dono, notas 1–5 do cliente e convite opcional ao Google sem seleção por nota.
- [x] Executar suíte e verificar entrada e proteção da página em computador/celular. Fluxo autenticado não verificado: Supabase externo sem sessão disponível; testes de acesso reais são opt-in.

## Multi-loja e logos
- [x] Adicionar cidade, logos, descoberta segura e participação com zero pontos.
- [x] Cadastro/edição de empresas com logo e cidade; cabeçalhos com identidade da loja.
- [x] Carteira com seleção de loja, prêmios, fotos e extrato separados; vitrine de lojas ativas.
- [x] Testar suíte e fluxos disponíveis: 51 aprovados, 46 testes reais ignorados sem tokens; entrada mobile e proteção verificadas.
- [ ] Verificar participação e troca de loja autenticadas: não fazem parte desta correção.
- [ ] Liberar bucket público company-logos: bloqueado pela configuração do workspace; leitura autenticada funciona sem exposição anônima.

## Correção do fluxo de logos
- [x] Reproduzir a falha de exibição e validar o arquivo existente no armazenamento.
- [x] Corrigir a leitura autorizada das logos, inclusive de lojas ativas que o cliente ainda não participa.
- [x] Conferir logo no admin, empresa, configurações, carteira e vitrine do cliente, com iniciais como reserva.
- [x] Validar upload real, edição e limpeza; suíte com 72 aprovados e 3 testes reais de logos preparados para execução com tokens.

## Envio de acesso no WhatsApp
- [x] Card de confirmação com dono, loja, WhatsApp e PIN provisório na criação de loja e na criação de acesso do dono.
- [x] Botão verde "Enviar Acesso no WhatsApp" abrindo o wa.me com mensagem pronta (loja, WhatsApp, PIN e link de entrada).
- [x] Testar: 62 aprovados; dois fluxos verificados no app com loja temporária criada e excluída.

## Auditoria Advisor Supabase
- [x] Inventariar 20 avisos atuais, RLS, funções, permissões e armazenamento.
- [x] Mostrar SQL e aplicar bloqueio de helper interno e permissões mínimas da pesquisa, preservando RPCs autorizadas.
- [x] Validar 9 invariantes no banco: RLS, search_path, bloqueios, leitura da pesquisa e prints privados; suíte com 48 aprovados e 43 testes reais ignorados por falta de tokens.
- [ ] Proteção de senhas vazadas: depende de configuração no Supabase externo e compatibilidade com PIN de 6 dígitos.

## Administração agrupada por dono e cobrança por unidade
- [x] Campo de tipo de cobrança (principal/adicional), marcação automática ao vincular loja a dono que já tem loja e ajuste pelo admin.
- [x] Cards por dono com unidades, subtotal, etiquetas e ações compactas; MRR e contagem de planos atualizados.
- [x] Testes: 226 aprovados; tela com login de administrador não conferida (sem sessão do Supabase externo no ambiente).
