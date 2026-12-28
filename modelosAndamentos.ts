// Modelos de peças por ANDAMENTO do processo.
// Cada modelo responde: "o processo andou assim, qual peça eu faço?".
// O título sempre segue o padrão "Andamento → Peça". Os campos [ENTRE COLCHETES] são para preencher.
// Revise sempre o conteúdo, os prazos e a jurisprudência antes de protocolar.

import type { OfficeTemplate } from './defaultTemplates';

type Area = 'Família' | 'Trabalhista' | 'Cível / JEC' | 'Cível / Execução';

type Ctx = { area: Area; slug: string; ender: string; partes: string; aut: string; reu: string; tribunal: string; trab: boolean; fam: boolean };

const CIVEL_ENDER = 'EXCELENTÍSSIMO(A) SENHOR(A) DOUTOR(A) JUIZ(A) DE DIREITO DA [Nª] VARA CÍVEL (OU DO JUIZADO ESPECIAL CÍVEL) DA COMARCA DE [CIDADE]/ES';

const CTX: Record<Area, Ctx> = {
  'Família': { area: 'Família', slug: 'fam', ender: 'EXCELENTÍSSIMO(A) SENHOR(A) DOUTOR(A) JUIZ(A) DE DIREITO DA [Nª] VARA DE FAMÍLIA DA COMARCA DE [CIDADE]/ES', partes: 'Autor(a): [NOME]  |  Réu/Ré: [NOME]', aut: 'Autor(a)', reu: 'Réu/Ré', tribunal: 'Egrégio Tribunal de Justiça do Estado do Espírito Santo', trab: false, fam: true },
  'Trabalhista': { area: 'Trabalhista', slug: 'trab', ender: 'EXCELENTÍSSIMO(A) SENHOR(A) DOUTOR(A) JUIZ(A) DO TRABALHO DA [Nª] VARA DO TRABALHO DE [CIDADE]/ES', partes: 'Reclamante: [NOME]  |  Reclamada: [NOME]', aut: 'Reclamante', reu: 'Reclamada', tribunal: 'Egrégio Tribunal Regional do Trabalho da 17ª Região', trab: true, fam: false },
  'Cível / JEC': { area: 'Cível / JEC', slug: 'civ', ender: CIVEL_ENDER, partes: 'Autor(a): [NOME]  |  Réu/Ré: [NOME]', aut: 'Autor(a)', reu: 'Réu/Ré', tribunal: 'Egrégio Tribunal de Justiça do Estado do Espírito Santo', trab: false, fam: false },
  'Cível / Execução': { area: 'Cível / Execução', slug: 'exe', ender: CIVEL_ENDER, partes: 'Exequente: [NOME]  |  Executado(a): [NOME]', aut: 'Exequente', reu: 'Executado(a)', tribunal: 'Egrégio Tribunal de Justiça do Estado do Espírito Santo', trab: false, fam: false }
};

const abre = (c: Ctx, lado: 'aut' | 'reu', texto: string) =>
  `${c.ender}\n\nProcesso nº: [NÚMERO DO PROCESSO]\n${c.partes}\n\n[NOME DO CLIENTE], já qualificado(a) nos autos do processo em epígrafe, ${lado === 'aut' ? c.aut : c.reu}, por sua advogada que esta subscreve, vem, respeitosamente, perante Vossa Excelência, ${texto}`;

const FECHO = '\n\nTermos em que pede deferimento.\nSerra/ES, [DATA].\n\nDra. Valeska Monteiro\nOAB/ES 41.715';

type Peca = { chave: string; areas: Area[]; andamento: (c: Ctx) => string; peca: (c: Ctx) => string; quando: (c: Ctx) => string; corpo: (c: Ctx) => string };

