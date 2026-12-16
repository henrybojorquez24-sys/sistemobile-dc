export interface EcosystemProject {
  id: string;
  emoji: string;
  name: string;
  subtitle?: string;
  url: string;
  internalAssetPath?: string;
  repo?: string;
  category: 'Gestión';
  statusLabel: 'Publicado / Real';
  specialBadge?: 'Interna integrada · no borrar';
  description: string;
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
];
