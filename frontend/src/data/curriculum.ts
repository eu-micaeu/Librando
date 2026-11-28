export type FingerName = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky'
export type FingerVisualState = 'up' | 'curved' | 'down'
export type HandDirection = 'up' | 'down' | 'side'

export type SignDefinition = {
  id: string
  label: string
  category: 'vowel' | 'consonant' | 'number'
  howTo: string
  tip: string
  orientation: HandDirection
  fingers: Record<FingerName, FingerVisualState>
}

export type LessonMode = 'signs' | 'spelling'

export type LessonDefinition = {
  id: string
  moduleId: string
  order: number
  title: string
  subtitle: string
  xpReward: number
  estimatedMinutes: number
  mode: LessonMode
  signs: string[]
  words?: string[]
  available: boolean
}

export type ModuleDefinition = {
  id: string
  code: string
  title: string
  description: string
  modelNote: string
  available: boolean
  lessons: LessonDefinition[]
}

export const SIGN_LIBRARY: Record<string, SignDefinition> = {
  A: {
    id: 'A',
    label: 'A',
    category: 'vowel',
    howTo: 'Feche os quatro dedos na palma e mantenha o polegar reto encostado na lateral do indicador.',
    tip: 'Não cruze o polegar na frente dos dedos — isso forma a letra S.',
    orientation: 'up',
    fingers: { thumb: 'up', index: 'down', middle: 'down', ring: 'down', pinky: 'down' },
  },
  E: {
    id: 'E',
    label: 'E',
    category: 'vowel',
    howTo: 'Curve os quatro dedos em garra com as pontas voltadas para a frente e encoste o polegar por baixo.',
    tip: 'Deixe as pontas dos dedos levemente visíveis e curvadas, sem fechar em punho.',
    orientation: 'up',
    fingers: { thumb: 'curved', index: 'curved', middle: 'curved', ring: 'curved', pinky: 'curved' },
  },
  I: {
    id: 'I',
    label: 'I',
    category: 'vowel',
    howTo: 'Estenda apenas o dedo mínimo bem reto para cima e feche os outros dedos com o polegar à frente.',
    tip: 'Mantenha o indicador, médio e anelar bem fechados na palma.',
    orientation: 'up',
    fingers: { thumb: 'down', index: 'down', middle: 'down', ring: 'down', pinky: 'up' },
  },
  O: {
    id: 'O',
    label: 'O',
    category: 'vowel',
    howTo: 'Curve todos os dedos até as pontas tocarem o polegar, desenhando um círculo fechado.',
    tip: 'Aproxime bem a ponta do indicador da ponta do polegar para diferenciar do C.',
    orientation: 'up',
    fingers: { thumb: 'curved', index: 'curved', middle: 'curved', ring: 'curved', pinky: 'curved' },
  },
  U: {
    id: 'U',
    label: 'U',
    category: 'vowel',
    howTo: 'Estenda o indicador e o médio para cima, bem unidos um ao outro; feche anelar, mínimo e polegar.',
    tip: 'Mantenha indicador e médio colados — se separar, vira a letra V.',
    orientation: 'up',
    fingers: { thumb: 'down', index: 'up', middle: 'up', ring: 'down', pinky: 'down' },
  },
  B: {
    id: 'B',
    label: 'B',
    category: 'consonant',
    howTo: 'Estenda os quatro dedos retos e unidos para cima, dobrando o polegar sobre a palma.',
    tip: 'Esconda o polegar na palma para diferenciar do número 5.',
    orientation: 'up',
    fingers: { thumb: 'down', index: 'up', middle: 'up', ring: 'up', pinky: 'up' },
  },
  C: {
    id: 'C',
    label: 'C',
    category: 'consonant',
    howTo: 'Curve todos os dedos em semicírculo com o polegar em oposição, deixando abertura no meio.',
    tip: 'Mantenha um espaço claro entre o polegar e o indicador, formando um arco.',
    orientation: 'up',
    fingers: { thumb: 'curved', index: 'curved', middle: 'curved', ring: 'curved', pinky: 'curved' },
  },
  D: {
    id: 'D',
    label: 'D',
    category: 'consonant',
    howTo: 'Levante apenas o indicador reto para cima enquanto médio, anelar e mínimo tocam o polegar em círculo.',
    tip: 'Deixe o indicador bem esticado e o polegar encostado na ponta do dedo médio.',
    orientation: 'up',
    fingers: { thumb: 'curved', index: 'up', middle: 'curved', ring: 'curved', pinky: 'curved' },
  },
  F: {
    id: 'F',
    label: 'F',
    category: 'consonant',
    howTo: 'Em Libras, dobre o indicador com o polegar apoiado por fora dele e estenda médio, anelar e mínimo para cima.',
    tip: 'Os três dedos finais ficam bem esticados para cima e o polegar fica visível do lado de fora.',
    orientation: 'up',
    fingers: { thumb: 'curved', index: 'curved', middle: 'up', ring: 'up', pinky: 'up' },
  },
  L: {
    id: 'L',
    label: 'L',
    category: 'consonant',
    howTo: 'Estenda o indicador para cima e abra o polegar para o lado em 90°, fechando os outros três dedos.',
    tip: 'Abra bem o ângulo entre polegar e indicador para desenhar o L.',
    orientation: 'up',
    fingers: { thumb: 'up', index: 'up', middle: 'down', ring: 'down', pinky: 'down' },
  },
  V: {
    id: 'V',
    label: 'V',
    category: 'consonant',
    howTo: 'Estenda o indicador e o médio para cima bem separados, fechando anelar, mínimo e polegar.',
    tip: 'Abra bem o espaço entre indicador e médio para não confundir com o U.',
    orientation: 'up',
    fingers: { thumb: 'down', index: 'up', middle: 'up', ring: 'down', pinky: 'down' },
  },
  W: {
    id: 'W',
    label: 'W',
    category: 'consonant',
    howTo: 'Estenda indicador, médio e anelar para cima e abertos; segure o mínimo com o polegar.',
    tip: 'Três dedos levantados e separados, com o mindinho bem dobrado.',
    orientation: 'up',
    fingers: { thumb: 'down', index: 'up', middle: 'up', ring: 'up', pinky: 'down' },
  },
  G: {
    id: 'G',
    label: 'G',
    category: 'consonant',
    howTo: 'Em Libras, levante o indicador para cima com o polegar paralelo encostado à sua lateral; feche os demais.',
    tip: 'Mantenha o polegar próximo e paralelo ao indicador (menos aberto que no L).',
    orientation: 'up',
    fingers: { thumb: 'up', index: 'up', middle: 'down', ring: 'down', pinky: 'down' },
  },
  M: {
    id: 'M',
    label: 'M',
    category: 'consonant',
    howTo: 'Aponte indicador, médio e anelar unidos para baixo (as três pernas do M), dobrando o mínimo e o polegar.',
    tip: 'Vire a mão com os dedos voltados para baixo na direção do chão.',
    orientation: 'down',
    fingers: { thumb: 'down', index: 'up', middle: 'up', ring: 'up', pinky: 'down' },
  },
  N: {
    id: 'N',
    label: 'N',
    category: 'consonant',
    howTo: 'Aponte apenas indicador e médio unidos para baixo (as duas pernas do N), dobrando anelar, mínimo e polegar.',
    tip: 'Mantenha apenas dois dedos esticados apontando para baixo.',
    orientation: 'down',
    fingers: { thumb: 'down', index: 'up', middle: 'up', ring: 'down', pinky: 'down' },
  },
  P: {
    id: 'P',
    label: 'P',
    category: 'consonant',
    howTo: 'Estenda indicador e médio na horizontal (para o lado) com o polegar apoiado entre eles; feche anelar e mínimo.',
    tip: 'Deite a mão na horizontal apontando indicador e médio para o lado.',
    orientation: 'side',
    fingers: { thumb: 'curved', index: 'up', middle: 'up', ring: 'down', pinky: 'down' },
  },
  Q: {
    id: 'Q',
    label: 'Q',
    category: 'consonant',
    howTo: 'Estenda apenas o indicador apontando diretamente para baixo, mantendo os demais dedos fechados.',
    tip: 'Aponte o indicador reto para baixo com a mão firme.',
    orientation: 'down',
    fingers: { thumb: 'down', index: 'up', middle: 'down', ring: 'down', pinky: 'down' },
  },
  R: {
    id: 'R',
    label: 'R',
    category: 'consonant',
    howTo: 'Estenda indicador e médio para cima e cruze o dedo médio por cima do indicador; feche os outros dedos.',
    tip: 'Cruze bem as pontas do indicador e do médio para diferenciar do U.',
    orientation: 'up',
    fingers: { thumb: 'down', index: 'up', middle: 'up', ring: 'down', pinky: 'down' },
  },
  S: {
    id: 'S',
    label: 'S',
    category: 'consonant',
    howTo: 'Feche a mão em punho firme e dobre o polegar atravessando pela frente dos outros dedos.',
    tip: 'O polegar deve ficar na frente dos dedos fechados (não ao lado como no A).',
    orientation: 'up',
    fingers: { thumb: 'down', index: 'down', middle: 'down', ring: 'down', pinky: 'down' },
  },
  T: {
    id: 'T',
    label: 'T',
    category: 'consonant',
    howTo: 'Em Libras, estenda médio, anelar e mínimo para cima e passe o polegar por dentro, sob o indicador dobrado.',
    tip: 'Diferente do F, o polegar fica escondido por trás/dentro do indicador dobrado.',
    orientation: 'up',
    fingers: { thumb: 'down', index: 'curved', middle: 'up', ring: 'up', pinky: 'up' },
  },
  Y: {
    id: 'Y',
    label: 'Y',
    category: 'consonant',
    howTo: 'Estenda o polegar e o dedo mínimo para fora, mantendo indicador, médio e anelar dobrados na palma.',
    tip: 'Abra bem o polegar e o mindinho (gesto "hang loose").',
    orientation: 'up',
    fingers: { thumb: 'up', index: 'down', middle: 'down', ring: 'down', pinky: 'up' },
  },
  '0': {
    id: '0',
    label: '0',
    category: 'number',
    howTo: 'Curve todos os dedos fechando um círculo com o polegar, representando o zero.',
    tip: 'Aproxime as pontas dos dedos do polegar formando um anel fechado.',
    orientation: 'up',
    fingers: { thumb: 'curved', index: 'curved', middle: 'curved', ring: 'curved', pinky: 'curved' },
  },
  '1': {
    id: '1',
    label: '1',
    category: 'number',
    howTo: 'Feche os quatro dedos e levante o polegar para cima (cardinal em Libras) ou levante apenas o indicador (quantidade).',
    tip: 'Tanto o polegar para cima quanto apenas o indicador estendido são aceitos na webcam.',
    orientation: 'up',
    fingers: { thumb: 'up', index: 'down', middle: 'down', ring: 'down', pinky: 'down' },
  },
  '2': {
    id: '2',
    label: '2',
    category: 'number',
    howTo: 'Estenda polegar para cima e indicador para o lado (cardinal em Libras) ou indicador e médio levantados (quantidade).',
    tip: 'Deixe os dedos estendidos bem visíveis e os demais fechados.',
    orientation: 'side',
    fingers: { thumb: 'up', index: 'up', middle: 'down', ring: 'down', pinky: 'down' },
  },
  '3': {
    id: '3',
    label: '3',
    category: 'number',
    howTo: 'Estenda indicador, médio e anelar para o lado (cardinal em Libras) ou para cima (quantidade); dobre mínimo e polegar.',
    tip: 'Mostre claramente os três dedos estendidos.',
    orientation: 'side',
    fingers: { thumb: 'down', index: 'up', middle: 'up', ring: 'up', pinky: 'down' },
  },
  '4': {
    id: '4',
    label: '4',
    category: 'number',
    howTo: 'Estenda os quatro dedos na horizontal (cardinal em Libras) ou para cima, dobrando o polegar na palma.',
    tip: 'Mantenha o polegar dobrado na palma.',
    orientation: 'side',
    fingers: { thumb: 'down', index: 'up', middle: 'up', ring: 'up', pinky: 'up' },
  },
  '5': {
    id: '5',
    label: '5',
    category: 'number',
    howTo: 'Em Libras, curve indicador e médio em gancho sobre o polegar (cardinal) ou abra os cinco dedos (quantidade).',
    tip: 'A webcam reconhece tanto o gancho cardinal de Libras quanto a palma aberta com 5 dedos.',
    orientation: 'up',
    fingers: { thumb: 'curved', index: 'curved', middle: 'curved', ring: 'down', pinky: 'down' },
  },
  '6': {
    id: '6',
    label: '6',
    category: 'number',
    howTo: 'Em Libras, feche os quatro dedos em curva e estenda o polegar apontando para cima.',
    tip: 'Deixe o polegar bem esticado para cima desenhando o topo do 6.',
    orientation: 'up',
    fingers: { thumb: 'up', index: 'down', middle: 'down', ring: 'down', pinky: 'down' },
  },
  '7': {
    id: '7',
    label: '7',
    category: 'number',
    howTo: 'Aponte o indicador e o polegar abertos para baixo/diagonal, mantendo os outros três dedos dobrados.',
    tip: 'Vire a mão para baixo formando o ângulo característico do 7 em Libras.',
    orientation: 'down',
    fingers: { thumb: 'up', index: 'up', middle: 'down', ring: 'down', pinky: 'down' },
  },
  '8': {
    id: '8',
    label: '8',
    category: 'number',
    howTo: 'Feche a mão em punho firme com o polegar dobrado na frente dos dedos (configuração do 8 em Libras).',
    tip: 'Mantenha os quatro dedos fechados e o polegar firme à frente.',
    orientation: 'up',
    fingers: { thumb: 'down', index: 'down', middle: 'down', ring: 'down', pinky: 'down' },
  },
  '9': {
    id: '9',
    label: '9',
    category: 'number',
    howTo: 'Faça o 6 invertido: vire a mão para baixo com os quatro dedos fechados e o polegar apontando para baixo.',
    tip: 'Gire o pulso até o polegar apontar diretamente para baixo.',
    orientation: 'down',
    fingers: { thumb: 'up', index: 'down', middle: 'down', ring: 'down', pinky: 'down' },
  },
}