const PECAS: Peca[] = [
  // ------------------------------------------------------------------ CONTESTAÇÃO
  {
    chave: 'contestacao', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: () => 'Citação', peca: () => 'Contestação',
    quando: c => c.trab ? 'Reclamada citada. Defesa na audiência ou no PJe até o prazo fixado (art. 847 da CLT).' : c.fam ? 'Réu citado. O prazo de 15 dias úteis conta da audiência de mediação ou conciliação (arts. 695 e 697 do CPC).' : 'Réu citado. Prazo de 15 dias úteis (art. 335 do CPC). No JEC, a defesa é apresentada até a audiência (art. 30 da Lei 9.099/95).',
    corpo: c => abre(c, 'reu', `apresentar CONTESTAÇÃO, ${c.trab ? 'com fundamento nos arts. 767 e 847 da CLT e no art. 341 do CPC' : 'com fundamento nos arts. 335 e seguintes do CPC'}, pelas razões de fato e de direito a seguir.

I. DA TEMPESTIVIDADE

${c.trab ? 'A defesa é apresentada dentro do prazo fixado pelo Juízo para a audiência designada para [DATA].' : c.fam ? 'A citação ocorreu em [DATA]. Nas ações de família, o prazo de 15 dias úteis para contestar conta da audiência de mediação ou conciliação [realizada/designada para DATA] (arts. 695 e 697 do CPC). A contestação é, portanto, tempestiva.' : 'A citação ocorreu em [DATA] e o prazo de 15 dias úteis (arts. 219 e 335 do CPC) termina em [DATA FINAL]. A contestação é, portanto, tempestiva.'}

II. SÍNTESE DA INICIAL

[RESUMIR EM POUCAS LINHAS O QUE A PARTE ADVERSA ALEGA E PEDE.]

III. DAS PRELIMINARES E PREJUDICIAIS

[INCLUIR SOMENTE AS QUE FOREM CABÍVEIS: ${c.trab ? 'inépcia por pedidos sem valor (art. 840, §1º, da CLT), ilegitimidade, prescrição bienal e quinquenal (art. 7º, XXIX, da CF e art. 11 da CLT), impugnação à gratuidade' : 'inépcia, ilegitimidade, incompetência, falta de interesse de agir, impugnação à gratuidade (art. 100 do CPC), prescrição (art. 487, II)'}. Ver art. ${c.trab ? '337 do CPC, aplicado subsidiariamente' : '337 do CPC'}.]

IV. DO MÉRITO

Nos termos do art. 341 do CPC, impugnam-se especificamente os fatos narrados na inicial, que se presumem verdadeiros se não forem contestados.

a) [FATO ALEGADO] – [VERSÃO DA CONTESTANTE E PROVA CORRESPONDENTE]
b) [FATO ALEGADO] – [VERSÃO DA CONTESTANTE E PROVA CORRESPONDENTE]
${c.trab ? 'c) Compensação e dedução de valores já pagos (art. 767 da CLT): [DESCREVER]\n' : ''}
[INSERIR FUNDAMENTOS LEGAIS E JURISPRUDÊNCIA APLICÁVEL: ${c.fam ? 'arts. 1.694 e 1.703 do CC, art. 1.583 e seguintes do CC, ECA' : c.trab ? 'CLT, Súmulas do TST' : 'CC, CDC, súmulas do STJ'}.]

V. DAS PROVAS

Protesta pela produção de todos os meios de prova admitidos, em especial [documental, testemunhal, pericial e depoimento pessoal].

VI. DOS PEDIDOS

Ante o exposto, requer:

a) o acolhimento das preliminares, com a extinção do processo sem resolução do mérito, se for o caso;
b) no mérito, a total improcedência dos pedidos;
c) a condenação da parte adversa ao pagamento das custas e dos honorários de sucumbência (${c.trab ? 'art. 791-A da CLT' : 'art. 85 do CPC'});${c.fam ? '\nd) a intimação do Ministério Público, havendo interesse de incapaz (art. 178, II, do CPC);' : ''}
${c.fam ? 'e' : 'd'}) a produção de todas as provas em direito admitidas.${FECHO}`)
  },

  // ------------------------------------------------------------------ RÉPLICA
  {
    chave: 'replica', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: () => 'Contestação juntada', peca: c => c.trab ? 'Manifestação sobre a defesa e os documentos' : 'Réplica à contestação',
    quando: c => c.trab ? 'A reclamada juntou defesa e documentos. Prazo conforme despacho (em geral 5 a 15 dias).' : 'Réu contestou. Prazo de 15 dias úteis (arts. 350 e 351 do CPC).',
    corpo: c => abre(c, 'aut', `${c.trab ? 'apresentar MANIFESTAÇÃO SOBRE A DEFESA E OS DOCUMENTOS' : 'apresentar RÉPLICA À CONTESTAÇÃO'}, nos termos dos arts. 350 e 351 do CPC${c.trab ? ', aplicados subsidiariamente (art. 769 da CLT)' : ''}, pelos motivos a seguir.

I. DA TEMPESTIVIDADE

A intimação ocorreu em [DATA] e a manifestação é apresentada dentro do prazo.

II. DAS PRELIMINARES ARGUIDAS

[RESPONDER UMA A UMA. Se não houver preliminar, indicar: "A defesa não arguiu matérias do art. 337 do CPC."]

III. DO MÉRITO

A defesa não afasta os fatos e os direitos expostos na inicial, que ficam integralmente ratificados. Em especial:

a) [ALEGAÇÃO DA DEFESA] – [RESPOSTA E PROVA]
b) [ALEGAÇÃO DA DEFESA] – [RESPOSTA E PROVA]

Os fatos não impugnados especificamente presumem-se verdadeiros (art. 341 do CPC): [LISTAR].

IV. DOS DOCUMENTOS JUNTADOS

[IMPUGNAR, SE FOR O CASO, a autenticidade, o conteúdo ou a pertinência dos documentos, com fundamento no art. 436 do CPC.]

V. DOS PEDIDOS

Ante o exposto, requer o acolhimento integral dos pedidos da inicial, a rejeição das preliminares e das teses da defesa, e a produção das provas já requeridas${c.fam ? ', com intimação do Ministério Público, se houver interesse de incapaz' : ''}.${FECHO}`)
  },

  // ------------------------------------------------------------------ EMENDA
  {
    chave: 'emenda', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: () => 'Intimação para emendar a inicial', peca: () => 'Emenda à petição inicial',
    quando: c => c.trab ? 'O juiz apontou falta de requisito da inicial, como pedidos sem valor (art. 840, §1º, da CLT).' : 'O juiz apontou defeito ou falta de documento na inicial. Prazo de 15 dias (art. 321 do CPC).',
    corpo: c => abre(c, 'aut', `em cumprimento ao despacho de [ID/FLS.], apresentar EMENDA À PETIÇÃO INICIAL, com fundamento no ${c.trab ? 'art. 840, §§1º e 3º, da CLT e no art. 321 do CPC' : 'art. 321 do CPC'}.

I. DO QUE FOI DETERMINADO

O Juízo determinou: [TRANSCREVER A DETERMINAÇÃO].

II. DO CUMPRIMENTO

[INFORMAR O QUE FOI CORRIGIDO. Exemplos: ${c.trab ? 'indicação do valor de cada pedido, conforme planilha anexa; ' : 'juntada de comprovante de endereço, procuração e documentos pessoais; adequação do valor da causa ao proveito econômico (art. 292 do CPC); '}esclarecimento de causa de pedir ou de pedido.]

${c.trab ? 'Os valores indicados são estimativos e não limitam a condenação (art. 840, §1º, da CLT e entendimento do TST).\n\n' : ''}III. DO PEDIDO

Requer o recebimento da emenda e o regular prosseguimento do feito, com a citação da parte adversa${c.fam ? ' e a intimação do Ministério Público, se houver interesse de incapaz' : ''}.${FECHO}`)
  },

  // ------------------------------------------------------------------ REDESIGNAÇÃO
  {
    chave: 'redesignacao', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: () => 'Audiência designada', peca: () => 'Pedido de redesignação',
    quando: () => 'A parte, a advogada ou testemunha não pode comparecer por motivo justificado. Protocolar o quanto antes e sempre com prova.',
    corpo: c => abre(c, 'aut', `requerer a REDESIGNAÇÃO DA AUDIÊNCIA designada para [DATA E HORA], com fundamento no art. 362, II, e §1º, do CPC${c.trab ? ', aplicado subsidiariamente (art. 769 da CLT)' : ''}.

I. DO MOTIVO

[DESCREVER O IMPEDIMENTO. Exemplos: internação ou doença da parte, com atestado; audiência no mesmo horário em outro processo (indicar número e juntar a pauta); falecimento de familiar; impossibilidade de comparecimento de testemunha essencial.]

O impedimento está comprovado pelo documento anexo, juntado antes da abertura da audiência, como exige o art. 362, §1º, do CPC.

II. DA AUSÊNCIA DE PREJUÍZO

O pedido é feito de boa-fé, sem finalidade protelatória, e a nova data não causa prejuízo à parte adversa.

III. DO PEDIDO

Requer a redesignação da audiência para data posterior, preferencialmente entre [DATAS SUGERIDAS], com as intimações necessárias.${FECHO}`)
  },

  // ------------------------------------------------------------------ AUSÊNCIA
  {
    chave: 'ausencia', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: () => 'Ausência em audiência', peca: c => c.trab ? 'Justificativa de ausência da reclamante' : 'Justificativa de ausência',
    quando: c => c.trab ? 'A reclamante faltou e o processo foi arquivado. Prazo de 15 dias para justificar (art. 844, §2º, da CLT).' : 'A parte faltou à audiência. Justificar o quanto antes para evitar multa (art. 334, §8º, do CPC) ou extinção.',
    corpo: c => abre(c, 'aut', c.trab
      ? `apresentar JUSTIFICATIVA DE AUSÊNCIA à audiência realizada em [DATA], com fundamento no art. 844, §2º, da CLT.

I. DO MOTIVO

A reclamante não pôde comparecer por motivo legalmente justificável: [DESCREVER. Exemplos: doença com atestado indicando o período; internação; acidente; falecimento de familiar; falta de intimação].

II. DA TEMPESTIVIDADE

A justificativa é apresentada no prazo de 15 dias previsto no art. 844, §2º, da CLT, contado do arquivamento.

III. DOS PEDIDOS

Requer:

a) o acolhimento da justificativa e a dispensa do pagamento das custas;
b) a reconsideração do arquivamento, com o prosseguimento do feito e a designação de nova audiência;
c) subsidiariamente, caso mantido o arquivamento, a manutenção da gratuidade da justiça já requerida.${FECHO}`
      : `apresentar JUSTIFICATIVA DE AUSÊNCIA à audiência realizada em [DATA], com fundamento nos arts. 334, §8º, e 362 do CPC.

I. DO MOTIVO

A parte não pôde comparecer por motivo justificado: [DESCREVER E ANEXAR PROVA. Exemplos: atestado médico, internação, impedimento de transporte, ausência de intimação].

II. DA AUSÊNCIA DE ATO ATENTATÓRIO

A falta não teve intenção de desprestigiar a Justiça, mas decorreu de fato alheio à vontade da parte, o que afasta a multa do art. 334, §8º, do CPC${c.area === 'Cível / JEC' ? ' e a extinção prevista no art. 51, I, da Lei 9.099/95' : ''}.

III. DOS PEDIDOS

Requer o acolhimento da justificativa, o afastamento de qualquer penalidade e a designação de nova audiência.${FECHO}`)
  },

  // ------------------------------------------------------------------ ROL DE TESTEMUNHAS
  {
    chave: 'rol', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: () => 'Audiência de instrução designada', peca: () => 'Rol de testemunhas',
    quando: c => c.trab ? 'Audiência de instrução marcada. Até 3 testemunhas no rito ordinário (art. 821) e 2 no sumaríssimo (art. 852-H, §2º, da CLT).' : 'Juiz abriu prazo para o rol (art. 357, §4º, do CPC: até 15 dias). Máximo de 10 testemunhas, 3 por fato (art. 357, §6º).',
    corpo: c => abre(c, 'aut', `apresentar o ROL DE TESTEMUNHAS, nos termos do ${c.trab ? 'art. 821 da CLT e art. 357, §4º, do CPC' : 'art. 357, §4º, do CPC'}.

TESTEMUNHAS:

1. [NOME COMPLETO], [profissão], CPF [CPF], residente à [ENDEREÇO COMPLETO], CEP [CEP]. Fato a provar: [INDICAR].
2. [NOME COMPLETO], [profissão], CPF [CPF], residente à [ENDEREÇO COMPLETO], CEP [CEP]. Fato a provar: [INDICAR].
3. [NOME COMPLETO], [profissão], CPF [CPF], residente à [ENDEREÇO COMPLETO], CEP [CEP]. Fato a provar: [INDICAR].

${c.trab ? 'As testemunhas comparecerão à audiência independentemente de intimação (art. 825 da CLT). ' : 'As testemunhas comparecerão à audiência independentemente de intimação, que será feita por esta advogada (art. 455 do CPC). '}[OU: requer a intimação das testemunhas, por não ser possível o comparecimento espontâneo, na forma do art. ${c.trab ? '825, parágrafo único, da CLT' : '455, §4º, do CPC'}.]

Requer, ainda, a colheita do depoimento pessoal da parte adversa, sob pena de confissão (art. 385, §1º, do CPC).${FECHO}`)
  },

  // ------------------------------------------------------------------ QUESITOS
  {
    chave: 'quesitos', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: c => c.fam ? 'Perícia ou estudo psicossocial determinado' : 'Perícia determinada', peca: () => 'Quesitos e indicação de assistente técnico',
    quando: c => c.trab ? 'Perícia deferida, como insalubridade ou periculosidade (art. 195, §2º, da CLT). Prazo de 15 dias (art. 465, §1º, do CPC).' : 'Perícia deferida. Prazo de 15 dias para indicar assistente técnico e apresentar quesitos (art. 465, §1º, do CPC).',
    corpo: c => abre(c, 'aut', `apresentar QUESITOS e INDICAR ASSISTENTE TÉCNICO, nos termos do art. 465, §1º, do CPC.

I. DO ASSISTENTE TÉCNICO

Indica como assistente técnico: [NOME], [profissão/registro profissional], [E-MAIL E TELEFONE]. [OU: não indica assistente técnico.]

II. DOS QUESITOS

${c.fam ? `1. Qual é o contexto familiar atual da criança/adolescente e de cada genitor?
2. Existe vínculo afetivo consolidado com cada genitor? Descreva.
3. Quais são as condições de moradia, rotina, saúde e educação oferecidas por cada genitor?
4. Há indícios de alienação parental, violência ou negligência? Em caso positivo, descreva.
5. Qual modelo de guarda e de convivência atende melhor ao interesse da criança (arts. 1.583 e 1.584 do CC)?
6. [QUESITOS ESPECÍFICOS DO CASO.]` : c.trab ? `1. Qual era a função exercida pelo(a) reclamante e quais eram suas atividades diárias?
2. O(a) reclamante esteve exposto(a) a [agente insalubre/perigoso]? Descreva a intensidade e o tempo de exposição.
3. Havia fornecimento de EPIs? Foram eficazes, com Certificado de Aprovação válido e fiscalização do uso?
4. A exposição se enquadra nas normas regulamentadoras (NR-15 e NR-16)? Indicar o grau.
5. Qual o período de exposição?
6. [QUESITOS ESPECÍFICOS DO CASO.]` : `1. Qual é o objeto da perícia e qual a metodologia adotada?
2. [QUESITO SOBRE O FATO TÉCNICO CONTROVERTIDO.]
3. [QUESITO SOBRE A CAUSA DO DANO OU DEFEITO.]
4. [QUESITO SOBRE O VALOR OU A EXTENSÃO DO DANO.]
5. Há outros elementos que o perito considere relevantes para o esclarecimento dos fatos?`}

III. DO PEDIDO

Requer o recebimento dos quesitos e a intimação do assistente técnico indicado sobre data, hora e local da diligência, bem como a reserva do direito de apresentar quesitos suplementares (art. 469 do CPC).${FECHO}`)
  },

  // ------------------------------------------------------------------ LAUDO
  {
    chave: 'laudo', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: c => c.fam ? 'Laudo ou estudo psicossocial juntado' : 'Laudo pericial juntado', peca: () => 'Manifestação sobre o laudo',
    quando: () => 'Perito juntou o laudo. Prazo de 15 dias úteis para as partes se manifestarem (art. 477, §1º, do CPC).',
    corpo: c => abre(c, 'aut', `manifestar-se sobre o ${c.fam ? 'LAUDO/ESTUDO PSICOSSOCIAL' : 'LAUDO PERICIAL'} juntado em [DATA], nos termos do art. 477, §1º, do CPC.

I. SÍNTESE DA CONCLUSÃO

[RESUMIR AS CONCLUSÕES DO(A) PERITO(A).]

II. DA MANIFESTAÇÃO

[ESCOLHER:]
(A) A parte concorda com as conclusões do laudo, que confirmam [FATO RELEVANTE], e requer sua homologação como prova.
(B) A parte discorda parcialmente do laudo, pelos seguintes motivos: [APONTAR OS PONTOS ESPECÍFICOS, com apoio do parecer do assistente técnico, se houver].

III. DOS PEDIDOS

Requer:

a) ${c.fam ? 'a consideração das conclusões do estudo, em especial quanto ao melhor interesse da criança;' : 'a consideração das conclusões do laudo na sentença;'}
b) se necessário, a intimação do(a) perito(a) para prestar esclarecimentos (art. 477, §3º, do CPC);
c) o prosseguimento do feito${c.fam ? ', com a intimação do Ministério Público' : ''}.${FECHO}`)
  },

  // ------------------------------------------------------------------ DOCUMENTOS
  {
    chave: 'documentos', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: () => 'Documentos juntados pela parte contrária', peca: () => 'Manifestação sobre documentos',
    quando: () => 'A parte contrária juntou documentos. Prazo de 15 dias úteis (art. 437, §1º, do CPC) ou o fixado em despacho.',
    corpo: c => abre(c, 'aut', `manifestar-se sobre os DOCUMENTOS juntados pela parte adversa em [DATA], nos termos do art. 437, §1º, do CPC${c.trab ? ' (aplicado subsidiariamente, art. 769 da CLT)' : ''}.

I. DOS DOCUMENTOS

Foram juntados: [LISTAR OS DOCUMENTOS E OS IDs].

II. DA MANIFESTAÇÃO

[ESCOLHER PARA CADA DOCUMENTO:]
a) [DOCUMENTO] – sem impugnação. Reconhece-se o que ele comprova: [INDICAR].
b) [DOCUMENTO] – impugna-se por [falsidade, ausência de assinatura, falta de autenticidade, ausência de pertinência, produção unilateral]. Requer a intimação da parte adversa para esclarecer a origem (art. 436 do CPC).

III. DO PEDIDO

Requer o prosseguimento do feito, com a consideração desta manifestação${c.trab ? ', e a juntada de documentos em contraprova, se o Juízo assim permitir' : ''}.${FECHO}`)
  },

  // ------------------------------------------------------------------ PARECER MP (FAMÍLIA)
  {
    chave: 'parecer-mp', areas: ['Família'],
    andamento: () => 'Parecer do Ministério Público juntado', peca: () => 'Manifestação sobre o parecer do MP',
    quando: () => 'O Ministério Público atuou por haver interesse de criança, adolescente ou incapaz (arts. 178, II, e 179 do CPC).',
    corpo: c => abre(c, 'aut', `manifestar-se sobre o PARECER DO MINISTÉRIO PÚBLICO juntado em [DATA], com base nos arts. 178, II, e 179 do CPC.

I. DO PARECER

O Ministério Público opinou pelo seguinte: [RESUMIR].

II. DA MANIFESTAÇÃO

[ESCOLHER:]
(A) A parte está de acordo com o parecer, que atende ao melhor interesse da criança, e requer seu acolhimento.
(B) A parte discorda do parecer no ponto em que [INDICAR], pelos seguintes motivos: [FUNDAMENTAR, com base nos arts. 1.583 e 1.584 do CC e no art. 227 da CF].

III. DO PEDIDO

Requer o prosseguimento do feito e o julgamento conforme os pedidos da inicial.${FECHO}`)
  },

  // ------------------------------------------------------------------ AGRAVO DE INSTRUMENTO
  {
    chave: 'agravo', areas: ['Família', 'Cível / JEC'],
    andamento: () => 'Decisão interlocutória desfavorável', peca: () => 'Agravo de instrumento',
    quando: c => c.fam ? 'Ex.: indeferimento de alimentos provisórios ou de guarda liminar. Prazo de 15 dias úteis (arts. 1.015 e 1.003, §5º, do CPC).' : 'Decisão do art. 1.015 do CPC (ex.: tutela de urgência, gratuidade). Prazo de 15 dias úteis. Admite-se fora do rol quando houver urgência (Tema 988 do STJ).',
    corpo: c => `EXCELENTÍSSIMO(A) SENHOR(A) DESEMBARGADOR(A) PRESIDENTE DO ${c.tribunal.toUpperCase().replace('EGRÉGIO ', '')}

AGRAVO DE INSTRUMENTO com pedido de ${c.fam ? 'tutela antecipada recursal' : 'efeito suspensivo / tutela antecipada recursal'}

Agravante: [NOME DO CLIENTE]
Agravado(a): [NOME]
Processo de origem: [NÚMERO], [Nª] ${c.fam ? 'Vara de Família' : 'Vara Cível'} de [CIDADE]/ES

[NOME DO CLIENTE], já qualificado(a), por sua advogada, vem, com fundamento nos arts. 1.015 e seguintes do CPC, interpor AGRAVO DE INSTRUMENTO contra a decisão de [ID/FLS.], proferida em [DATA], pelas razões a seguir.

I. DA TEMPESTIVIDADE E DO CABIMENTO

A intimação ocorreu em [DATA] e o recurso é interposto dentro do prazo de 15 dias úteis (art. 1.003, §5º). A decisão se enquadra no art. 1.015, [INCISO] do CPC${c.fam ? ' (tutela provisória: inciso I)' : ''}. [Se for fora do rol: cabível pela taxatividade mitigada, Tema 988 do STJ, pela urgência decorrente da inutilidade do julgamento posterior.]

II. DAS PEÇAS OBRIGATÓRIAS (art. 1.017 do CPC)

Instruem o recurso: petição inicial, contestação, petição que ensejou a decisão, decisão agravada, certidão de intimação e procurações. [Se houver, comprovante de preparo; ou gratuidade da justiça (art. 99, §7º).]

III. DOS FATOS

[RESUMIR O PROCESSO E O QUE FOI DECIDIDO.]

IV. DAS RAZÕES PARA REFORMA

${c.fam ? 'Estão presentes a probabilidade do direito e o perigo de dano (art. 300 do CPC). O dever de sustento decorre do poder familiar (arts. 1.566, IV, e 1.634, I, do CC e art. 229 da CF). Os alimentos devem observar o binômio necessidade e possibilidade (art. 1.694, §1º, do CC). [DEMONSTRAR AS NECESSIDADES E AS POSSIBILIDADES, COM PROVAS.]' : '[DEMONSTRAR O ERRO DA DECISÃO, COM FUNDAMENTO LEGAL E JURISPRUDÊNCIA.] Presentes a probabilidade do direito e o perigo de dano (art. 300 do CPC).'}

V. DO PEDIDO DE ${c.fam ? 'TUTELA ANTECIPADA RECURSAL' : 'EFEITO SUSPENSIVO / TUTELA ANTECIPADA RECURSAL'}

Nos termos do art. 1.019, I, do CPC, requer a concessão imediata da medida, porque [DESCREVER O RISCO DE DANO GRAVE OU DE DIFÍCIL REPARAÇÃO].

VI. DOS PEDIDOS

Requer:

a) a concessão do pedido liminar;
b) a intimação do(a) agravado(a) para responder (art. 1.019, II);${c.fam ? '\nc) a intimação do Ministério Público (art. 1.019, III, e art. 178, II);' : ''}
${c.fam ? 'd' : 'c'}) no mérito, o provimento do recurso para reformar a decisão, [DESCREVER O RESULTADO PRETENDIDO];
${c.fam ? 'e' : 'd'}) a comunicação ao juízo de origem (art. 1.018 do CPC), se os autos não forem eletrônicos.${FECHO}`
  },

  // ------------------------------------------------------------------ PROTESTO ANTIPRECLUSIVO (TRAB)
  {
    chave: 'protesto', areas: ['Trabalhista'],
    andamento: () => 'Decisão interlocutória desfavorável', peca: () => 'Protesto antipreclusivo',
    quando: () => 'Na Justiça do Trabalho a decisão interlocutória não tem recurso imediato (art. 893, §1º, da CLT). Deve-se registrar o protesto na primeira oportunidade (art. 795).',
    corpo: c => `Ata de audiência / petição nos autos:

${abre(c, 'aut', `apresentar PROTESTO ANTIPRECLUSIVO contra a decisão de [ID/FLS. OU "proferida em audiência"], que [DESCREVER: indeferiu prova, indeferiu a oitiva de testemunha, encerrou a instrução, indeferiu perícia etc.].

A decisão cerceia o direito de defesa e a produção de prova (art. 5º, LV, da CF), porque [EXPLICAR O PREJUÍZO CONCRETO].

Nos termos dos arts. 795 e 893, §1º, da CLT, a nulidade é arguida na primeira oportunidade em que a parte fala nos autos. Requer, portanto, o registro do protesto, para que a matéria seja examinada em eventual recurso da decisão definitiva (art. 799, §2º, da CLT), e a reconsideração da decisão.`)}${FECHO}`
  },

  // ------------------------------------------------------------------ SENTENÇA → RECURSO
  {
    chave: 'apelacao', areas: ['Família', 'Cível / JEC'],
    andamento: () => 'Sentença desfavorável', peca: c => c.fam ? 'Apelação' : 'Apelação (vara cível)',
    quando: () => 'Sentença total ou parcialmente contrária. Prazo de 15 dias úteis (arts. 1.003, §5º, e 1.009 do CPC). No Juizado Especial use o modelo "Recurso inominado".',
    corpo: c => `${c.ender}

Processo nº: [NÚMERO DO PROCESSO]

[NOME DO CLIENTE], já qualificado(a), ${c.aut}, por sua advogada, não se conformando com a sentença de [ID/FLS.], vem, tempestivamente, interpor APELAÇÃO, com fundamento nos arts. 1.009 e seguintes do CPC, requerendo o recebimento do recurso no efeito [devolutivo e suspensivo / apenas devolutivo, art. 1.012] e a remessa ao ${c.tribunal}, com as razões anexas.

[Preparo recolhido (art. 1.007 do CPC). OU: recurso isento de preparo por ser a parte beneficiária da gratuidade da justiça (art. 99, §7º).]

Termos em que pede deferimento.
Serra/ES, [DATA].

Dra. Valeska Monteiro
OAB/ES 41.715

--------------------------------------------------

RAZÕES DE APELAÇÃO

Apelante: [NOME DO CLIENTE]
Apelado(a): [NOME]
Origem: [Nª] ${c.fam ? 'Vara de Família' : 'Vara Cível'} de [CIDADE]/ES

Egrégio Tribunal,
Colenda Câmara,
Eminentes Desembargadores,

I. SÍNTESE DOS AUTOS

[RESUMIR PEDIDOS, DEFESA, PROVAS PRODUZIDAS E O DISPOSITIVO DA SENTENÇA.]

II. DA TEMPESTIVIDADE E DO PREPARO

A intimação ocorreu em [DATA]. O recurso é tempestivo (prazo de 15 dias úteis) e [está preparado / dispensa preparo].

III. DAS RAZÕES PARA REFORMA OU ANULAÇÃO

a) [ERRO DE FATO: prova não considerada ou mal interpretada – indicar IDs]
b) [ERRO DE DIREITO: norma ou precedente aplicado incorretamente]
c) [NULIDADE: cerceamento de defesa, ausência de fundamentação (art. 489, §1º, do CPC)]
${c.fam ? 'd) Observância do melhor interesse da criança (art. 227 da CF e art. 1.583 e seguintes do CC): [DESENVOLVER, se for o caso].\n' : ''}
IV. DOS PEDIDOS

Requer o conhecimento e o provimento do recurso para:

a) reformar a sentença e julgar procedentes os pedidos da inicial [OU: anular a sentença e determinar o retorno dos autos à origem];
b) inverter os ônus da sucumbência;
c) majorar os honorários advocatícios na fase recursal (art. 85, §11, do CPC)${c.fam ? ';\nd) intimar o Ministério Público (art. 178, II, do CPC)' : ''}.

Serra/ES, [DATA].

Dra. Valeska Monteiro
OAB/ES 41.715`
  },
  {
    chave: 'recurso-inominado', areas: ['Cível / JEC'],
    andamento: () => 'Sentença desfavorável (Juizado Especial)', peca: () => 'Recurso inominado',
    quando: () => 'Sentença do Juizado Especial. Prazo de 10 dias (art. 42 da Lei 9.099/95). Preparo em até 48 horas depois da interposição, salvo gratuidade.',
    corpo: c => `EXCELENTÍSSIMO(A) SENHOR(A) DOUTOR(A) JUIZ(A) DE DIREITO DO [Nº] JUIZADO ESPECIAL CÍVEL DA COMARCA DE [CIDADE]/ES

Processo nº: [NÚMERO DO PROCESSO]

[NOME DO CLIENTE], já qualificado(a), Recorrente, por sua advogada, vem, tempestivamente, interpor RECURSO INOMINADO, com fundamento nos arts. 41 e 42 da Lei 9.099/95, contra a sentença de [ID/FLS.], requerendo o recebimento e a remessa à Egrégia Turma Recursal, com as razões a seguir.

[Preparo comprovado no prazo do art. 42, §1º, da Lei 9.099/95. OU: Recorrente beneficiário(a) da gratuidade da justiça, dispensado do preparo.]

RAZÕES DO RECURSO

Egrégia Turma Recursal,
Eminentes Juízes,

I. SÍNTESE DOS AUTOS

[RESUMIR PEDIDOS, DEFESA, PROVAS E O DISPOSITIVO DA SENTENÇA.]

II. DA TEMPESTIVIDADE

A intimação ocorreu em [DATA] e o recurso é interposto no prazo de 10 dias (art. 42 da Lei 9.099/95).

III. DAS RAZÕES PARA REFORMA

a) [ERRO NA VALORAÇÃO DA PROVA – indicar IDs]
b) [ERRO NA APLICAÇÃO DO DIREITO – CDC, CC, súmulas do STJ e enunciados do FONAJE]
c) [DANO MORAL: demonstrar a violação e a proporcionalidade do valor pedido]

IV. DOS PEDIDOS

Requer o conhecimento e o provimento do recurso para reformar a sentença e julgar procedentes os pedidos da inicial. Requer, ainda, a condenação da parte recorrida às custas e honorários de 10% a 20% sobre a condenação (art. 55 da Lei 9.099/95).${FECHO}`
  },
  {
    chave: 'recurso-ordinario', areas: ['Trabalhista'],
    andamento: () => 'Sentença desfavorável', peca: () => 'Recurso ordinário',
    quando: () => 'Sentença total ou parcialmente contrária. Prazo de 8 dias (art. 895, I, da CLT). Reclamada recolhe custas e depósito recursal (arts. 789 e 899).',
    corpo: c => `${c.ender}

Processo nº: [NÚMERO DO PROCESSO]

[NOME DO CLIENTE], já qualificado(a), Recorrente, por sua advogada, não se conformando com a sentença de [ID/FLS.], vem, tempestivamente, interpor RECURSO ORDINÁRIO, com fundamento no art. 895, I, da CLT, requerendo o recebimento e a remessa ao ${c.tribunal}, com as razões anexas.

[Se Reclamante: beneficiário(a) da justiça gratuita, dispensado de custas e depósito (art. 790, §3º, e art. 899, §10, da CLT). Se Reclamada: custas e depósito recursal comprovados, art. 789 e art. 899 da CLT.]

Termos em que pede deferimento.
Serra/ES, [DATA].

Dra. Valeska Monteiro
OAB/ES 41.715

--------------------------------------------------

RAZÕES DE RECURSO ORDINÁRIO

Recorrente: [NOME DO CLIENTE]
Recorrido(a): [NOME]
Origem: [Nª] Vara do Trabalho de [CIDADE]/ES

Egrégio Tribunal,
Colenda Turma,
Eminentes Desembargadores,

I. SÍNTESE DOS AUTOS

[RESUMIR PEDIDOS, DEFESA, PROVAS E O DISPOSITIVO DA SENTENÇA.]

II. DA TEMPESTIVIDADE E DO PREPARO

A intimação ocorreu em [DATA] e o recurso é interposto no prazo de 8 dias (art. 895, I, da CLT). [Comprovar custas e depósito, se for o caso.]

III. DAS RAZÕES PARA REFORMA

a) [CAPÍTULO RECORRIDO 1: ex. horas extras. Transcrever o trecho da sentença e demonstrar o erro, com apoio nas provas e na lei]
b) [CAPÍTULO RECORRIDO 2: ex. vínculo, verbas rescisórias, dano moral]
c) [HONORÁRIOS E CUSTAS: discutir, se for o caso, o art. 791-A da CLT e a gratuidade]
[Se Reclamada: incluir os tópicos de prescrição, compensação e limitação da condenação aos valores indicados na inicial.]

IV. DOS PEDIDOS

Requer o conhecimento e o provimento do recurso para reformar a sentença nos capítulos impugnados, [DESCREVER O RESULTADO PRETENDIDO], com a inversão dos ônus da sucumbência.

Serra/ES, [DATA].

Dra. Valeska Monteiro
OAB/ES 41.715`
  },

  // ------------------------------------------------------------------ EMBARGOS DE DECLARAÇÃO
  {
    chave: 'embargos', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: () => 'Sentença ou decisão com omissão ou contradição', peca: () => 'Embargos de declaração',
    quando: c => c.trab ? 'Prazo de 5 dias (art. 897-A da CLT).' : 'Prazo de 5 dias úteis (art. 1.023 do CPC). No Juizado Especial, 5 dias (art. 49 da Lei 9.099/95). Interrompem o prazo do recurso.',
    corpo: c => abre(c, 'aut', `opor EMBARGOS DE DECLARAÇÃO contra a ${c.trab ? 'sentença/decisão' : 'sentença/decisão'} de [ID/FLS.], com fundamento no ${c.trab ? 'art. 897-A da CLT e nos arts. 1.022 e seguintes do CPC' : 'art. 1.022 do CPC [no Juizado Especial: arts. 48 e 49 da Lei 9.099/95]'}.

I. DA TEMPESTIVIDADE

A intimação ocorreu em [DATA] e os embargos são opostos no prazo de 5 dias.

II. DO VÍCIO

[ESCOLHER E DESCREVER:]
a) OMISSÃO: a decisão não se manifestou sobre [PEDIDO, ARGUMENTO OU PROVA RELEVANTE], apesar de ter sido suscitado em [ID/FLS.] (art. 1.022, II, e art. 489, §1º, IV, do CPC).
b) CONTRADIÇÃO: a fundamentação afirma [X], mas o dispositivo determina [Y].
c) OBSCURIDADE: o trecho [TRANSCREVER] não permite saber [O QUE FICOU INCERTO].
d) ERRO MATERIAL: [INDICAR, ex. valor, nome, data, cálculo].

III. DO EFEITO MODIFICATIVO

[Se a correção alterar o resultado: requer o efeito modificativo, com intimação da parte adversa para responder (art. 1.023, §2º, do CPC${c.trab ? ' e art. 897-A da CLT' : ''}).]

IV. DOS PEDIDOS

Requer o acolhimento dos embargos para sanar o vício apontado${c.trab ? '' : ' e, havendo recurso, o reconhecimento da interrupção do prazo (art. 1.026 do CPC)'}.${FECHO}`)
  },

  // ------------------------------------------------------------------ TRÂNSITO EM JULGADO → CUMPRIMENTO / EXECUÇÃO
  {
    chave: 'cumprimento-alimentos', areas: ['Família'],
    andamento: () => 'Sentença com trânsito em julgado ou decisão que fixou alimentos', peca: () => 'Cumprimento de sentença de alimentos',
    quando: () => 'O alimentante deixou de pagar. Prisão civil é cabível para as 3 últimas parcelas anteriores ao pedido e as vincendas (Súmula 309 do STJ; art. 528, §§3º e 7º, do CPC).',
    corpo: c => abre(c, 'aut', `requerer o CUMPRIMENTO DE SENTENÇA que fixou alimentos, com fundamento nos arts. 528 e seguintes do CPC, em face de [NOME DO ALIMENTANTE], já qualificado(a), pelos motivos a seguir.

I. DO TÍTULO

Por [sentença/decisão/acordo homologado] de [DATA], foram fixados alimentos de [R$ VALOR / PERCENTUAL], a serem pagos todo dia [DIA] de cada mês, mediante [depósito na conta INFORMAR / desconto em folha].

II. DO DÉBITO

O executado deixou de pagar as prestações de [MESES], que somam R$ [VALOR], conforme planilha de cálculo anexa. [Informar também as parcelas que vencerem no curso do processo.]

Nos termos da Súmula 309 do STJ e do art. 528, §7º, do CPC, o débito que autoriza a prisão compreende as três prestações anteriores ao ajuizamento e as que vencerem no curso do processo. As prestações mais antigas ([MESES]), no valor de R$ [VALOR], são cobradas pelo rito da penhora (art. 528, §8º, e art. 523 e seguintes do CPC).

III. DOS PEDIDOS

Requer:

a) a intimação pessoal do executado para, em 3 dias, pagar o débito, provar que o fez ou justificar a impossibilidade absoluta de fazê-lo (art. 528, caput e §2º);
b) não ocorrendo o pagamento nem justificativa aceita, o protesto do pronunciamento judicial (art. 528, §1º) e a decretação da prisão civil, pelo prazo de 1 a 3 meses, em regime fechado (art. 528, §§3º e 4º);
c) quanto às parcelas anteriores, a intimação para pagar em 15 dias, sob pena de multa de 10% e honorários de 10% (art. 523, §1º), seguindo-se a penhora;
d) o desconto em folha de pagamento do valor da pensão e de parte do débito (art. 529, caput e §3º do CPC), com ofício à empregadora;
e) a intimação do Ministério Público, havendo menor (art. 178, II);
f) a condenação do executado em honorários advocatícios (art. 85, §1º).

Dá-se à execução o valor de R$ [VALOR DO DÉBITO].${FECHO}`)
  },
  {
    chave: 'liquidacao-trab', areas: ['Trabalhista'],
    andamento: () => 'Trânsito em julgado', peca: () => 'Cálculos de liquidação e início da execução',
    quando: () => 'A sentença transitou em julgado ou o acordo foi descumprido. As partes apresentam cálculos no prazo do juiz (art. 879, §1º-B, da CLT).',
    corpo: c => abre(c, 'aut', `apresentar os CÁLCULOS DE LIQUIDAÇÃO e requerer o INÍCIO DA EXECUÇÃO, nos termos dos arts. 876, 879 e 880 da CLT.

I. DO TÍTULO

A sentença/acórdão de [ID/FLS.] transitou em julgado em [DATA] e condenou a Reclamada ao pagamento de [RESUMIR A CONDENAÇÃO].

II. DOS CÁLCULOS

Seguem os cálculos de liquidação, elaborados conforme os parâmetros da decisão exequenda, com atualização monetária e juros segundo o decidido pelo STF nas ADCs 58 e 59 (IPCA-E na fase pré-judicial e taxa SELIC a partir da citação), resultando em:

Principal bruto: R$ [VALOR]
Contribuições previdenciárias (cota do empregado e do empregador): R$ [VALOR]
Imposto de renda: R$ [VALOR]
Honorários de sucumbência (art. 791-A da CLT): R$ [VALOR]
Total: R$ [VALOR]

III. DOS PEDIDOS

Requer:

a) a homologação dos cálculos, ou a abertura de prazo para impugnação fundamentada (art. 879, §2º);
b) a citação da Reclamada para, em 48 horas, pagar a dívida ou garantir a execução, sob pena de penhora (art. 880);
c) o prosseguimento da execução com a pesquisa e a constrição de bens, na forma do art. 883 da CLT;
d) a expedição de ofício à Receita Federal para os recolhimentos devidos.${FECHO}`)
  },

  // ------------------------------------------------------------------ PENHORA ONLINE
  {
    chave: 'penhora', areas: ['Trabalhista', 'Cível / Execução'],
    andamento: () => 'Executado não pagou', peca: () => 'Pedido de penhora online (SISBAJUD)',
    quando: () => 'Prazo para pagamento terminou sem quitação. A penhora de dinheiro é prioritária (art. 835, I, do CPC).',
    corpo: c => abre(c, 'aut', `requerer a PENHORA ONLINE de ativos financeiros do Executado, pelo sistema SISBAJUD, com fundamento nos arts. 835, I, e 854 do CPC${c.trab ? ' e no art. 883 da CLT' : ''}.

I. DO DÉBITO

O Executado foi ${c.trab ? 'citado' : 'intimado'} em [DATA] e não pagou nem garantiu o juízo no prazo legal. O débito atualizado é de R$ [VALOR], conforme planilha anexa.

II. DO PEDIDO

Requer:

a) a realização de bloqueio de valores nas contas do Executado, [NOME] (CPF/CNPJ [NÚMERO]), até o limite de R$ [VALOR ATUALIZADO], sem prévia ciência, nos termos do art. 854 do CPC;
b) a transformação do bloqueio em penhora e a intimação do Executado para manifestação (art. 854, §§2º e 3º);
c) em caso de resultado infrutífero ou insuficiente, a reiteração da ordem e a pesquisa de veículos (RENAJUD) e de bens e rendimentos (INFOJUD), com fundamento nos arts. 772, III, e 774 do CPC;
d) a expedição de certidão de crédito para os fins do art. 517 e do art. 782, §3º, do CPC, se for o caso.${FECHO}`)
  },

  // ------------------------------------------------------------------ ACORDO
  {
    chave: 'acordo', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: () => 'Acordo entre as partes', peca: () => 'Petição de homologação de acordo',
    quando: c => c.fam ? 'As partes chegaram a acordo sobre guarda, convivência, alimentos ou partilha. O MP deve se manifestar se houver incapaz (art. 178, II, do CPC).' : 'As partes se compuseram. A sentença homologatória é título executivo (arts. 487, III, "b", e 515, II, do CPC).',
    corpo: c => `${c.ender}

Processo nº: [NÚMERO DO PROCESSO]
${c.partes}

[NOME DO CLIENTE] e [NOME DA PARTE ADVERSA], já qualificados nos autos, por seus advogados, vêm, respeitosamente, requerer a HOMOLOGAÇÃO DE ACORDO, com fundamento no art. 487, III, "b", do CPC${c.trab ? ' e nos arts. 764 e 831, parágrafo único, da CLT' : ''}, nos seguintes termos:

${c.fam ? `CLÁUSULA 1ª – DA GUARDA E DA CONVIVÊNCIA: a guarda do(a) menor [NOME] será [compartilhada, com residência-base na casa de ____ / unilateral]. A convivência com o outro genitor ocorrerá [DIAS E HORÁRIOS, férias e datas comemorativas].

CLÁUSULA 2ª – DOS ALIMENTOS: o(a) alimentante pagará R$ [VALOR] [ou __% dos rendimentos líquidos], todo dia [DIA], mediante [depósito em conta / desconto em folha], com reajuste anual pelo [ÍNDICE]. Despesas extraordinárias com saúde e educação serão divididas [PROPORÇÃO].

CLÁUSULA 3ª – DA PARTILHA (se houver): [DESCREVER OS BENS E A DIVISÃO].

CLÁUSULA 4ª – DO DESCUMPRIMENTO: o atraso no pagamento sujeita o devedor à execução (arts. 528 e seguintes do CPC).` : c.trab ? `CLÁUSULA 1ª – DO VALOR: a Reclamada pagará à Reclamante a quantia líquida de R$ [VALOR], em [NÚMERO] parcela(s), nas datas [DATAS], mediante depósito em [CONTA/ALVARÁ].

CLÁUSULA 2ª – DA DISCRIMINAÇÃO (art. 832, §3º, da CLT): R$ [VALOR] de natureza indenizatória e R$ [VALOR] de natureza salarial, com recolhimento previdenciário (cota do empregador) e fiscal.

CLÁUSULA 3ª – DA MULTA: o atraso de qualquer parcela implica o vencimento antecipado das demais e multa de [50% / OUTRO PERCENTUAL] sobre o saldo.

CLÁUSULA 4ª – DA QUITAÇÃO: com o pagamento integral, a Reclamante dá quitação do objeto do processo, [exceto: ____].` : `CLÁUSULA 1ª – DO VALOR: [PARTE] pagará a [PARTE] a quantia de R$ [VALOR], em [NÚMERO] parcela(s), nas datas [DATAS], por [PIX/DEPÓSITO/BOLETO].

CLÁUSULA 2ª – DA MULTA: o atraso implica o vencimento antecipado das demais parcelas e multa de [PERCENTUAL] sobre o saldo.

CLÁUSULA 3ª – DAS CUSTAS E HONORÁRIOS: [CADA PARTE ARCARÁ COM OS HONORÁRIOS DE SEUS ADVOGADOS / OUTRO AJUSTE].

CLÁUSULA 4ª – DA QUITAÇÃO: cumprido o acordo, as partes dão plena quitação do objeto do processo.`}

Requerem, assim, a homologação do acordo, com a extinção do feito com resolução do mérito${c.fam ? ', a intimação do Ministério Público para parecer' : ''} e a expedição de eventuais ofícios.${FECHO}

____________________________        ____________________________
[NOME DO CLIENTE]                         [NOME DA PARTE ADVERSA]`
  },

  // ------------------------------------------------------------------ LEVANTAMENTO
  {
    chave: 'levantamento', areas: ['Trabalhista', 'Cível / Execução'],
    andamento: () => 'Pagamento ou depósito judicial', peca: () => 'Pedido de levantamento (alvará)',
    quando: () => 'Houve depósito judicial ou bloqueio convertido em penhora. A procuração precisa ter poderes para receber e dar quitação.',
    corpo: c => abre(c, 'aut', `requerer a EXPEDIÇÃO DE ALVARÁ DE LEVANTAMENTO (mandado de levantamento ou transferência eletrônica), com fundamento no art. 906 do CPC${c.trab ? ' e no art. 769 da CLT' : ''}.

I. DO DEPÓSITO

Consta nos autos depósito judicial de R$ [VALOR], realizado em [DATA], conta judicial [NÚMERO/ID], [decorrente de pagamento voluntário / bloqueio SISBAJUD / depósito recursal].

II. DO PEDIDO

Requer a expedição de alvará, em nome de [NOME DO CLIENTE], CPF [CPF], ou, alternativamente, a transferência eletrônica à conta:

Banco: [BANCO]  |  Agência: [AGÊNCIA]  |  Conta: [CONTA]  |  Titular: [NOME E CPF]

${c.trab ? 'Requer, ainda, a retenção dos valores devidos a título de contribuição previdenciária e imposto de renda, e a liberação do saldo remanescente. ' : ''}Requer, por fim, que o valor correspondente aos honorários contratuais seja levantado diretamente por esta advogada, conforme contrato anexo (art. 22, §4º, da Lei 8.906/94), com poderes específicos na procuração.${FECHO}`)
  },

  // ------------------------------------------------------------------ REVELIA
  {
    chave: 'revelia', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: () => 'Réu não contestou (revelia)', peca: c => c.trab ? 'Pedido de revelia e confissão' : 'Pedido de julgamento antecipado',
    quando: c => c.trab ? 'Reclamada ausente à audiência ou sem defesa (art. 844 da CLT).' : 'Prazo da contestação terminou sem defesa (arts. 344 e 355, II, do CPC).',
    corpo: c => abre(c, 'aut', c.trab
      ? `requerer o reconhecimento da REVELIA e da CONFISSÃO FICTA da Reclamada, com fundamento no art. 844 da CLT.

I. DOS FATOS

A Reclamada foi regularmente notificada em [DATA] e não compareceu à audiência de [DATA] [nem apresentou defesa], conforme ata de [ID/FLS.].

II. DO DIREITO

O não comparecimento do reclamado à audiência importa revelia, além de confissão quanto à matéria de fato (art. 844, caput, da CLT). A inicial narra fatos que, por isso, se presumem verdadeiros.

III. DOS PEDIDOS

Requer a decretação da revelia e da confissão ficta, o encerramento da instrução, [dispensa da produção de provas] e o julgamento procedente dos pedidos.`
      : `requerer o JULGAMENTO ANTECIPADO DO MÉRITO, com fundamento nos arts. 344, 349 e 355, II, do CPC.

I. DOS FATOS

O(A) ${c.reu} foi citado(a) em [DATA] e deixou transcorrer o prazo para contestar, sem apresentar defesa, conforme certidão de [ID/FLS.].

II. DO DIREITO

Sendo revel o réu, presumem-se verdadeiras as alegações de fato formuladas pelo autor (art. 344 do CPC), e os prazos correm contra ele independentemente de intimação (art. 346). ${c.fam ? 'Se o litígio envolver direitos indisponíveis ou interesse de incapaz (como guarda e alimentos de menor), os efeitos da revelia podem ser afastados (art. 345, II) e o Ministério Público atua no processo (art. 178, II). Por isso, requer-se a análise das provas já juntadas. ' : ''}Não havendo requerimento de prova, o juiz conhecerá diretamente do pedido (art. 355, II).

III. DOS PEDIDOS

Requer o julgamento antecipado do mérito, com a procedência dos pedidos da inicial${c.fam ? ', após a manifestação do Ministério Público' : ''}.`)
    + FECHO
  },

  // ------------------------------------------------------------------ DAR ANDAMENTO
  {
    chave: 'prosseguimento', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: () => 'Intimação para dar andamento', peca: () => 'Petição de prosseguimento',
    quando: () => 'O juiz intimou a parte para dar andamento em 5 dias, sob pena de extinção por abandono (art. 485, III e §1º, do CPC).',
    corpo: c => abre(c, 'aut', `manifestar-se, em atenção ao despacho de [ID/FLS.], para informar que NÃO HÁ ABANDONO da causa e requerer o prosseguimento do feito, nos termos do art. 485, III e §1º, do CPC.

I. DO INTERESSE NO PROSSEGUIMENTO

A parte mantém integral interesse no processo e acompanha o seu andamento por meio de sua advogada. [EXPLICAR O MOTIVO DA DEMORA, se for o caso: ex. aguardando documento, diligência, cumprimento de decisão.]

II. DO QUE SE REQUER

a) o regular prosseguimento do feito;
b) [indicar a providência necessária: citação por edital, expedição de ofício, intimação da parte adversa, designação de audiência, pesquisa de endereço pelos sistemas conveniados, nos termos do art. 256, §3º, do CPC];
c) se necessário, a concessão de prazo de [__] dias para [PROVIDÊNCIA].${FECHO}`)
  },

  // ------------------------------------------------------------------ DESISTÊNCIA
  {
    chave: 'desistencia', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: () => 'Cliente decide desistir', peca: () => 'Pedido de desistência da ação',
    quando: () => 'Após a contestação, a desistência depende do consentimento do réu (art. 485, §4º, do CPC). Confirmar sempre por escrito com o cliente e ter poderes específicos.',
    corpo: c => abre(c, 'aut', `requerer a DESISTÊNCIA DA AÇÃO, com fundamento no art. 485, VIII, do CPC${c.trab ? ' e no art. 769 da CLT' : ''}.

I. DO PEDIDO

${c.aut === 'Reclamante' ? 'O(A) Reclamante' : 'A parte autora'} não tem mais interesse no prosseguimento do feito, conforme manifestação expressa em documento anexo, com poderes específicos na procuração (art. 105 do CPC).

II. DA ANUÊNCIA

[Se já houve contestação: requer a intimação da parte ré para se manifestar sobre o pedido (art. 485, §4º, do CPC).]
[Se não houve contestação: o pedido independe de anuência.]

III. DOS PEDIDOS

Requer a homologação da desistência, com a extinção do processo sem resolução do mérito${c.fam ? ', a intimação do Ministério Público (art. 178, II) em caso de interesse de menor' : ''}, e o arquivamento dos autos. Eventuais custas serão pagas na forma da lei, observada a gratuidade da justiça.${FECHO}`)
  },

  // ------------------------------------------------------------------ GRATUIDADE
  {
    chave: 'gratuidade', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: () => 'Gratuidade da justiça indeferida ou impugnada', peca: () => 'Pedido de reconsideração e comprovação de hipossuficiência',
    quando: c => c.trab ? 'Para quem recebe até 40% do teto do RGPS basta a declaração (art. 790, §3º, da CLT). Acima disso, é preciso provar (§4º).' : 'A declaração de pessoa natural presume-se verdadeira (art. 99, §3º, do CPC). O juiz deve dar chance de comprovação antes de indeferir (art. 99, §2º).',
    corpo: c => abre(c, 'aut', `requerer a RECONSIDERAÇÃO da decisão que ${'indeferiu / impugnou'} a gratuidade da justiça e comprovar a hipossuficiência, com fundamento no ${c.trab ? 'art. 790, §§3º e 4º, da CLT e art. 99 do CPC' : 'art. 98 e art. 99, §§2º e 3º, do CPC'}.

I. DA DECISÃO

Em [DATA], foi [indeferido o benefício / apresentada impugnação pela parte adversa], sob o fundamento de [RESUMIR].

II. DA COMPROVAÇÃO

${c.trab ? 'A parte recebia [salário de R$ VALOR], valor igual ou inferior a 40% do limite máximo dos benefícios do RGPS, o que atrai a presunção do art. 790, §3º, da CLT. [Se superior: comprovar a insuficiência de recursos, art. 790, §4º, com os documentos abaixo.]' : 'A declaração de hipossuficiência, firmada por pessoa natural, tem presunção de veracidade (art. 99, §3º, do CPC). Em reforço, seguem documentos que comprovam a insuficiência de recursos.'}

Documentos anexos: [carteira de trabalho / contracheques, extrato do CNIS, declaração do imposto de renda ou de isento, comprovantes de despesas básicas (aluguel, saúde, educação, alimentação), extratos bancários, cadastro único (CadÚnico), se houver].

III. DOS PEDIDOS

Requer:

a) a reconsideração da decisão e a concessão da gratuidade da justiça;
b) subsidiariamente, o deferimento parcial (isenção de determinadas despesas) ou o parcelamento das custas (art. 98, §§5º e 6º, do CPC);
c) mantida a decisão, a conversão em diligência e a intimação para eventual complementação documental (art. 99, §2º), e a reserva do direito ao recurso cabível (${c.trab ? 'art. 899, §10, da CLT' : 'art. 101 e art. 1.015, V, do CPC'}).${FECHO}`)
  },

  // ------------------------------------------------------------------ DESCUMPRIMENTO
  {
    chave: 'descumprimento', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: () => 'Descumprimento de decisão judicial', peca: () => 'Pedido de cumprimento e aplicação de multa',
    quando: c => c.fam ? 'A parte contrária descumpriu guarda, convivência ou outra ordem. Medidas coercitivas: arts. 536 e 537 do CPC e art. 6º da Lei 12.318/2010, se houver alienação parental.' : 'A parte contrária não cumpriu obrigação de fazer ou de não fazer. Multa diária (arts. 536 e 537 do CPC).',
    corpo: c => abre(c, 'aut', `requerer o CUMPRIMENTO FORÇADO da decisão de [ID/FLS.] e a APLICAÇÃO DE MULTA, com fundamento nos arts. 77, IV, 536 e 537 do CPC${c.fam ? ' e no art. 6º da Lei 12.318/2010 (se houver alienação parental)' : ''}.

I. DA DECISÃO DESCUMPRIDA

Em [DATA], foi determinado que [TRANSCREVER A ORDEM], sob pena de multa de R$ [VALOR] por [dia/descumprimento]. A parte adversa foi intimada em [DATA] e não cumpriu, conforme [DESCREVER E ANEXAR PROVAS: mensagens, ata, boletim de ocorrência, certidão].

II. DO DIREITO

O cumprimento das decisões judiciais é dever das partes (art. 77, IV, do CPC) e o juiz pode adotar medidas necessárias para a efetivação da tutela, como multa, busca e apreensão e requisição de força policial (art. 536, §1º). ${c.fam ? 'No caso de menores, deve prevalecer o melhor interesse da criança (art. 227 da CF). ' : ''}

III. DOS PEDIDOS

Requer:

a) a intimação da parte adversa para cumprir a ordem em [PRAZO], sob pena de multa de R$ [VALOR] por [dia];
b) a cobrança da multa já incidente, no valor de R$ [VALOR] (art. 537, §§1º e 3º);
c) a adoção de outras medidas coercitivas, inclusive busca e apreensão e requisição de força policial (art. 536, §1º);
d) a aplicação da multa por ato atentatório à dignidade da justiça (art. 77, §2º);${c.fam ? '\ne) a intimação do Ministério Público (art. 178, II);\nf) a fixação de [advertência / ampliação da convivência / multa], se caracterizada alienação parental (Lei 12.318/2010, art. 6º);' : ''}
${c.fam ? 'g' : 'e'}) a condenação em honorários de cumprimento.${FECHO}`)
  },

  // ------------------------------------------------------------------ EXECUÇÃO: INICIAL
  {
    chave: 'execucao-extrajudicial', areas: ['Cível / Execução'],
    andamento: () => 'Título não pago (contrato, cheque, nota promissória)', peca: () => 'Execução de título extrajudicial',
    quando: () => 'Dívida líquida, certa e exigível documentada em título do art. 784 do CPC. Citação para pagar em 3 dias (art. 829).',
    corpo: c => `${c.ender}

EXECUÇÃO DE TÍTULO EXTRAJUDICIAL

[NOME DO CLIENTE], [nacionalidade], [estado civil], [profissão], CPF/CNPJ [NÚMERO], residente/sediado à [ENDEREÇO COMPLETO], CEP [CEP], e-mail [E-MAIL], por sua advogada, vem, respeitosamente, propor EXECUÇÃO DE TÍTULO EXTRAJUDICIAL, com fundamento nos arts. 784, [INCISO], 798 e 824 e seguintes do CPC, em face de [NOME DO EXECUTADO], [qualificação completa, CPF/CNPJ e endereço].

I. DO TÍTULO

A execução se funda em [contrato/cheque/nota promissória/duplicata/confissão de dívida firmada por duas testemunhas], de [DATA], no valor de R$ [VALOR], com vencimento em [DATA], que constitui título executivo extrajudicial (art. 784, [INCISO], do CPC), líquido, certo e exigível.

II. DO DÉBITO

O executado não pagou a obrigação no vencimento. Segue demonstrativo do débito atualizado (art. 798, I, "b", do CPC), com [principal, correção monetária pelo índice ____, juros de ____ ao mês, multa contratual de ____], totalizando R$ [VALOR TOTAL] em [DATA].

III. DOS PEDIDOS

Requer:

a) a citação do executado para pagar a dívida em 3 dias (art. 829), com honorários fixados em 10%, reduzidos à metade se houver pagamento integral nesse prazo (art. 827, §1º);
b) não havendo pagamento, a penhora e a avaliação de bens, começando pela penhora online (SISBAJUD, art. 835, I e art. 854) e a pesquisa patrimonial (RENAJUD e INFOJUD);
c) a averbação da execução em registros de bens sujeitos a penhora (art. 828);
d) [se for o caso] o protesto e a inclusão do nome do executado em cadastros de inadimplentes (art. 782, §3º);
e) a condenação do executado em custas e honorários.

Dá-se à causa o valor de R$ [VALOR DO DÉBITO].${FECHO}`
  },
  {
    chave: 'impugnacao-cumprimento', areas: ['Cível / Execução'],
    andamento: () => 'Intimação para pagar (cumprimento de sentença contra o cliente)', peca: () => 'Impugnação ao cumprimento de sentença',
    quando: () => 'O cliente foi intimado para pagar. Prazo de 15 dias úteis depois do prazo para pagamento (arts. 523 e 525 do CPC).',
    corpo: c => abre(c, 'reu', `apresentar IMPUGNAÇÃO AO CUMPRIMENTO DE SENTENÇA, com fundamento no art. 525 do CPC.

I. DA TEMPESTIVIDADE

A intimação ocorreu em [DATA]. O prazo de 15 dias úteis para pagamento terminou em [DATA] e a impugnação é apresentada nos 15 dias úteis seguintes (art. 525, caput).

II. DAS MATÉRIAS (art. 525, §1º)

[ESCOLHER SOMENTE AS CABÍVEIS:]
a) falta ou nulidade de citação, se o processo correu à revelia (inciso I);
b) ilegitimidade de parte (II);
c) inexequibilidade do título ou inexigibilidade da obrigação (III);
d) penhora incorreta ou avaliação errônea (IV);
e) EXCESSO DE EXECUÇÃO: o exequente cobra R$ [VALOR], mas o valor correto é R$ [VALOR], conforme demonstrativo anexo. Indicar o que está errado: [índice, juros, parcelas já pagas, período] (art. 525, §4º, exige apresentação do demonstrativo, sob pena de rejeição liminar);
f) causas modificativas ou extintivas posteriores à sentença: pagamento, novação, compensação, transação, prescrição (VII).

III. DO EFEITO SUSPENSIVO (art. 525, §6º)

[Se houver garantia do juízo e risco de dano grave de difícil reparação, requerer o efeito suspensivo.]

IV. DOS PEDIDOS

Requer o acolhimento da impugnação para [reduzir a execução ao valor de R$ ____ / extinguir a execução], a condenação do exequente em honorários (art. 85, §1º) e, se for o caso, o afastamento da multa de 10% do art. 523, §1º.${FECHO}`)
  },
  {
    chave: 'pesquisa-infrutifera', areas: ['Cível / Execução'],
    andamento: () => 'Penhora infrutífera ou executado sem bens localizados', peca: () => 'Pedido de novas diligências ou suspensão',
    quando: () => 'O juiz informa que não foram achados bens. Há suspensão por 1 ano e depois prescrição intercorrente (art. 921, III e §§1º a 4º, do CPC). Peça novas diligências antes disso.',
    corpo: c => abre(c, 'aut', `manifestar-se sobre o resultado infrutífero da busca de bens e requerer novas diligências, nos termos dos arts. 772, III, 774 e 921, III, do CPC.

I. DO RESULTADO

Em [DATA], as buscas por SISBAJUD, RENAJUD e INFOJUD não localizaram bens penhoráveis [OU: o bloqueio foi insuficiente, restando R$ VALOR].

II. DAS NOVAS DILIGÊNCIAS

Antes de qualquer suspensão, requer:

a) a reiteração do bloqueio via SISBAJUD (teimosinha), por [30/60] dias;
b) a expedição de ofícios a [CARTÓRIOS DE REGISTRO DE IMÓVEIS / JUNTA COMERCIAL / DETRAN / OPERADORAS DE CARTÃO] para localizar bens e direitos;
c) a penhora de [percentual do faturamento (art. 866) / créditos que o executado tenha a receber de terceiros (art. 855) / quotas sociais (art. 861) / veículo ____];
d) a intimação do executado para indicar bens, sob pena de multa por ato atentatório (art. 774, V, e parágrafo único);
e) a desconsideração da personalidade jurídica, se for pessoa jurídica (arts. 133 a 137 do CPC);
f) o protesto da decisão e a inclusão do nome do executado nos cadastros de inadimplentes (arts. 517 e 782, §3º).

III. DA SUSPENSÃO

Somente se esgotadas as diligências, requer a suspensão do processo por 1 ano (art. 921, III e §1º), pedindo vista dos autos ao final para requerer o que for devido, com o fim de interromper a prescrição intercorrente (art. 921, §4º).${FECHO}`)
  },

  // ================================================================== ANDAMENTOS ADICIONAIS (linha do tempo)
  {
    chave: 'tutela-incidental', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: () => 'Fato novo ou urgência no curso do processo', peca: () => 'Pedido de tutela provisória incidental',
    quando: c => c.fam ? 'Surgiu necessidade urgente (ex.: alimentos provisórios, guarda, afastamento). Arts. 294, 300 e 311 do CPC; art. 4º da Lei 5.478/68.' : 'Surgiu risco de dano ou fato que exige medida imediata. Arts. 294, 300 e 311 do CPC.',
    corpo: c => abre(c, 'aut', `requerer TUTELA PROVISÓRIA INCIDENTAL DE URGÊNCIA, com fundamento nos arts. 294, parágrafo único, e 300 do CPC${c.trab ? ' e no art. 769 da CLT' : ''}.

I. DO FATO NOVO

[DESCREVER O QUE ACONTECEU DEPOIS DO AJUIZAMENTO E POR QUE EXIGE MEDIDA IMEDIATA. Anexar provas.]

II. DOS REQUISITOS

a) Probabilidade do direito: [DEMONSTRAR COM BASE NAS PROVAS E NA LEI${c.fam ? ': arts. 1.694 e 1.703 do CC, art. 1.583 e seguintes do CC, art. 227 da CF' : ''}].
b) Perigo de dano ou risco ao resultado útil do processo: [DESCREVER O DANO IRREPARÁVEL OU DE DIFÍCIL REPARAÇÃO].
c) Reversibilidade: a medida pode ser revertida e não gera prejuízo desproporcional à parte adversa (art. 300, §3º).

III. DOS PEDIDOS

Requer:

a) a concessão da tutela de urgência, sem ouvir a parte contrária (art. 300, §2º), para [DESCREVER A MEDIDA];
b) a fixação de multa diária de R$ [VALOR] em caso de descumprimento (art. 537);
c) a intimação da parte adversa para cumprir e, depois, para se manifestar;${c.fam ? '\nd) a intimação do Ministério Público (art. 178, II);' : ''}
${c.fam ? 'e' : 'd'}) a confirmação da medida na sentença.${FECHO}`)
  },
  {
    chave: 'citacao-negativa', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: () => 'Citação negativa (réu não encontrado)', peca: () => 'Pedido de nova diligência ou citação por edital',
    quando: () => 'O AR voltou negativo ou o oficial não achou o réu. Antes do edital é preciso esgotar a pesquisa de endereço (art. 256, §3º, do CPC).',
    corpo: c => abre(c, 'aut', `manifestar-se sobre a certidão de [ID/FLS.] que informa a não localização do(a) ${c.reu}, e requerer o que segue, com fundamento nos arts. 246, 249 e 256 do CPC${c.trab ? ' e no art. 841, §1º, da CLT' : ''}.

I. DO ENDEREÇO

O endereço informado na inicial é [ENDEREÇO], obtido por [CONTRATO / DOCUMENTO / INFORMAÇÃO DO CLIENTE]. [INFORMAR SE O RÉU SE MUDOU, SE HÁ OUTRO ENDEREÇO OU SE O CLIENTE SABE ONDE ENCONTRÁ-LO.]

II. DOS PEDIDOS

Requer, em ordem:

a) nova tentativa de citação no(s) endereço(s) [ENDEREÇO 2 / ENDEREÇO DE TRABALHO], por [oficial de justiça / correios / meio eletrônico];
b) a pesquisa de endereço do réu nos sistemas conveniados ao Juízo (SISBAJUD, RENAJUD, INFOJUD e SIEL), com fundamento no art. 256, §3º, do CPC;
c) esgotadas as buscas, a citação por edital (arts. 256, II, e 257 do CPC), com a nomeação de curador especial, se o réu for revel (art. 72, II);
d) o sobrestamento do prazo de [__] dias para as diligências.${FECHO}`)
  },
  {
    chave: 'reconvencao', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: () => 'Reconvenção apresentada pelo réu', peca: () => 'Contestação à reconvenção',
    quando: () => 'O réu apresentou reconvenção na contestação. O autor tem 15 dias úteis para contestar (art. 343, §1º, do CPC).',
    corpo: c => abre(c, 'aut', `apresentar CONTESTAÇÃO À RECONVENÇÃO, nos termos do art. 343, §1º, do CPC${c.trab ? ' (aplicado subsidiariamente, art. 769 da CLT)' : ''}.

I. DA TEMPESTIVIDADE

A intimação ocorreu em [DATA] e o prazo de 15 dias úteis termina em [DATA FINAL].

II. DA SÍNTESE DA RECONVENÇÃO

O(A) ${c.reu} pretende, em reconvenção, [RESUMIR O PEDIDO].

III. DAS PRELIMINARES

[SE HOUVER: ausência de conexão com a ação principal ou com o fundamento da defesa (art. 343), falta de interesse de agir, ilegitimidade, inépcia.]

IV. DO MÉRITO

Impugnam-se especificamente os fatos alegados (art. 341 do CPC): [RESPONDER PONTO A PONTO, com as provas correspondentes e a base legal].

V. DOS PEDIDOS

Requer o acolhimento das preliminares, se cabíveis, e a improcedência dos pedidos da reconvenção, com a condenação do reconvinte nos honorários${c.trab ? ' (art. 791-A da CLT)' : ' (art. 85 do CPC)'}.${FECHO}`)
  },
  {
    chave: 'especificacao-provas', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: () => 'Intimação para especificar provas', peca: () => 'Especificação de provas',
    quando: () => 'Depois da réplica, o juiz pergunta que provas as partes pretendem produzir. Se não responder, pode haver julgamento antecipado.',
    corpo: c => abre(c, 'aut', `em atenção ao despacho de [ID/FLS.], ESPECIFICAR AS PROVAS que pretende produzir, nos termos dos arts. 369 e 370 do CPC.

I. DA PROVA DOCUMENTAL

Já foram juntados os documentos de [IDs]. [Requer a juntada superveniente de documentos novos (art. 435 do CPC): DESCREVER.]

II. DA PROVA ORAL

a) Depoimento pessoal do(a) ${c.reu}, sob pena de confissão (art. 385, §1º, do CPC).
b) Oitiva das testemunhas que serão indicadas em rol, no prazo legal, sobre os fatos [INDICAR].

III. DA PROVA PERICIAL

[Se houver: requer a perícia ${c.trab ? 'de insalubridade/periculosidade (art. 195, §2º, da CLT)' : c.fam ? 'psicossocial/psicológica' : 'técnica'} para provar [FATO].]

IV. DE OUTRAS PROVAS

[Se houver: expedição de ofício a [ÓRGÃO/EMPRESA] para fornecer [DOCUMENTO]; exibição de documento (arts. 396 a 404 do CPC).]

V. DOS PEDIDOS

Requer o deferimento das provas acima e a designação de audiência de instrução e julgamento${c.fam ? ', com intimação do Ministério Público' : ''}.${FECHO}`)
  },
  {
    chave: 'saneamento', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: () => 'Decisão de saneamento e organização do processo', peca: () => 'Pedido de esclarecimentos ou ajustes',
    quando: () => 'Juiz saneou o processo (fixou pontos controvertidos e provas). Prazo de 5 dias úteis para pedir esclarecimentos ou ajustes (art. 357, §1º, do CPC).',
    corpo: c => abre(c, 'aut', `requerer ESCLARECIMENTOS E AJUSTES na decisão de saneamento de [ID/FLS.], com fundamento no art. 357, §1º, do CPC.

I. DA TEMPESTIVIDADE

A intimação ocorreu em [DATA] e o pedido é apresentado no prazo de 5 dias úteis. Passado esse prazo, a decisão se torna estável.

II. DOS PEDIDOS DE AJUSTE

a) Pontos controvertidos: requer a inclusão de [PONTO], porque [MOTIVO];
b) Distribuição do ônus da prova: [CONCORDA / REQUER A INVERSÃO OU A DISTRIBUIÇÃO DINÂMICA (art. 373, §1º), porque ____];
c) Provas deferidas: [REQUER ESCLARECER OU INCLUIR PROVA INDEFERIDA OU OMITIDA];
d) Questões de direito relevantes: [INDICAR, SE HOUVER].

III. DO PEDIDO

Requer o acolhimento do pedido para integrar a decisão de saneamento nos pontos acima e o prosseguimento do feito.${FECHO}`)
  },
  {
    chave: 'falecimento', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: () => 'Falecimento de uma das partes', peca: () => 'Suspensão do processo e habilitação de herdeiros',
    quando: () => 'A parte faleceu. O processo se suspende (art. 313, I, do CPC) até a habilitação dos sucessores (arts. 687 a 692).',
    corpo: c => abre(c, 'aut', `comunicar o FALECIMENTO de [NOME DO FALECIDO(A)], ocorrido em [DATA], e requerer a SUSPENSÃO DO PROCESSO e a HABILITAÇÃO DOS SUCESSORES, nos termos dos arts. 110, 313, I, e 687 a 692 do CPC.

I. DO FALECIMENTO

Junta-se a certidão de óbito.

II. DA HABILITAÇÃO

São sucessores do(a) falecido(a), conforme [inventário em curso / arrolamento / declaração de herdeiros / certidão de dependentes habilitados no INSS]:

1. [NOME], [parentesco], CPF [CPF], residente à [ENDEREÇO];
2. [NOME], [parentesco], CPF [CPF], residente à [ENDEREÇO].

${c.fam ? 'Quando o falecido era parte em ação de estado ou de alimentos, verificar o caráter personalíssimo do direito: o crédito de alimentos vencidos se transmite aos herdeiros, mas o direito de alimentos futuros pode se extinguir. [AJUSTAR AO CASO.] ' : ''}Procurações dos sucessores anexas.

III. DOS PEDIDOS

Requer:

a) a suspensão do processo desde a data do óbito (art. 313, §1º);
b) a habilitação dos sucessores acima, com a citação da parte adversa para se manifestar em 5 dias (art. 690);
c) julgada a habilitação, a retomada do processo, com a regularização da representação processual.${FECHO}`)
  },
  {
    chave: 'dilacao', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: () => 'Prazo em curso que não será cumprido a tempo', peca: () => 'Pedido de dilação de prazo',
    quando: () => 'Pedir ANTES do fim do prazo. Depois de encerrado, o prazo não pode mais ser dilatado (art. 139, VI e parágrafo único, do CPC).',
    corpo: c => abre(c, 'aut', `requerer a DILAÇÃO DO PRAZO concedido no despacho de [ID/FLS.], por mais [__] dias, com fundamento no art. 139, VI e parágrafo único, do CPC.

I. DO MOTIVO

O prazo de [__] dias, que termina em [DATA], é insuficiente para [REALIZAR A PROVIDÊNCIA: reunir documentos, obter laudo do assistente técnico, localizar testemunha, contatar o cliente], porque [EXPLICAR O MOTIVO CONCRETO].

II. DO PEDIDO

O pedido é feito antes do término do prazo, sem intenção protelatória e sem prejuízo para a parte adversa. Requer a concessão de prazo suplementar de [__] dias úteis.${FECHO}`)
  },
  {
    chave: 'contrarrazoes-agravo', areas: ['Família', 'Cível / JEC'],
    andamento: () => 'Agravo de instrumento interposto pela parte contrária', peca: () => 'Contrarrazões ao agravo de instrumento',
    quando: () => 'O adversário recorreu de decisão favorável. Prazo de 15 dias úteis para responder (art. 1.019, II, do CPC).',
    corpo: c => `EXCELENTÍSSIMO(A) SENHOR(A) DESEMBARGADOR(A) RELATOR(A) DO ${c.tribunal.toUpperCase().replace('EGRÉGIO ', '')}

Agravo de Instrumento nº [NÚMERO]
Agravante: [NOME]
Agravado(a): [NOME DO CLIENTE]

[NOME DO CLIENTE], Agravado(a), por sua advogada, vem apresentar CONTRARRAZÕES AO AGRAVO DE INSTRUMENTO, com fundamento no art. 1.019, II, do CPC, pelos motivos a seguir.

I. DA TEMPESTIVIDADE

A intimação ocorreu em [DATA] e as contrarrazões são apresentadas no prazo de 15 dias úteis.

II. DAS PRELIMINARES DE NÃO CONHECIMENTO

[SE HOUVER: ausência de peça obrigatória (art. 1.017, I), ausência de preparo, intempestividade, matéria fora do rol do art. 1.015 sem urgência que justifique a taxatividade mitigada (Tema 988 do STJ), falta de dialeticidade.]

III. DO MÉRITO

A decisão agravada deve ser mantida, porque [FUNDAMENTAR: provas dos autos, base legal, jurisprudência]. ${c.fam ? 'A medida atende ao melhor interesse da criança e ao binômio necessidade e possibilidade (art. 1.694, §1º, do CC). ' : ''}

IV. DO EFEITO SUSPENSIVO

[Se foi pedido: requer o indeferimento do efeito suspensivo, pois não há perigo de dano e a probabilidade do direito está do lado do agravado.]

V. DOS PEDIDOS

Requer o não conhecimento do recurso ou, no mérito, o seu desprovimento, com a majoração de honorários recursais (art. 85, §11, do CPC)${c.fam ? ' e a intimação do Ministério Público' : ''}.${FECHO}`
  },
  {
    chave: 'alegacoes-finais', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: () => 'Instrução encerrada', peca: c => c.trab ? 'Razões finais' : 'Alegações finais (memoriais)',
    quando: c => c.trab ? 'Terminou a audiência de instrução. As razões finais podem ser orais, em 10 minutos, ou por escrito, se o juiz fixar prazo (art. 850 da CLT).' : 'Terminou a audiência de instrução. Debates orais de 20 minutos ou memoriais escritos em 15 dias (art. 364 do CPC).',
    corpo: c => abre(c, 'aut', `apresentar ${c.trab ? 'RAZÕES FINAIS' : 'ALEGAÇÕES FINAIS, em forma de MEMORIAIS'}, com fundamento no ${c.trab ? 'art. 850 da CLT' : 'art. 364, §2º, do CPC'}.

I. SÍNTESE DO PROCESSO

[RESUMIR EM POUCAS LINHAS: pedidos, defesa, provas produzidas e pontos controvertidos.]

II. DA PROVA PRODUZIDA

a) Documentos: [INDICAR OS PRINCIPAIS E O QUE COMPROVAM, com IDs].
b) Depoimento pessoal: [TRANSCREVER OS TRECHOS RELEVANTES, com minutagem].
c) Testemunhas: [NOME] confirmou que [FATO]; [NOME] confirmou que [FATO].
${c.trab ? 'd) Perícia: [CONCLUSÃO FAVORÁVEL AO PEDIDO].\n' : 'd) Perícia/estudo: [CONCLUSÃO FAVORÁVEL AO PEDIDO].\n'}
III. DO DIREITO

[CORRELACIONAR CADA PEDIDO À PROVA E À NORMA: ${c.trab ? 'CLT, súmulas e OJs do TST' : c.fam ? 'CC, ECA, Lei 5.478/68, art. 227 da CF' : 'CC, CDC, súmulas do STJ'}.]

IV. DOS PEDIDOS

Requer a total procedência dos pedidos da inicial, conforme a prova produzida, e a condenação da parte adversa nos ônus da sucumbência${c.fam ? ', com a intimação do Ministério Público para parecer final' : ''}.${FECHO}`)
  },
  {
    chave: 'contrarrazoes', areas: ['Família', 'Trabalhista', 'Cível / JEC'],
    andamento: () => 'Recurso interposto pela parte contrária', peca: c => c.trab ? 'Contrarrazões ao recurso ordinário' : 'Contrarrazões de apelação ou de recurso inominado',
    quando: c => c.trab ? 'O adversário recorreu da sentença. Prazo igual ao do recorrente: 8 dias (art. 900 da CLT).' : 'O adversário recorreu da sentença. Apelação: 15 dias úteis (art. 1.010, §1º, do CPC). Juizado: 10 dias (art. 42, §2º, da Lei 9.099/95).',
    corpo: c => `${c.ender}

Processo nº: [NÚMERO DO PROCESSO]

[NOME DO CLIENTE], já qualificado(a), ${c.trab ? 'Recorrido(a)' : 'Apelado(a) / Recorrido(a)'}, por sua advogada, vem apresentar CONTRARRAZÕES ${c.trab ? 'AO RECURSO ORDINÁRIO' : 'À APELAÇÃO / AO RECURSO INOMINADO'} interposto por [NOME], com fundamento no ${c.trab ? 'art. 900 da CLT' : 'art. 1.010, §1º, do CPC [no Juizado Especial: art. 42, §2º, da Lei 9.099/95]'}, requerendo a remessa ao ${c.trab ? c.tribunal : c.tribunal + ' [ou à Turma Recursal]'}.

CONTRARRAZÕES

I. DA TEMPESTIVIDADE

A intimação ocorreu em [DATA] e as contrarrazões são apresentadas dentro do prazo legal.

II. DAS PRELIMINARES DE NÃO CONHECIMENTO

[SE HOUVER: intempestividade, ausência de preparo${c.trab ? ' (custas e depósito recursal, arts. 789 e 899 da CLT)' : ' (art. 1.007 do CPC)'}, deserção, ausência de dialeticidade, inovação recursal.]

III. DO MÉRITO

A sentença deve ser mantida, porque decidiu de acordo com a prova dos autos e com a lei. Em relação a cada ponto do recurso:

a) [ARGUMENTO DO RECORRENTE] – [RESPOSTA, COM TRECHOS DA SENTENÇA E PROVAS]
b) [ARGUMENTO DO RECORRENTE] – [RESPOSTA, COM TRECHOS DA SENTENÇA E PROVAS]

IV. DOS PEDIDOS

Requer o não conhecimento do recurso ou, no mérito, o seu desprovimento, com a manutenção integral da sentença${c.trab ? ' e a majoração dos honorários de sucumbência (art. 791-A, §§1º e 2º, da CLT)' : ' e a majoração dos honorários recursais (art. 85, §11, do CPC)'}${c.fam ? ', com intimação do Ministério Público' : ''}.${FECHO}`
  },
  {
    chave: 'impugnacao-calculos', areas: ['Trabalhista'],
    andamento: () => 'Cálculos de liquidação apresentados pela parte contrária', peca: () => 'Impugnação aos cálculos',
    quando: () => 'Prazo sucessivo de 8 dias, sob pena de preclusão (art. 879, §2º, da CLT). Indique sempre os itens e valores com os quais discorda.',
    corpo: c => abre(c, 'aut', `apresentar IMPUGNAÇÃO AOS CÁLCULOS de liquidação juntados em [DATA], com fundamento no art. 879, §2º, da CLT.

I. DA TEMPESTIVIDADE

A intimação ocorreu em [DATA] e a impugnação é apresentada no prazo de 8 dias.

II. DOS ITENS E VALORES COM OS QUAIS SE DISCORDA

Os cálculos da parte adversa apontam R$ [VALOR]. O valor correto é R$ [VALOR], conforme planilha anexa. As divergências são:

a) [ITEM – ex. base de cálculo das horas extras]: o cálculo adotou R$ [X], mas a sentença determinou [Y].
b) [ITEM – ex. divisor, adicional, reflexos, período, dedução]: [EXPLICAR].
c) Índices de correção e juros: devem observar o decidido pelo STF nas ADCs 58 e 59, conforme a sentença/acórdão.
d) Descontos fiscais e previdenciários: [APONTAR ERRO, SE HOUVER].

III. DOS PEDIDOS

Requer o acolhimento da impugnação para fixar a execução em R$ [VALOR], com a homologação dos cálculos anexos, ou, subsidiariamente, a remessa dos autos à contadoria do Juízo.${FECHO}`)
  },
  {
    chave: 'embargos-execucao', areas: ['Trabalhista', 'Cível / Execução'],
    andamento: c => c.trab ? 'Execução garantida (penhora ou depósito)' : 'Citação em execução de título extrajudicial (cliente executado)', peca: c => c.trab ? 'Embargos à execução' : 'Embargos à execução (cliente executado)',
    quando: c => c.trab ? 'Garantida a execução, o executado tem 5 dias (art. 884 da CLT). O exequente tem igual prazo para impugnar a liquidação.' : 'O cliente foi citado em execução. Prazo de 15 dias úteis contados da juntada do mandado de citação (arts. 914 e 915 do CPC).',
    corpo: c => abre(c, 'reu', `opor EMBARGOS À EXECUÇÃO, com fundamento no ${c.trab ? 'art. 884 da CLT' : 'art. 914 e seguintes do CPC'}.

I. DA TEMPESTIVIDADE

${c.trab ? 'A execução foi garantida em [DATA] e os embargos são opostos no prazo de 5 dias (art. 884, caput, da CLT).' : 'A citação foi juntada aos autos em [DATA] e os embargos são opostos no prazo de 15 dias úteis (art. 915 do CPC), independentemente de penhora (art. 914).'}

II. DAS MATÉRIAS

${c.trab ? 'Nos embargos, a matéria é restrita ao cumprimento da decisão ou do acordo, à quitação ou à prescrição da dívida (art. 884, §1º). Somente nos embargos à penhora o executado pode impugnar a sentença de liquidação (art. 884, §3º).\n\na) Excesso de execução: [DEMONSTRAR O VALOR CORRETO E ANEXAR PLANILHA];\nb) Quitação: [PAGAMENTOS COMPROVADOS];\nc) Prescrição intercorrente ou da pretensão: [SE HOUVER];\nd) Impugnação à sentença de liquidação: [INDICAR].' : 'Conforme o art. 917 do CPC:\n\na) Inexequibilidade do título ou inexigibilidade da obrigação (inciso I);\nb) Penhora incorreta ou avaliação errônea (II);\nc) Excesso de execução: a parte cobra R$ [VALOR], mas o devido é R$ [VALOR] (inciso III e §3º, que exige a indicação do valor correto e demonstrativo, sob pena de rejeição);\nd) Retenção por benfeitorias (IV);\ne) Incompetência (V);\nf) Qualquer matéria de defesa de processo de conhecimento (VI): pagamento, novação, compensação, prescrição.'}

III. DO EFEITO SUSPENSIVO

${c.trab ? 'Requer o processamento dos embargos, com a suspensão dos atos de expropriação até o julgamento.' : 'Requer a concessão de efeito suspensivo (art. 919, §1º), porque estão presentes os requisitos da tutela provisória e a execução está garantida por [PENHORA/CAUÇÃO/DEPÓSITO].'}

IV. DOS PEDIDOS

Requer o acolhimento dos embargos para [reduzir a execução ao valor de R$ ____ / extinguir a execução], com a condenação do embargado nos ônus da sucumbência.${FECHO}`)
  },
  {
    chave: 'agravo-peticao', areas: ['Trabalhista'],
    andamento: () => 'Decisão desfavorável na execução', peca: () => 'Agravo de petição',
    quando: () => 'Cabe contra decisões do juiz na execução (art. 897, "a", da CLT). Prazo de 8 dias. É preciso delimitar, justificadamente, as matérias e os valores impugnados (art. 897, §1º).',
    corpo: c => `${c.ender}

Processo nº: [NÚMERO DO PROCESSO]

[NOME DO CLIENTE], já qualificado(a), Agravante, por sua advogada, vem, tempestivamente, interpor AGRAVO DE PETIÇÃO, com fundamento no art. 897, "a", da CLT, contra a decisão de [ID/FLS.], requerendo o recebimento e a remessa ao ${c.tribunal}, com as razões a seguir.

I. DA TEMPESTIVIDADE E DO CABIMENTO

A intimação ocorreu em [DATA] e o recurso é interposto em 8 dias. A decisão foi proferida na fase de execução, o que autoriza o agravo de petição. [Se o agravante for o executado, a execução está garantida (art. 884 da CLT).]

II. DAS MATÉRIAS E VALORES IMPUGNADOS (art. 897, §1º, da CLT)

Delimitam-se: [MATÉRIA 1 – VALOR R$ ___]; [MATÉRIA 2 – VALOR R$ ___]. A parte incontroversa, de R$ [VALOR], pode ser executada imediatamente.

III. DAS RAZÕES PARA REFORMA

[DEMONSTRAR O ERRO DA DECISÃO, COM BASE NA COISA JULGADA, NA LEI E NA PROVA. Ex.: violação à coisa julgada (art. 5º, XXXVI, da CF), índices incorretos, penhora indevida, bloqueio impenhorável.]

IV. DOS PEDIDOS

Requer o conhecimento e o provimento do recurso para reformar a decisão, [DESCREVER O RESULTADO], com a inversão dos ônus da sucumbência.${FECHO}`
  },
  {
    chave: 'quitacao', areas: ['Trabalhista', 'Cível / Execução'],
    andamento: () => 'Pagamento integral da dívida', peca: () => 'Pedido de extinção da execução e liberação de bens',
    quando: () => 'O devedor pagou tudo. A extinção por pagamento só produz efeitos quando declarada por sentença (arts. 924, II, e 925 do CPC).',
    corpo: c => abre(c, 'aut', `informar o PAGAMENTO INTEGRAL do débito e requerer a EXTINÇÃO DA EXECUÇÃO, com fundamento nos arts. 924, II, e 925 do CPC${c.trab ? ' e no art. 889 da CLT' : ''}.

I. DO PAGAMENTO

Em [DATA], ${c.trab ? 'a Reclamada' : 'o(a) Executado(a)'} pagou R$ [VALOR], por [depósito judicial / transferência / alvará levantado], o que quita o valor total do débito, de R$ [VALOR], incluindo [principal, juros, correção, honorários e custas].

II. DOS PEDIDOS

Requer:

a) o reconhecimento da quitação e a extinção da execução (art. 924, II);
b) o levantamento de eventuais penhoras, bloqueios e restrições (SISBAJUD, RENAJUD, averbações) e a expedição dos ofícios necessários;
c) a liberação de valores remanescentes depositados em juízo, se houver;
${c.trab ? 'd) o recolhimento de contribuições previdenciárias e imposto de renda devidos;\ne) o arquivamento definitivo dos autos.' : 'd) o arquivamento definitivo dos autos.'}${FECHO}`)
  }
];

