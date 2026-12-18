export interface EcosystemProject {
  id: string;
  emoji: string;
  name: string;
  subtitle?: string;
  url: string;
  primaryLabel?: string;
  secondaryUrl?: string;
  secondaryLabel?: string;
  internalAssetPath?: string;
  repo?: string;
  category: 'Gestión';
  statusLabel: 'Publicado / Real';
  specialBadge?: 'Interna integrada · no borrar';
  description: string;
  containedModules?: string[];
  isCloudGate?: boolean;
}

export const SYSTEM_PRIMARY_REPO = {
  name: 'Sistemobile DC 🔥',
  repo: 'henrybojorquez24-sys/sistemobile-dc',
  branch: 'main',
  status: 'Conectado · rama main',
  url: 'https://github.com/henrybojorquez24-sys/sistemobile-dc',
} as const;

export const ECOSYSTEM_PROJECTS: EcosystemProject[] = [
  {
    id: 'msn-digital',
    emoji: '🔑',
    name: 'MSN Digital',
    subtitle: 'msncorreodigital sxcaner (logo/llave)',
    url: 'https://msn-digital.ai.studio',
    category: 'Gestión',
    statusLabel: 'Publicado / Real',
    description: 'Portal de mensajería y correo digital msncorreodigital sxcaner.',
  },
  {
    id: 'sistemobile',
    emoji: '📱',
    name: 'Sistemobile',
    url: 'https://sistemobile.ai.studio/',
    category: 'Gestión',
    statusLabel: 'Publicado / Real',
    description: 'Plataforma principal Sistemobile publicada.',
  },
  {
    id: 'wwsmobile-sxcaner',
    emoji: '📱',
    name: 'wwsmobile sxcaner',
    url: 'https://wwsmobile-sxcaner.ai.studio/',
    repo: 'skner18-code/wwsmobile-sxcaner',
    category: 'Gestión',
    statusLabel: 'Publicado / Real',
    description: 'Módulo móvil wwsmobile sxcaner publicado.',
  },
  {
    id: 'wwsmobile-sx',
    emoji: '📱',
    name: 'wwsmobile sx',
    url: 'https://wwsmobile-sx.ai.studio/',
    repo: 'henrybojorquez24-sys/wwsmobile-sx',
    category: 'Gestión',
    statusLabel: 'Publicado / Real',
    description: 'Módulo móvil wwsmobile sx publicado.',
  },
  {
    id: 'sxcore-ai-sdk',
    emoji: '🧠',
    name: 'SXcore AI SDK',
    url: 'https://scanrgeminymetastudio-269350978225.us-east1.run.app',
    repo: 'henrybojorquez24-sys/SXcore-AI-SDK',
    category: 'Gestión',
    statusLabel: 'Publicado / Real',
    description: 'Servicio central SXcore AI SDK publicado en Cloud Run.',
  },
  {
    id: 'chatlds-ai-rbot',
    emoji: '💬',
    name: 'ChaTLDS AI rBot',
    url: 'https://chatlds-ai-rbot.ai.studio/',
    repo: 'skner18-code/chatlds-ai-rbot',
    category: 'Gestión',
    statusLabel: 'Publicado / Real',
    description: 'Asistente conversacional ChaTLDS AI rBot publicado.',
  },
  {
    id: 'taurus-ia-digital',
    emoji: '🐂',
    name: 'Taurus IA Digital',
    url: 'https://taurus-digital.ai.studio/',
    repo: 'henrybojorquez24-sys/taurus-digital',
    category: 'Gestión',
    statusLabel: 'Publicado / Real',
    description: 'Plataforma Taurus IA Digital publicada.',
  },
  {
    id: 'bio-adn',
    emoji: '🧬',
    name: 'BIO-ADN',
    subtitle: 'Página interna integrada de Sistemobile DC (AI Photo Studio sknr.cod)',
    url: 'https://sistemobile-dc.ai.studio/assets/aistudio/bio_eeb054c8.html',
    internalAssetPath: '/assets/aistudio/bio_eeb054c8.html',
    category: 'Gestión',
    statusLabel: 'Publicado / Real',
    specialBadge: 'Interna integrada · no borrar',
    description:
      'Asset interno público integrado dentro de esta misma aplicación Sistemobile DC (no es una app separada con slug propio).',
  },
  {
    id: 'scl-laboratorio-ai',
    emoji: '🧪',
    name: 'SCL Laboratorio AI',
    subtitle: 'Laboratorio de inteligencia artificial científica y agentes en la nube',
    url: 'https://scl-laboratorio-ai-882973753409.us-west1.run.app',
    primaryLabel: 'Abrir SCL Laboratorio AI',
    secondaryUrl:
      'https://aistudio.google.com/u/2/apps/54422994-b7f5-48ea-a87d-2c528435cf90?showPreview=true&showAssistant=true',
    secondaryLabel: 'Abrir SCL en el editor',
    category: 'Gestión',
    statusLabel: 'Publicado / Real',
    description:
      'Laboratorio de inteligencia artificial científica y agentes integrado dentro de la nube de Sistemobile DC.',
    isCloudGate: true,
  },
  {
    id: 'sxcaner-company',
    emoji: '🛰️',
    name: 'Sxcaner.company',
    subtitle: 'Seguimiento en la nube · Publicado',
    url: 'https://sxcaner-company.ai.studio',
    primaryLabel: 'Abrir Sxcaner.company',
    category: 'Gestión',
    statusLabel: 'Publicado / Real',
    description:
      'Seguimiento del ecosistema publicado en la nube con módulos integrados de Sistemobile DC y SXcaner.',
    containedModules: [
      'Sistemobile',
      'MSN correo digital SXcaner',
      'WWsmobile',
      'Mobile Store pendiente',
      'Aeropuerto de bots',
      'GAMETA',
      'sxim AI',
    ],
    isCloudGate: true,
  },
  {
    id: 'gameta',
    emoji: '☁️',
    name: 'GAMETA',
    subtitle: 'Nube de datos conectada · Publicado',
    url: 'https://gameta.ai.studio',
    primaryLabel: 'Abrir GAMETA',
    category: 'Gestión',
    statusLabel: 'Publicado / Real',
    description:
      'Nube de datos conectada del ecosistema, con identidad, agentes, memoria y sincronización.',
    isCloudGate: true,
  },
  {
    id: 'githublack-sx',
    emoji: '🗂️',
    name: 'GitHublack-sx',
    subtitle: 'Bóveda visual de GitHub · Publicado',
    url: 'https://githublack-sx-269350978225.us-east1.run.app',
    primaryLabel: 'Abrir GitHublack-sx',
    category: 'Gestión',
    statusLabel: 'Publicado / Real',
    description:
      'Bóveda visual de GitHub para conectar repositorios, explorar archivos y operar el ecosistema.',
    isCloudGate: true,
  },
  {
    id: 'gameta-browser', emoji: '🌐', name: 'GAMETA Browser', subtitle: 'Navegador GAMETA del ecosistema · Publicado', url: 'https://gameta-browser.ai.studio', primaryLabel: 'Abrir GAMETA Browser', category: 'Gestión', statusLabel: 'Publicado / Real', description: 'GAMETA Browser del ecosistema.', isCloudGate: true }, { id: 'studio-minomus',
    emoji: '✨',
    name: 'Studio Minomus',
    subtitle: 'Estudio creativo GAMETA Minomus · Publicado',
    url: 'https://studio-minomus.ai.studio',
    primaryLabel: 'Abrir Studio Minomus',
    category: 'Gestión',
    statusLabel: 'Publicado / Real',
    description:
      'Estudio creativo GAMETA Minomus para crear, explorar y publicar con agentes.',
    isCloudGate: true,
  },
];