export const LEARNING_MODULES: ModuleDefinition[] = [
  {
    id: 'm1-alfabeto',
    code: 'MÓDULO 01',
    title: 'Alfabeto Estático (Datilologia)',
    description: 'Domine as configurações de mão das letras estáticas em Libras com correção em tempo real na webcam.',
    modelNote: 'MediaPipe HandLandmarker (21 pontos 3D) + classificador geométrico de Libras',
    available: true,
    lessons: [
      {
        id: 'm1-vogais',
        moduleId: 'm1-alfabeto',
        order: 1,
        title: 'Vogais em Libras',
        subtitle: 'A, E, I, O, U — base para soletração',
        xpReward: 50,
        estimatedMinutes: 3,
        mode: 'signs',
        signs: ['A', 'E', 'I', 'O', 'U'],
        available: true,
      },
      {
        id: 'm1-consoantes-base',
        moduleId: 'm1-alfabeto',
        order: 2,
        title: 'Primeiras Consoantes',
        subtitle: 'B, C, D, F, L, V, W — contraste de abertura e dedos',
        xpReward: 70,
        estimatedMinutes: 5,
        mode: 'signs',
        signs: ['B', 'C', 'D', 'F', 'L', 'V', 'W'],
        available: true,
      },
      {
        id: 'm1-consoantes-proximas',
        moduleId: 'm1-alfabeto',
        order: 3,
        title: 'Configurações Próximas',
        subtitle: 'G, M, N, P, Q, R, S, T, Y — orientação e precisão',
        xpReward: 90,
        estimatedMinutes: 6,
        mode: 'signs',
        signs: ['G', 'M', 'N', 'P', 'Q', 'R', 'S', 'T', 'Y'],
        available: true,
      },
      {
        id: 'm1-soletracao',
        moduleId: 'm1-alfabeto',
        order: 4,
        title: 'Desafio de Soletração',
        subtitle: 'Soletre palavras completas em sequência na webcam',
        xpReward: 100,
        estimatedMinutes: 5,
        mode: 'spelling',
        signs: ['O', 'L', 'A', 'S', 'U', 'V', 'I', 'D', 'M', 'R'],
        words: ['OLA', 'SOL', 'VIDA', 'AMOR'],
        available: true,
      },
    ],
  },
  {
    id: 'm2-numeros',
    code: 'MÓDULO 02',
    title: 'Números e Quantidades',
    description: 'Pratique contagens e sinais numéricos de 0 a 9 com foco na orientação do pulso e do polegar.',
    modelNote: 'MediaPipe HandLandmarker (21 pontos 3D) + orientações numéricas de Libras',
    available: true,
    lessons: [
      {
        id: 'm2-numeros-0-5',
        moduleId: 'm2-numeros',
        order: 1,
        title: 'Números de 0 a 5',
        subtitle: 'Quantidades fundamentais com uma mão',
        xpReward: 60,
        estimatedMinutes: 3,
        mode: 'signs',
        signs: ['0', '1', '2', '3', '4', '5'],
        available: true,
      },
      {
        id: 'm2-numeros-6-9',
        moduleId: 'm2-numeros',
        order: 2,
        title: 'Números de 6 a 9',
        subtitle: 'Configurações numéricas características da Libras',
        xpReward: 75,
        estimatedMinutes: 4,
        mode: 'signs',
        signs: ['6', '7', '8', '9'],
        available: true,
      },
      {
        id: 'm2-desafio-numeros',
        moduleId: 'm2-numeros',
        order: 3,
        title: 'Sequência Numérica',
        subtitle: 'Combine números de 0 a 9 em ritmo fluido',
        xpReward: 85,
        estimatedMinutes: 4,
        mode: 'signs',
        signs: ['2', '0', '5', '7', '4', '9', '1', '6'],
        available: true,
      },
    ],
  },
  {
    id: 'm3-movimento',
    code: 'MÓDULO 03',
    title: 'Letras Dinâmicas e Cumprimentos',
    description: 'Sinais com trajetória temporal: letras H, J, K, X, Z e cumprimentos essenciais do dia a dia.',
    modelNote: 'Próxima fase: janela temporal de 30 frames (LSTM/ONNX sobre landmarks MediaPipe)',
    available: false,
    lessons: [
      {
        id: 'm3-letras-dinamicas',
        moduleId: 'm3-movimento',
        order: 1,
        title: 'Letras com Movimento',
        subtitle: 'H, J, K, X, Z — rastreamento de trajetória',
        xpReward: 100,
        estimatedMinutes: 6,
        mode: 'signs',
        signs: [],
        available: false,
      },
      {
        id: 'm3-cumprimentos',
        moduleId: 'm3-movimento',
        order: 2,
        title: 'Cumprimentos Essenciais',
        subtitle: 'Oi, Tudo bem, Obrigado, Por favor e Tchau',
        xpReward: 100,
        estimatedMinutes: 6,
        mode: 'signs',
        signs: [],
        available: false,
      },
    ],
  },
  {
    id: 'm4-cotidiano',
    code: 'MÓDULO 04',
    title: 'Vocabulário Cotidiano',
    description: 'Sinais de palavras e frases curtas com referência de vocabulário inspirada nos datasets MINDS-Libras e VLibras.',
    modelNote: 'Próxima fase: modelo temporal treinado com MINDS-Libras + avatar VLibras',
    available: false,
    lessons: [
      {
        id: 'm4-familia',
        moduleId: 'm4-cotidiano',
        order: 1,
        title: 'Família e Apresentações',
        subtitle: 'Pai, mãe, amigo, nome e idade',
        xpReward: 110,
        estimatedMinutes: 7,
        mode: 'signs',
        signs: [],
        available: false,
      },
      {
        id: 'm4-rotina',
        moduleId: 'm4-cotidiano',
        order: 2,
        title: 'Rotina e Perguntas',
        subtitle: 'Onde, quando, ajudar, aprender e trabalhar',
        xpReward: 120,
        estimatedMinutes: 8,
        mode: 'signs',
        signs: [],
        available: false,
      },
    ],
  },
]

export function findLessonById(lessonId: string): LessonDefinition | undefined {
  for (const mod of LEARNING_MODULES) {
    const found = mod.lessons.find((lesson) => lesson.id === lessonId)
    if (found) return found
  }
  return undefined
}

export const ALL_ACTIVE_SIGN_IDS = Object.keys(SIGN_LIBRARY)
export const LETTER_SIGN_IDS = Object.values(SIGN_LIBRARY)
  .filter((sign) => sign.category !== 'number')
  .map((sign) => sign.id)
export const NUMBER_SIGN_IDS = Object.values(SIGN_LIBRARY)
  .filter((sign) => sign.category === 'number')
  .map((sign) => sign.id)
