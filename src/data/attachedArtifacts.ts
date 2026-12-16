export interface HddArchitectureSpec {
  componente: string;
  id_imagen: string;
  arquitectura_fisica: {
    carcasa: string;
    pcb: {
      color: string;
      ubicacion: string;
      funcion: string;
      componentes_visibles: string[];
    };
    motor_spindle: {
      tipo: string;
      ubicacion: string;
      rpm_tipico: string;
      funcion: string;
    };
    internos_no_visibles: string[];
  };
  arquitectura_logica: {
    interfaz: string;
    firmware: string[];
    controlador: string;
    sectores: string;
  };
  puntos_clave_foto: Array<{
    nombre: string;
    posicion: string;
    descripcion: string;
  }>;
}

export const HDD_ARCHITECTURE_SPEC: HddArchitectureSpec = {
  componente: 'HDD 2.5" SATA - Vista PCB',
  id_imagen: 'photo3626291383510289063.jpeg',
  arquitectura_fisica: {
    carcasa: 'Aluminio sellado, 2.5 pulgadas, 7mm/9.5mm z-height',
    pcb: {
      color: 'Verde/Teal',
      ubicacion: 'Exterior inferior',
      funcion: 'Controlador, interfaz SATA, gestion de motor y cabezales',
      componentes_visibles: [
        'Conector SATA datos+energia',
        'Motor spindle central',
        'Tornillos de montaje',
        'Pad de contacto',
      ],
    },
    motor_spindle: {
      tipo: 'Brushless DC',
      ubicacion: 'Centro del disco - visible en foto como circulo metalico',
      rpm_tipico: '5400 o 7200 RPM',
      funcion: 'Gira los platos magneticos',
    },
    internos_no_visibles: [
      'Platos magneticos',
      'Cabezales de lectura/escritura',
      'Actuador VCM',
      'Pre-amplificador',
    ],
  },
  arquitectura_logica: {
    interfaz:
      'SATA III 6Gb/s (compatible SATA II/I) - conector en parte superior de la foto',
    firmware: ['Servo control', 'Gestion de defectos', 'S.M.A.R.T.', 'Cache y NCQ'],
    controlador: 'SoC HDD Controller + DRAM cache (256MB-512MB tipico)',
    sectores: '512e o 4Kn, LBA 48-bit',
  },
  puntos_clave_foto: [
    {
      nombre: 'Conector SATA',
      posicion: 'Borde superior',
      descripcion: '15 pines energia + 7 pines datos',
    },
    {
      nombre: 'PCB Main',
      posicion: 'Toda la cara verde',
      descripcion: 'Contiene MCU, motor driver, flash ROM',
    },
    {
      nombre: 'Hub del Spindle',
      posicion: 'Centro-derecha, circulo plateado',
      descripcion: 'Eje del motor, visible flex naranja',
    },
    {
      nombre: 'Bracket Negro',
      posicion: 'Esquina inferior derecha',
      descripcion: 'Protector y punto de tierra / etiqueta QR',
    },
  ],
};

export const ARTERYPAY_SOLARIS_SPEC = {
  title: 'Scanner-Script: Arterypay UI & Solaris',
  summary:
    'Arquitectura Fintech moderna basada en 13 esquemas visuales orientada a eficiencia transaccional, jerarquía de color por estado y flujos de pago en menos de 3 clics.',
  visualIdentity: [
    {
      role: 'Colores Primarios',
      usage: 'Llamadas a la acción (CTA) y botones de alta prioridad',
    },
    {
      role: 'Colores Secundarios / Neutros',
      usage: 'Fondos, tarjetas de transacción y lectura profunda',
    },
  ],
  keyComponents: [
    {
      name: 'Dashboard de Control',
      detail: 'Resumen de saldos, gráficos de flujo de caja y accesos directos a transferencias.',
    },
    {
      name: 'Módulo de Seguridad',
      detail: 'Flujos de autenticación biométrica y confirmación de transacciones en tiempo real.',
    },
    {
      name: 'Navegación Bottom-Tab',
      detail: 'Estructura inferior optimizada para ergonomía en dispositivos móviles.',
    },
  ],
  statusSemantics: [
    {
      tone: 'Verde / Azul',
      meaning: 'Transacción exitosa o fondos disponibles',
    },
    {
      tone: 'Amarillo / Naranja',
      meaning: 'Acción requerida o pendiente',
    },
    {
      tone: 'Rojo',
      meaning: 'Error o bloqueo de seguridad',
    },
  ],
  recommendations: [
    'Consolidación de estilos CSS/Tailwind alineada a los códigos HEX de Solaris y Arterypay.',
    'Accesibilidad WCAG: relación de contraste mínima 4.5:1 en texto sobre botones.',
    'Prototipado de los 13 flujos visuales asegurando checkout o transferencia en menos de 3 clics.',
  ],
};

export const META_AI_SHARE_URL =
  'https://www.meta.ai/share/B4caTAgy9M?utm_source=android_meta_ai_sl';

export interface AttachedFileMeta {
  id: string;
  originalName: string;
  publicPath: string;
  category: string;
  format: string;
  description: string;
  targetTab?: 'studio' | 'solaris';
}

export const ATTACHED_FILES_MANIFEST: AttachedFileMeta[] = [
  {
    id: 'bio-photo-studio',
    originalName: 'bio.html',
    publicPath: '/assets/aistudio/bio_eeb054c8.html',
    category: 'Procesamiento Visual',
    format: 'HTML / React Canvas',
    description:
      'AI Photo Studio (sknr.cod): convolución Sharpen 3×3, auto-contraste por histograma, comparador interactivo Antes/Después y exportación Ken Burns 10s en .webm.',
    targetTab: 'studio',
  },
  {
    id: 'solaris-scanner',
    originalName: 'Gemini_Scanner_1.618_Pro.html',
    publicPath: '/assets/aistudio/Gemini_Scanner_1.618_Pro_c2aa57c9.html',
    category: 'Visión y Telemetría',
    format: 'HTML / Gemini Vision',
    description:
      'SOLARIS 1.618 PRO: visor de cámara con retícula áurea (PHI 1.6180339), espiral de Fibonacci, análisis multimodal con Gemini y consola de trazas.',
    targetTab: 'solaris',
  },
  {
    id: 'hdd-architecture',
    originalName: 'hdd_x5f_arquitectura.json.txt',
    publicPath: '/assets/aistudio/hdd_x5f_arquitectura.json_b8a51c49.txt',
    category: 'Hardware / PCB',
    format: 'JSON Técnico',
    description:
      'Especificación física, lógica y puntos clave de inspección óptica para unidad HDD 2.5" SATA (Vista PCB, motor spindle, conector SATA y controlador SoC).',
  },
  {
    id: 'arterypay-solaris-doc',
    originalName: 'Scanner-Script Arterypay UI & Solaris',
    publicPath: '/assets/aistudio/B4caTAgy9M_utm_source_an.._09562946.',
    category: 'Arquitectura UX / Fintech',
    format: 'Documento Técnico',
    description:
      'Desglose de 13 esquemas visuales de Arterypay UI y Solaris: semántica de estados, accesibilidad WCAG 4.5:1 y flujos transaccionales en < 3 clics.',
  },
  {
    id: 'meta-ai-reference',
    originalName: 'Copied text 1779671106',
    publicPath: '/assets/aistudio/Copied_text_1779671106_c05ad15d',
    category: 'Enlace Compartido',
    format: 'Referencia Externa',
    description:
      'Referencia compartida de Meta AI vinculada al flujo visual de Arterypay / Solaris (B4caTAgy9M).',
  },
];
