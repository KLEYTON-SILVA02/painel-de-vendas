import type { ConquistaCardTemplate } from './conquistaCardRender';

/**
 * Padrões do sistema (pedido do usuário, 2026-12-30): o fundo do pódio Premium e
 * 3 modelos de card da loja 7152 viram padrão para todas as lojas. As imagens
 * foram COPIADAS para a pasta neutra `photos/sistema/` do Storage — se a 7152
 * trocar as dela, estas não mudam. Não existe tela para apagar/editar esta pasta.
 */
const BASE = `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/photos/sistema`;

export const SYSTEM_PODIUM_BG_URL = `${BASE}/ranking-podium-bg.webp`;

/** Posições do pódio medidas sobre o fundo acima (calibração da loja 7152). */
export const SYSTEM_PODIUM_SPOTS = {
  0: { top: 46.03, left: 49.9, diameter: 17.52, valueLeft: 49.98, valueTop: 77.95, valueSize: 4.2, valueMaxWidth: 32, nomeLeft: 49.98, nomeTop: 87.4, nomeSize: 2.7, nomeMaxWidth: 20 },
  1: { top: 48.31, left: 16.57, diameter: 13.63, valueLeft: 16.53, valueTop: 73.4, valueSize: 3.6, valueMaxWidth: 25, nomeLeft: 16.53, nomeTop: 81.13, nomeSize: 2.3, nomeMaxWidth: 17 },
  2: { top: 48.08, left: 84.19, diameter: 14.1, valueLeft: 83.43, valueTop: 73.37, valueSize: 3.6, valueMaxWidth: 25, nomeLeft: 83.43, nomeTop: 81.13, nomeSize: 2.3, nomeMaxWidth: 17 },
} as const;

const LOGO_ZONE = { shape: { kind: 'pill' as const }, x: 0.3168, y: 0.0274, w: 0.3663, h: 0.0321 };
const FOTO_BOX = { x: 0, y: 0, w: 0, h: 0 };

type Layer = NonNullable<ConquistaCardTemplate['textLayers']>[number];

function layers(tierId: string, catId: string, o: { tier: Partial<Layer>; cat: Partial<Layer> }): Layer[] {
  const base = { text: '', fontFamily: 'Arial', useGradient: false, gradientFrom: '#ffb700', gradientTo: '#ff3df0', gradientAngle: 45, color: '#ffffff' };
  return [
    { ...base, id: tierId, kind: 'tier', zone: { shape: { kind: 'none' }, x: 0.1531, y: 0.7, w: 0.6939, h: 0.0459 }, fontSize: 0.06, ...o.tier },
    { ...base, id: catId, kind: 'categoria', zone: { shape: { kind: 'none' }, x: 0.1531, y: 0.85, w: 0.6939, h: 0.0459 }, fontSize: 0.024, ...o.cat },
  ] as Layer[];
}

function foto(maskFile: string): ConquistaCardTemplate['foto'] {
  // x/y/w/h da foto são os mesmos medidos no card embutido (Hiteck).
  return { shape: { kind: 'image', imageUrl: `${BASE}/card-templates/${maskFile}` }, ...FOTO_BOX, x: 0.0742, y: 0.0334, w: 0.8509, h: 0.7963 };
}

/** Modelos de card do sistema — aparecem em todas as lojas, só leitura. */
export const SYSTEM_CARD_TEMPLATES: ConquistaCardTemplate[] = [
  {
    id: 'sistema-natal',
    name: 'Card de Natal',
    backgroundUrl: `${BASE}/card-templates/natal.webp`,
    logoUrl: null,
    logoScale: 0.85,
    mostrarLogo: false,
    foto: foto('mascara-foto-natal.png'),
    logo: LOGO_ZONE,
    textLayers: layers('sistema-natal-tier', 'sistema-natal-cat', { tier: { color: '#610000' }, cat: { color: '#610000' } }),
  },
  {
    id: 'sistema-black-friday',
    name: 'Card Black Friday',
    backgroundUrl: `${BASE}/card-templates/black-friday.webp`,
    logoUrl: null,
    logoScale: 0.85,
    mostrarLogo: false,
    foto: foto('mascara-foto-black-friday.png'),
    logo: LOGO_ZONE,
    textLayers: layers('sistema-bf-tier', 'sistema-bf-cat', { tier: { color: '#4d053e' }, cat: { color: '#ffffff' } }),
  },
  {
    id: 'sistema-padrao',
    name: 'Card Dourado',
    backgroundUrl: `${BASE}/card-templates/padrao.webp`,
    logoUrl: `${BASE}/card-templates/logo-padrao.png`,
    logoScale: 1.04,
    mostrarLogo: false,
    foto: foto('mascara-foto-padrao.png'),
    logo: LOGO_ZONE,
    textLayers: layers('sistema-dourado-tier', 'sistema-dourado-cat', {
      tier: { color: '#7f4006', zone: { shape: { kind: 'none' }, x: 0.153, y: 0.729, w: 0.6939, h: 0 }, gradientTo: '#ff5900', gradientFrom: '#eeff00', gradientAngle: 164 },
      cat: { color: '#7f4006', fontFamily: 'Oswald', fontSize: 0.027 },
    }),
  },
];