// Posição de cada peça na linha do tempo de um processo (do protocolo ao arquivamento).
const ORDEM: Record<string, number> = {
  'emenda': 10, 'tutela-incidental': 12, 'citacao-negativa': 14, 'prosseguimento': 16,
  'contestacao': 20, 'revelia': 22, 'redesignacao': 24, 'ausencia': 26, 'acordo': 28,
  'replica': 30, 'reconvencao': 32, 'especificacao-provas': 34, 'saneamento': 36,
  'quesitos': 38, 'laudo': 40, 'documentos': 42, 'parecer-mp': 44, 'rol': 46,
  'falecimento': 48, 'dilacao': 50, 'agravo': 52, 'protesto': 52, 'contrarrazoes-agravo': 54,
  'alegacoes-finais': 56, 'embargos': 58,
  'apelacao': 60, 'recurso-inominado': 60, 'recurso-ordinario': 60, 'contrarrazoes': 62,
  'desistencia': 64, 'gratuidade': 66, 'descumprimento': 68,
  'cumprimento-alimentos': 70, 'liquidacao-trab': 70, 'execucao-extrajudicial': 70,
  'impugnacao-calculos': 72, 'impugnacao-cumprimento': 72, 'embargos-execucao': 74,
  'penhora': 76, 'pesquisa-infrutifera': 78, 'agravo-peticao': 80, 'levantamento': 82, 'quitacao': 84
};

// Monta a lista final: um modelo por peça e por área, na ordem do processo, numerado dentro de cada área.
const _contador: Record<string, number> = {};
export const MODELOS_ANDAMENTO: OfficeTemplate[] = [...PECAS]
  .sort((a, b) => (ORDEM[a.chave] ?? 99) - (ORDEM[b.chave] ?? 99))
  .flatMap(p =>
    p.areas.map((area): OfficeTemplate => {
      const c = CTX[area];
      _contador[area] = (_contador[area] || 0) + 1;
      const n = String(_contador[area]).padStart(2, '0');
      return {
        id: `and-${p.chave}-${c.slug}`,
        category: area,
        title: `${n} · ${p.andamento(c)} → ${p.peca(c)}`,
        description: p.quando(c),
        content: p.corpo(c)
      };
    })
  );
