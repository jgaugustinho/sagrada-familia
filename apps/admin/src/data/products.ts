import { createInitialAttributes, slugifyText, toSkuSegment, type CatalogAttribute } from '@/data/catalog-taxonomy';

export type ProductStatus = 'active' | 'draft' | 'archived';
export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

export interface AdminSubCategoryOption {
  slug: string;
  label: string;
}

export interface AdminCategoryOption {
  slug: string;
  label: string;
  subCategories: AdminSubCategoryOption[];
}

export interface ProductCategoryAssignment {
  categorySlug: string;
  subCategorySlugs: string[];
  isPrimary: boolean;
  /** When defined, this subcategory is the main SEO/breadcrumb node (Category › Subcategory). When undefined, the parent category itself is main. */
  primarySubCategorySlug?: string;
}

export interface ProductAttributeAssignment {
  attributeId: string;
  valueIds: string[];
}

export interface ProductImageItem {
  id: string;
  url: string;
  alt: string;
  backgroundRemoved: boolean;
  /** null = shared product gallery; string = extra image shown first for that specific variant */
  variantId: string | null;
}

export interface ProductVariant {
  id: string;
  /** attributeId -> valueId */
  optionValueIds: Record<string, string>;
  optionSummary: string;
  /** null = inherits `${ parent.name } - ${ optionSummary }` */
  nameOverride: string | null;
  sku: string;
  priceCentsOverride: number | null;
  compareAtPriceCentsOverride?: number | null;
  stock: number;
  isActive: boolean;
}

export interface AdminProduct {
  id: string;
  name: string;
  slug: string;
  status: ProductStatus;
  /** Present only when hasVariants === false; undefined when hasVariants === true */
  sku?: string;
  shortDescription: string;
  longDescriptionHtml: string;
  seoTitle?: string;
  seoDescription?: string;
  /** Stored in integer cents (e.g. 18990 === R$ 189,90). Acts as inherited default price when hasVariants === true */
  priceCents: number;
  compareAtPriceCents?: number;
  /** Editable when hasVariants === false; auto-sum of active variants when hasVariants === true */
  stock: number;
  images: ProductImageItem[];
  categories: ProductCategoryAssignment[];
  tagIds: string[];
  filterAttributes: ProductAttributeAssignment[];
  hasVariants: boolean;
  variantAttributes: ProductAttributeAssignment[];
  variants: ProductVariant[];
  createdAt: string;
  updatedAt: string;
}

export interface ProductStatusMeta {
  value: ProductStatus;
  label: string;
  badgeClass: string;
  dotClass: string;
}

export interface StockStatusMeta {
  value: StockStatus;
  label: string;
  shortLabel: string;
  badgeClass: string;
  dotClass: string;
}

export const LOW_STOCK_THRESHOLD = 5;
export const PIX_DISCOUNT_RATE = 0.05;

export const adminCategories: AdminCategoryOption[] = [
  {
    slug: 'imagens',
    label: 'Imagens',
    subCategories: [
      { slug: 'presepios', label: 'Presépios' },
      { slug: 'sagrada-familia', label: 'Sagrada Família' },
      { slug: 'nossa-senhora', label: 'Nossa Senhora' },
      { slug: 'santos-de-devocao', label: 'Santos de Devoção' },
      { slug: 'anjos', label: 'Anjos' }
    ]
  },
  {
    slug: 'tercos',
    label: 'Terços',
    subCategories: [
      { slug: 'tercos-tradicionais', label: 'Terços Tradicionais' },
      { slug: 'tercos-de-pulso', label: 'Terços de Pulso' },
      { slug: 'rosarios', label: 'Rosários' },
      { slug: 'dezenas', label: 'Dezenas' },
      { slug: 'tercos-infantis', label: 'Terços Infantis' }
    ]
  },
  {
    slug: 'biblias-e-livros',
    label: 'Bíblias & Livros',
    subCategories: [
      { slug: 'espiritualidade', label: 'Espiritualidade' },
      { slug: 'familia-e-casais', label: 'Família e Casais' },
      { slug: 'santos-e-biografias', label: 'Santos e Biografias' },
      { slug: 'catequese', label: 'Catequese' },
      { slug: 'oracoes-e-novenas', label: 'Orações e Novenas' }
    ]
  },
  {
    slug: 'decoracao',
    label: 'Decoração',
    subCategories: [
      { slug: 'enfeites-de-porta', label: 'Enfeites de Porta' },
      { slug: 'mandalas', label: 'Mandalas' },
      { slug: 'crucifixos-de-parede', label: 'Crucifixos de Parede' },
      { slug: 'capelinhas', label: 'Capelinhas' },
      { slug: 'quadros', label: 'Quadros' }
    ]
  },
  {
    slug: 'camisetas',
    label: 'Camisetas',
    subCategories: [
      { slug: 'santissima-trindade', label: 'Santíssima Trindade' },
      { slug: 'nossa-senhora', label: 'Nossa Senhora' },
      { slug: 'santos', label: 'Santos' },
      { slug: 'frases-biblicas', label: 'Frases Bíblicas' }
    ]
  },
  {
    slug: 'acessorios',
    label: 'Acessórios',
    subCategories: [
      { slug: 'pulseiras', label: 'Pulseiras' },
      { slug: 'escapularios', label: 'Escapulários de Porta e Pessoal' },
      { slug: 'medalhas', label: 'Medalhas' },
      { slug: 'correntes', label: 'Correntes' }
    ]
  },
  {
    slug: 'velas',
    label: 'Velas',
    subCategories: [
      { slug: 'velas-de-7-dias', label: 'Velas de 7 Dias' },
      { slug: 'velas-votivas', label: 'Velas Votivas (Palito)' },
      { slug: 'velas-perfumadas', label: 'Velas Perfumadas' }
    ]
  },
  {
    slug: 'presentes',
    label: 'Presentes',
    subCategories: [
      { slug: 'canecas', label: 'Canecas' },
      { slug: 'chaveiros', label: 'Chaveiros' },
      { slug: 'marcadores-de-pagina', label: 'Marcadores de Página' }
    ]
  }
];

export const PRODUCT_STATUS_META: Record<ProductStatus, ProductStatusMeta> = {
  active: {
    value: 'active',
    label: 'Publicado',
    badgeClass: 'border-emerald-600/30 bg-emerald-500/10 text-emerald-800',
    dotClass: 'bg-emerald-600'
  },
  draft: {
    value: 'draft',
    label: 'Rascunho',
    badgeClass: 'border-indigo-500/40 bg-indigo-500/10 text-indigo-800',
    dotClass: 'bg-indigo-600'
  },
  archived: {
    value: 'archived',
    label: 'Arquivado',
    badgeClass: 'border-slate-400/50 bg-slate-200/75 text-slate-700',
    dotClass: 'bg-slate-500'
  }
};

export const STOCK_STATUS_META: Record<StockStatus, StockStatusMeta> = {
  in_stock: {
    value: 'in_stock',
    label: 'Em estoque',
    shortLabel: 'Em estoque',
    badgeClass: 'border-emerald-600/25 bg-emerald-500/10 text-emerald-800',
    dotClass: 'bg-emerald-600'
  },
  low_stock: {
    value: 'low_stock',
    label: 'Estoque baixo',
    shortLabel: 'Baixo',
    badgeClass: 'border-amber-600/35 bg-amber-500/15 text-amber-900',
    dotClass: 'bg-amber-600'
  },
  out_of_stock: {
    value: 'out_of_stock',
    label: 'Esgotado',
    shortLabel: 'Esgotado',
    badgeClass: 'border-destructive/35 bg-destructive/10 text-destructive',
    dotClass: 'bg-destructive'
  }
};

interface MockVariantSpec {
  attributes: { attributeId: string; valueLabels: string[] }[];
  priceOverridesByIndex?: Record<number, number>;
}

interface MockProductSeed {
  id: string;
  sku: string;
  name: string;
  slug: string;
  imageUrl: string;
  extraImages?: string[];
  categorySlug: string;
  subCategorySlug: string;
  secondaryCategories?: { categorySlug: string; subCategorySlugs: string[] }[];
  tagIds?: string[];
  filterMaterial?: string;
  price: number;
  originalPrice?: number;
  stock: number;
  status: ProductStatus;
  variantSpec?: MockVariantSpec;
  createdDaysAgo: number;
  updatedDaysAgo: number;
}

const IMG = {
  resinaClassica: 'https://images.unsplash.com/photo-1559005446-facbaebc2537?auto=format&fit=crop&w=800&q=80',
  natal: 'https://images.unsplash.com/photo-1512389142860-9c449e58a543?auto=format&fit=crop&w=800&q=80',
  escultura: 'https://images.unsplash.com/photo-1564965176772-f7ad1035e947?auto=format&fit=crop&w=800&q=80',
  tercoMadeira: 'https://images.unsplash.com/photo-1561738506-604920ddde0b?auto=format&fit=crop&w=800&q=80',
  tercoCristal: 'https://images.unsplash.com/photo-1569845177077-2a37322a60c7?auto=format&fit=crop&w=800&q=80',
  biblia: 'https://images.unsplash.com/photo-1504052434569-70ad5836ab65?auto=format&fit=crop&w=800&q=80',
  livros: 'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?auto=format&fit=crop&w=800&q=80',
  parede: 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=800&q=80',
  ambiente: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=800&q=80',
  camiseta1: 'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?auto=format&fit=crop&w=800&q=80',
  camiseta2: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=800&q=80',
  acessorio1: 'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=800&q=80',
  acessorio2: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80',
  vela1: 'https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=800&q=80',
  vela2: 'https://images.unsplash.com/photo-1572726729207-a78d6feb18d7?auto=format&fit=crop&w=800&q=80',
  presente1: 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=800&q=80',
  presente2: 'https://images.unsplash.com/photo-1513201099705-a9746e1e201f?auto=format&fit=crop&w=800&q=80'
};

const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;

const daysAgoIso = ( daysAgo: number, baseMs: number, offsetMinutes = 0 ): string => {
  return new Date( baseMs - daysAgo * DAY_MS - offsetMinutes * MINUTE_MS ).toISOString();
};

const MOCK_SEEDS: MockProductSeed[] = [
  {
    id: 'prod-01',
    sku: 'SF-IMG-001',
    name: 'Imagem Sagrada Família em Resina Importada 30cm',
    slug: 'imagem-sagrada-familia-resina-30cm',
    imageUrl: IMG.resinaClassica,
    extraImages: [ IMG.escultura, IMG.ambiente ],
    categorySlug: 'imagens',
    subCategorySlug: 'sagrada-familia',
    secondaryCategories: [ { categorySlug: 'decoracao', subCategorySlugs: [] } ],
    tagIds: [ 'sagrada-familia', 'mais-vendidos', 'casamento' ],
    filterMaterial: 'Resina',
    price: 189.9,
    originalPrice: 239.9,
    stock: 18,
    status: 'active',
    variantSpec: {
      attributes: [
        { attributeId: 'acabamento', valueLabels: [ 'Pintura Clássica', 'Ouro Envelhecido', 'Marfim Sacro' ] }
      ],
      priceOverridesByIndex: { 1: 20990 }
    },
    createdDaysAgo: 120,
    updatedDaysAgo: 1
  },
  {
    id: 'prod-02',
    sku: 'SF-TER-002',
    name: 'Terço de São Bento em Madeira Nobre com Entremeio Dourado',
    slug: 'terco-sao-bento-madeira-nobre',
    imageUrl: IMG.tercoMadeira,
    categorySlug: 'tercos',
    subCategorySlug: 'tercos-tradicionais',
    tagIds: [ 'sao-bento', 'mais-vendidos' ],
    filterMaterial: 'Madeira',
    price: 49.9,
    stock: 34,
    status: 'active',
    variantSpec: {
      attributes: [
        { attributeId: 'acabamento', valueLabels: [ 'Imbuia Escura', 'Nogueira Clara' ] }
      ]
    },
    createdDaysAgo: 95,
    updatedDaysAgo: 2
  },
  {
    id: 'prod-03',
    sku: 'SF-BIB-003',
    name: 'Bíblia Sagrada Edição Pastoral Letra Grande Capa Dura',
    slug: 'biblia-sagrada-edicao-pastoral',
    imageUrl: IMG.biblia,
    extraImages: [ IMG.livros ],
    categorySlug: 'biblias-e-livros',
    subCategorySlug: 'espiritualidade',
    tagIds: [ 'primeira-eucaristia', 'mais-vendidos' ],
    price: 94.9,
    originalPrice: 119.9,
    stock: 4,
    status: 'active',
    variantSpec: {
      attributes: [
        { attributeId: 'cor', valueLabels: [ 'Marrom Café', 'Bordô Litúrgico' ] }
      ]
    },
    createdDaysAgo: 140,
    updatedDaysAgo: 3
  },
  {
    id: 'prod-04',
    sku: 'SF-IMG-004',
    name: 'Imagem Nossa Senhora Aparecida Manto Azul em Resina 25cm',
    slug: 'imagem-nossa-senhora-aparecida-resina-25cm',
    imageUrl: IMG.natal,
    categorySlug: 'imagens',
    subCategorySlug: 'nossa-senhora',
    tagIds: [ 'nossa-senhora-aparecida' ],
    filterMaterial: 'Resina',
    price: 150.0,
    stock: 12,
    status: 'active',
    createdDaysAgo: 64,
    updatedDaysAgo: 4
  },
  {
    id: 'prod-05',
    sku: 'SF-VEL-005',
    name: 'Vela Votiva Perfumada de 7 Dias Sagrada Família no Copo',
    slug: 'vela-votiva-perfumada-sete-dias',
    imageUrl: IMG.vela1,
    categorySlug: 'velas',
    subCategorySlug: 'velas-de-7-dias',
    tagIds: [ 'sagrada-familia' ],
    filterMaterial: 'Cera Natural',
    price: 29.9,
    originalPrice: 36.9,
    stock: 42,
    status: 'active',
    variantSpec: {
      attributes: [
        { attributeId: 'aroma', valueLabels: [ 'Mirra & Incenso', 'Lavanda Suave', 'Sem Perfume' ] }
      ]
    },
    createdDaysAgo: 45,
    updatedDaysAgo: 5
  },
  {
    id: 'prod-06',
    sku: 'SF-DEC-006',
    name: 'Crucifixo de Parede São Damião em Madeira Maciça 35cm',
    slug: 'crucifixo-de-parede-sao-damiao',
    imageUrl: IMG.parede,
    categorySlug: 'decoracao',
    subCategorySlug: 'crucifixos-de-parede',
    tagIds: [ 'sao-damiao' ],
    filterMaterial: 'Madeira',
    price: 129.9,
    stock: 2,
    status: 'active',
    variantSpec: {
      attributes: [
        { attributeId: 'tamanho', valueLabels: [ '25 cm', '35 cm' ] }
      ]
    },
    createdDaysAgo: 82,
    updatedDaysAgo: 6
  },
  {
    id: 'prod-07',
    sku: 'SF-IMG-007',
    name: 'Presépio de Natal Completo 11 Peças em Resina Clássica 20cm',
    slug: 'presepio-natal-resina-11-pecas-20cm',
    imageUrl: IMG.natal,
    extraImages: [ IMG.resinaClassica ],
    categorySlug: 'imagens',
    subCategorySlug: 'presepios',
    secondaryCategories: [ { categorySlug: 'decoracao', subCategorySlugs: [] } ],
    tagIds: [ 'natal', 'advento', 'sagrada-familia' ],
    filterMaterial: 'Resina',
    price: 389.9,
    originalPrice: 469.9,
    stock: 0,
    status: 'active',
    variantSpec: {
      attributes: [
        { attributeId: 'acabamento', valueLabels: [ 'Pintura Clássica', 'Acabamento Perolado' ] }
      ]
    },
    createdDaysAgo: 28,
    updatedDaysAgo: 6
  },
  {
    id: 'prod-08',
    sku: 'SF-IMG-008',
    name: 'Imagem São Miguel Arcanjo Pintura Clássica em Resina 25cm',
    slug: 'imagem-sao-miguel-arcanjo-25cm',
    imageUrl: IMG.escultura,
    categorySlug: 'imagens',
    subCategorySlug: 'santos-de-devocao',
    tagIds: [ 'sao-miguel-arcanjo' ],
    filterMaterial: 'Resina',
    price: 169.9,
    originalPrice: 215.0,
    stock: 9,
    status: 'active',
    createdDaysAgo: 53,
    updatedDaysAgo: 8
  },
  {
    id: 'prod-09',
    sku: 'SF-DEC-009',
    name: 'Capelinha de Madeira com Imagem Nossa Senhora das Graças',
    slug: 'capelinha-madeira-nossa-senhora-das-gracas',
    imageUrl: IMG.ambiente,
    categorySlug: 'decoracao',
    subCategorySlug: 'capelinhas',
    tagIds: [ 'nossa-senhora-das-gracas' ],
    filterMaterial: 'Madeira',
    price: 89.9,
    stock: 15,
    status: 'active',
    createdDaysAgo: 70,
    updatedDaysAgo: 10
  },
  {
    id: 'prod-10',
    sku: 'SF-IMG-010',
    name: 'Imagem Santa Teresinha do Menino Jesus em Resina 20cm',
    slug: 'imagem-santa-teresinha-resina-20cm',
    imageUrl: IMG.resinaClassica,
    categorySlug: 'imagens',
    subCategorySlug: 'santos-de-devocao',
    tagIds: [ 'santa-teresinha' ],
    filterMaterial: 'Resina',
    price: 119.9,
    originalPrice: 149.9,
    stock: 3,
    status: 'active',
    createdDaysAgo: 105,
    updatedDaysAgo: 11
  },
  {
    id: 'prod-11',
    sku: 'SF-ACE-011',
    name: 'Escapulário de Porta Sagrada Família em Madeira e Resina',
    slug: 'escapulario-de-porta-sagrada-familia',
    imageUrl: IMG.acessorio2,
    categorySlug: 'acessorios',
    subCategorySlug: 'escapularios',
    secondaryCategories: [ { categorySlug: 'decoracao', subCategorySlugs: [ 'enfeites-de-porta' ] } ],
    tagIds: [ 'sagrada-familia' ],
    filterMaterial: 'Madeira',
    price: 59.9,
    stock: 22,
    status: 'active',
    createdDaysAgo: 38,
    updatedDaysAgo: 12
  },
  {
    id: 'prod-12',
    sku: 'SF-TER-012',
    name: 'Terço em Cristal e Pérola com Entremeio Nossa Senhora Aparecida',
    slug: 'terco-cristal-tcheco-perola-banhado-ouro',
    imageUrl: IMG.tercoCristal,
    categorySlug: 'tercos',
    subCategorySlug: 'rosarios',
    tagIds: [ 'nossa-senhora-aparecida', 'casamento', 'lancamento' ],
    filterMaterial: 'Cristal',
    price: 64.9,
    originalPrice: 89.9,
    stock: 14,
    status: 'active',
    variantSpec: {
      attributes: [
        { attributeId: 'acabamento', valueLabels: [ 'Pérola Branca', 'Cristal Champagne' ] }
      ]
    },
    createdDaysAgo: 21,
    updatedDaysAgo: 14
  },
  {
    id: 'prod-13',
    sku: 'SF-BIB-013',
    name: 'Bíblia de Jerusalém Edição Especial Capa Sintética com Zíper',
    slug: 'biblia-de-jerusalem-capa-luxo-ziper',
    imageUrl: IMG.biblia,
    categorySlug: 'biblias-e-livros',
    subCategorySlug: 'espiritualidade',
    tagIds: [ 'mais-vendidos' ],
    price: 149.9,
    originalPrice: 189.9,
    stock: 0,
    status: 'active',
    createdDaysAgo: 62,
    updatedDaysAgo: 15
  },
  {
    id: 'prod-14',
    sku: 'SF-DEC-014',
    name: 'Mandala Divino Espírito Santo em Madeira e Resina para Parede 30cm',
    slug: 'mandala-divino-espirito-santo-mdf-30cm',
    imageUrl: IMG.parede,
    categorySlug: 'decoracao',
    subCategorySlug: 'mandalas',
    tagIds: [ 'divino-espirito-santo', 'lancamento' ],
    filterMaterial: 'Madeira',
    price: 79.9,
    originalPrice: 109.9,
    stock: 11,
    status: 'active',
    variantSpec: {
      attributes: [
        { attributeId: 'acabamento', valueLabels: [ 'Branco Provençal', 'Dourado Antigo' ] }
      ]
    },
    createdDaysAgo: 19,
    updatedDaysAgo: 17
  },
  {
    id: 'prod-15',
    sku: 'SF-CAM-015',
    name: 'Camiseta Católica Medalha de São Bento 100% Algodão Estonada',
    slug: 'camiseta-catolica-medalha-sao-bento-algodao',
    imageUrl: IMG.camiseta1,
    categorySlug: 'camisetas',
    subCategorySlug: 'santos',
    tagIds: [ 'sao-bento', 'mais-vendidos' ],
    filterMaterial: 'Algodão',
    price: 69.9,
    originalPrice: 89.9,
    stock: 27,
    status: 'active',
    variantSpec: {
      attributes: [
        { attributeId: 'cor', valueLabels: [ 'Marrom Café', 'Off-White' ] },
        { attributeId: 'tamanho', valueLabels: [ 'P', 'M', 'G' ] }
      ]
    },
    createdDaysAgo: 44,
    updatedDaysAgo: 18
  },
  {
    id: 'prod-16',
    sku: 'SF-CAM-016',
    name: 'Camiseta Sagrada Família de Nazaré Algodão Penteado Areia',
    slug: 'camiseta-sagrada-familia-bege-minimalista',
    imageUrl: IMG.camiseta2,
    categorySlug: 'camisetas',
    subCategorySlug: 'santissima-trindade',
    tagIds: [ 'sagrada-familia', 'lancamento' ],
    filterMaterial: 'Algodão',
    price: 79.9,
    stock: 5,
    status: 'active',
    variantSpec: {
      attributes: [
        { attributeId: 'tamanho', valueLabels: [ 'P', 'M', 'G', 'GG' ] }
      ]
    },
    createdDaysAgo: 16,
    updatedDaysAgo: 19
  },
  {
    id: 'prod-17',
    sku: 'SF-ACE-017',
    name: 'Colar Escapulário São Miguel Arcanjo em Aço Inox Dourado',
    slug: 'escapulario-medalha-sao-miguel-arcanjo-aco',
    imageUrl: IMG.acessorio1,
    categorySlug: 'acessorios',
    subCategorySlug: 'medalhas',
    tagIds: [ 'sao-miguel-arcanjo' ],
    filterMaterial: 'Aço Inox',
    price: 54.9,
    originalPrice: 74.9,
    stock: 19,
    status: 'active',
    createdDaysAgo: 58,
    updatedDaysAgo: 21
  },
  {
    id: 'prod-18',
    sku: 'SF-PRE-018',
    name: 'Caneca de Porcelana Santa Teresinha Chuva de Rosas 325ml',
    slug: 'caneca-porcelana-santa-teresinha-chuva-de-rosas',
    imageUrl: IMG.presente1,
    categorySlug: 'presentes',
    subCategorySlug: 'canecas',
    tagIds: [ 'santa-teresinha', 'dia-das-maes' ],
    filterMaterial: 'Porcelana',
    price: 39.9,
    originalPrice: 54.9,
    stock: 25,
    status: 'active',
    createdDaysAgo: 73,
    updatedDaysAgo: 22
  },
  {
    id: 'prod-19',
    sku: 'SF-VEL-019',
    name: 'Kit com 3 Velas Votivas Perfumadas Títulos de Nossa Senhora',
    slug: 'kit-3-velas-votivas-devocao-mariana',
    imageUrl: IMG.vela2,
    categorySlug: 'velas',
    subCategorySlug: 'velas-perfumadas',
    tagIds: [ 'nossa-senhora-aparecida', 'dia-das-maes' ],
    filterMaterial: 'Cera Natural',
    price: 49.9,
    originalPrice: 69.9,
    stock: 3,
    status: 'active',
    createdDaysAgo: 31,
    updatedDaysAgo: 24
  },
  {
    id: 'prod-20',
    sku: 'SF-IMG-020',
    name: 'Imagem Nossa Senhora de Guadalupe em Resina Importada 30cm',
    slug: 'imagem-nossa-senhora-de-guadalupe-resina-30cm',
    imageUrl: IMG.escultura,
    categorySlug: 'imagens',
    subCategorySlug: 'nossa-senhora',
    tagIds: [ 'nossa-senhora-de-guadalupe', 'lancamento' ],
    filterMaterial: 'Resina',
    price: 219.9,
    originalPrice: 259.9,
    stock: 7,
    status: 'active',
    variantSpec: {
      attributes: [
        { attributeId: 'acabamento', valueLabels: [ 'Policromia Artesanal', 'Filetes em Ouro' ] }
      ]
    },
    createdDaysAgo: 12,
    updatedDaysAgo: 25
  },
  {
    id: 'prod-21',
    sku: 'SF-TER-021',
    name: 'Terço de São Miguel Arcanjo em Contas de Hematita Grafite',
    slug: 'terco-hematita-sao-miguel-arcanjo',
    imageUrl: IMG.tercoCristal,
    categorySlug: 'tercos',
    subCategorySlug: 'tercos-tradicionais',
    tagIds: [ 'sao-miguel-arcanjo', 'lancamento' ],
    filterMaterial: 'Hematita',
    price: 59.9,
    stock: 16,
    status: 'active',
    createdDaysAgo: 14,
    updatedDaysAgo: 27
  },
  {
    id: 'prod-22',
    sku: 'SF-BIB-022',
    name: 'Bíblia Sagrada da Família Capa Dura com Folha Dourada e Mapas',
    slug: 'biblia-da-familia-capa-dura-dourada',
    imageUrl: IMG.livros,
    categorySlug: 'biblias-e-livros',
    subCategorySlug: 'familia-e-casais',
    tagIds: [ 'sagrada-familia', 'casamento' ],
    price: 169.9,
    originalPrice: 199.9,
    stock: 8,
    status: 'active',
    createdDaysAgo: 34,
    updatedDaysAgo: 33
  },
  {
    id: 'prod-23',
    sku: 'SF-ACE-023',
    name: 'Pulseira Medalha Milagrosa com Pérolas e Banho de Ouro 18k',
    slug: 'pulseira-nossa-senhora-das-gracas-banho-ouro',
    imageUrl: IMG.acessorio1,
    categorySlug: 'acessorios',
    subCategorySlug: 'pulseiras',
    tagIds: [ 'nossa-senhora-das-gracas', 'dia-das-maes' ],
    filterMaterial: 'Pérola',
    price: 69.9,
    stock: 2,
    status: 'active',
    variantSpec: {
      attributes: [
        { attributeId: 'tamanho', valueLabels: [ '17 cm (P/M)', '19 cm (G)' ] }
      ]
    },
    createdDaysAgo: 48,
    updatedDaysAgo: 39
  },
  {
    id: 'prod-24',
    sku: 'SF-PRE-024',
    name: 'Kit Lembrancinha de Batismo com Dezena e Marcador em Linho',
    slug: 'kit-lembrancinha-batismo-dezena-marcador',
    imageUrl: IMG.presente2,
    categorySlug: 'presentes',
    subCategorySlug: 'marcadores-de-pagina',
    secondaryCategories: [ { categorySlug: 'tercos', subCategorySlugs: [ 'dezenas' ] } ],
    tagIds: [ 'presente-de-batismo' ],
    price: 118.0,
    stock: 0,
    status: 'active',
    variantSpec: {
      attributes: [
        { attributeId: 'kit', valueLabels: [ 'Kit 10 un.', 'Kit 20 un.', 'Kit 30 un.' ] }
      ],
      priceOverridesByIndex: { 1: 21900, 2: 31500 }
    },
    createdDaysAgo: 88,
    updatedDaysAgo: 46
  },
  {
    id: 'prod-25',
    sku: 'SF-IMG-025',
    name: 'Anjo da Guarda Infantil em Resina Pintura Suave 15cm',
    slug: 'anjo-da-guarda-infantil-resina-15cm',
    imageUrl: IMG.resinaClassica,
    categorySlug: 'imagens',
    subCategorySlug: 'anjos',
    tagIds: [ 'anjo-da-guarda', 'presente-de-batismo' ],
    filterMaterial: 'Resina',
    price: 92.9,
    stock: 10,
    status: 'draft',
    variantSpec: {
      attributes: [
        { attributeId: 'cor', valueLabels: [ 'Azul Celeste', 'Rosa Nude' ] }
      ]
    },
    createdDaysAgo: 5,
    updatedDaysAgo: 2
  },
  {
    id: 'prod-26',
    sku: 'SF-TER-026',
    name: 'Dezena de Bolso Nossa Senhora de Fátima em Madeira e Metal',
    slug: 'dezena-bolso-nossa-senhora-fatima',
    imageUrl: IMG.tercoMadeira,
    categorySlug: 'tercos',
    subCategorySlug: 'dezenas',
    tagIds: [ 'nossa-senhora-de-fatima' ],
    filterMaterial: 'Madeira',
    price: 27.9,
    stock: 40,
    status: 'draft',
    createdDaysAgo: 9,
    updatedDaysAgo: 5
  },
  {
    id: 'prod-27',
    sku: 'SF-BIB-027',
    name: 'Livro Tratado da Verdadeira Devoção à Santíssima Virgem — Luxo',
    slug: 'livro-tratado-da-verdadeira-devocao-capa-luxo',
    imageUrl: IMG.livros,
    categorySlug: 'biblias-e-livros',
    subCategorySlug: 'santos-e-biografias',
    tagIds: [ 'nossa-senhora-das-gracas' ],
    price: 49.9,
    originalPrice: 64.9,
    stock: 4,
    status: 'draft',
    createdDaysAgo: 22,
    updatedDaysAgo: 13
  },
  {
    id: 'prod-28',
    sku: 'SF-DEC-028',
    name: 'Quadro Sagrado Coração de Jesus em Moldura Dourada 40x50cm',
    slug: 'quadro-sagrado-coracao-moldura-dourada',
    imageUrl: IMG.ambiente,
    categorySlug: 'decoracao',
    subCategorySlug: 'quadros',
    tagIds: [ 'sagrado-coracao-de-jesus' ],
    filterMaterial: 'Madeira',
    price: 179.9,
    stock: 6,
    status: 'draft',
    variantSpec: {
      attributes: [
        { attributeId: 'acabamento', valueLabels: [ 'Moldura Dourada', 'Moldura Carvalho' ] }
      ]
    },
    createdDaysAgo: 40,
    updatedDaysAgo: 35
  },
  {
    id: 'prod-29',
    sku: 'SF-CAM-029',
    name: 'Camiseta Baby Look Nossa Senhora das Graças Off-White',
    slug: 'camiseta-baby-look-nossa-senhora-gracas',
    imageUrl: IMG.camiseta2,
    categorySlug: 'camisetas',
    subCategorySlug: 'nossa-senhora',
    tagIds: [ 'nossa-senhora-das-gracas' ],
    filterMaterial: 'Algodão',
    price: 74.9,
    stock: 0,
    status: 'draft',
    variantSpec: {
      attributes: [
        { attributeId: 'tamanho', valueLabels: [ 'P', 'M', 'G', 'GG' ] }
      ]
    },
    createdDaysAgo: 61,
    updatedDaysAgo: 52
  },
  {
    id: 'prod-30',
    sku: 'SF-VEL-030',
    name: 'Vela Litúrgica do Advento Conjunto com 4 Unidades Coloridas',
    slug: 'vela-liturgica-advento-conjunto-quatro-unidades',
    imageUrl: IMG.vela2,
    categorySlug: 'velas',
    subCategorySlug: 'velas-votivas',
    tagIds: [ 'advento', 'natal' ],
    filterMaterial: 'Cera Natural',
    price: 68.0,
    stock: 1,
    status: 'draft',
    createdDaysAgo: 74,
    updatedDaysAgo: 64
  },
  {
    id: 'prod-31',
    sku: 'SF-PRE-031',
    name: 'Chaveiro Medalha de São Bento em Couro Legítimo e Latão',
    slug: 'chaveiro-medalha-sao-bento-couro-latao',
    imageUrl: IMG.presente2,
    categorySlug: 'presentes',
    subCategorySlug: 'chaveiros',
    tagIds: [ 'sao-bento' ],
    filterMaterial: 'Couro Legítimo',
    price: 34.9,
    stock: 29,
    status: 'draft',
    variantSpec: {
      attributes: [
        { attributeId: 'cor', valueLabels: [ 'Couro Caramelo', 'Couro Tabaco' ] }
      ]
    },
    createdDaysAgo: 85,
    updatedDaysAgo: 78
  },
  {
    id: 'prod-32',
    sku: 'SF-IMG-032',
    name: 'Imagem São José Operário em Pó de Mármore 20cm (Edição Anterior)',
    slug: 'imagem-sao-jose-operario-po-de-marmore-20cm',
    imageUrl: IMG.escultura,
    categorySlug: 'imagens',
    subCategorySlug: 'santos-de-devocao',
    tagIds: [ 'sao-jose' ],
    filterMaterial: 'Pó de Mármore',
    price: 134.9,
    stock: 0,
    status: 'archived',
    createdDaysAgo: 180,
    updatedDaysAgo: 96
  },
  {
    id: 'prod-33',
    sku: 'SF-TER-033',
    name: 'Terço Infantil Colorido em Silicone Macio Anjinho da Guarda',
    slug: 'terco-infantil-silicone-anjinho-da-guarda',
    imageUrl: IMG.tercoCristal,
    categorySlug: 'tercos',
    subCategorySlug: 'tercos-infantis',
    tagIds: [ 'anjo-da-guarda', 'presente-de-batismo' ],
    filterMaterial: 'Silicone',
    price: 32.9,
    stock: 13,
    status: 'archived',
    variantSpec: {
      attributes: [
        { attributeId: 'cor', valueLabels: [ 'Azul Pastel', 'Rosa Claro' ] }
      ]
    },
    createdDaysAgo: 165,
    updatedDaysAgo: 108
  },
  {
    id: 'prod-34',
    sku: 'SF-BIB-034',
    name: 'Guia Catequético da Primeira Eucaristia — Edição 2024',
    slug: 'guia-catequetico-primeira-eucaristia-2024',
    imageUrl: IMG.livros,
    categorySlug: 'biblias-e-livros',
    subCategorySlug: 'catequese',
    tagIds: [ 'primeira-eucaristia' ],
    price: 38.9,
    stock: 3,
    status: 'archived',
    createdDaysAgo: 210,
    updatedDaysAgo: 120
  },
  {
    id: 'prod-35',
    sku: 'SF-CAM-035',
    name: 'Camiseta Evangelizadora Frases Bíblicas Salmo 23 Preta',
    slug: 'camiseta-frases-biblicas-salmo-23-preta',
    imageUrl: IMG.camiseta1,
    categorySlug: 'camisetas',
    subCategorySlug: 'frases-biblicas',
    filterMaterial: 'Algodão',
    price: 64.9,
    stock: 8,
    status: 'archived',
    variantSpec: {
      attributes: [
        { attributeId: 'tamanho', valueLabels: [ 'M', 'G', 'GG' ] }
      ]
    },
    createdDaysAgo: 195,
    updatedDaysAgo: 134
  },
  {
    id: 'prod-36',
    sku: 'SF-ACE-036',
    name: 'Corrente Veneziana Banhada a Ouro 18k 50cm para Medalhas',
    slug: 'corrente-veneziana-banho-ouro-50cm',
    imageUrl: IMG.acessorio2,
    categorySlug: 'acessorios',
    subCategorySlug: 'correntes',
    filterMaterial: 'Aço Inox',
    price: 84.9,
    stock: 21,
    status: 'archived',
    variantSpec: {
      attributes: [
        { attributeId: 'tamanho', valueLabels: [ '45 cm', '50 cm (Corrente)' ] }
      ]
    },
    createdDaysAgo: 240,
    updatedDaysAgo: 150
  }
];

export const getCategoryBySlug = ( slug: string ): AdminCategoryOption | undefined => {
  return adminCategories.find( ( category ) => category.slug === slug );
};

export const getSubCategoryBySlug = ( categorySlug: string, subCategorySlug: string ): AdminSubCategoryOption | undefined => {
  return getCategoryBySlug( categorySlug )?.subCategories.find( ( sub ) => sub.slug === subCategorySlug );
};

const distributeStockAcrossVariants = ( totalStock: number, count: number ): number[] => {
  if ( count <= 0 ) {
    return [];
  }

  const base = Math.floor( totalStock / count );
  let remainder = totalStock % count;

  return Array.from( { length: count }, () => {
    const extra = remainder > 0 ? 1 : 0;
    remainder -= extra;
    return base + extra;
  } );
};

const buildSeedVariants = (
  seed: MockProductSeed,
  attributeCatalog: CatalogAttribute[],
  defaultPriceCents: number,
  defaultCompareAtPriceCents?: number
): { variantAttributes: ProductAttributeAssignment[]; variants: ProductVariant[] } => {
  const firstEntry = seed.variantSpec?.attributes[ 0 ];
  if ( !firstEntry ) {
    return { variantAttributes: [], variants: [] };
  }

  const attribute = attributeCatalog.find( ( item ) => item.id === firstEntry.attributeId );
  if ( !attribute ) {
    return { variantAttributes: [], variants: [] };
  }

  const resolvedOptions = firstEntry.valueLabels.map( ( label ) => {
    const targetSlug = slugifyText( label );
    const matched = attribute.values.find( ( val ) => val.slug === targetSlug || val.label === label );
    return matched
      ? { id: matched.id, label: matched.label }
      : { id: `${ attribute.id }:${ targetSlug }`, label };
  } );

  const variantAttributes: ProductAttributeAssignment[] = [
    {
      attributeId: attribute.id,
      valueIds: resolvedOptions.map( ( item ) => item.id )
    }
  ];

  const stockAllocations = distributeStockAcrossVariants( seed.stock, resolvedOptions.length );
  const usedSkus = new Set<string>();

  const variants: ProductVariant[] = resolvedOptions.map( ( opt, index ) => {
    const suffix = toSkuSegment( opt.label, 5 );
    let candidateSku = `${ seed.sku }-${ suffix }`;
    let suffixCounter = 2;

    while ( usedSkus.has( candidateSku ) ) {
      candidateSku = `${ seed.sku }-${ suffix }-${ suffixCounter }`;
      suffixCounter += 1;
    }

    usedSkus.add( candidateSku );

    const customPrice = seed.variantSpec?.priceOverridesByIndex?.[ index ];
    const resolvedPrice = customPrice ?? defaultPriceCents;
    const resolvedCompareAt = defaultCompareAtPriceCents !== undefined && defaultCompareAtPriceCents > resolvedPrice
      ? defaultCompareAtPriceCents
      : null;

    return {
      id: `${ seed.id }-var-${ index + 1 }`,
      optionValueIds: { [ attribute.id ]: opt.id },
      optionSummary: opt.label,
      nameOverride: null,
      sku: candidateSku,
      priceCentsOverride: resolvedPrice,
      compareAtPriceCentsOverride: resolvedCompareAt,
      stock: stockAllocations[ index ] ?? 0,
      isActive: true
    };
  } );

  return { variantAttributes, variants };
};

const buildSeedDescriptions = ( seed: MockProductSeed, categoryLabel: string ): { shortDescription: string; longDescriptionHtml: string } => {
  const shortDescription = `${ seed.name }. Curadoria especial da Sagrada Família na categoria ${ categoryLabel }, com acabamento refinado e envio protegido.`;
  const longDescriptionHtml = '<p>Peça selecionada com cuidado pela curadoria da <strong>Sagrada Família</strong>, unindo beleza sacra, durabilidade e significado para abençoar o seu lar ou compor um presente especial.</p><h3>Destaques da peça</h3><ul><li>Acabamento artesanal conferido individualmente antes do envio;</li><li>Ideal para oratórios residenciais, momentos de oração e datas especiais;</li><li>Embalagem reforçada para chegar em perfeitas condições até você.</li></ul>';

  return { shortDescription, longDescriptionHtml };
};

export const createMockProducts = (): AdminProduct[] => {
  const baseMs = Date.now();
  const attributeCatalog = createInitialAttributes();
  const materialAttribute = attributeCatalog.find( ( attr ) => attr.id === 'material' );

  return MOCK_SEEDS.map( ( seed, index ) => {
    const category = getCategoryBySlug( seed.categorySlug );
    const priceCents = Math.round( seed.price * 100 );
    const compareAtPriceCents = seed.originalPrice !== undefined ? Math.round( seed.originalPrice * 100 ) : undefined;
    const { variantAttributes, variants } = buildSeedVariants( seed, attributeCatalog, priceCents, compareAtPriceCents );
    const hasVariants = variants.length > 0;
    const { shortDescription, longDescriptionHtml } = buildSeedDescriptions( seed, category?.label ?? seed.categorySlug );

    const categories: ProductCategoryAssignment[] = [
      {
        categorySlug: seed.categorySlug,
        subCategorySlugs: seed.subCategorySlug ? [ seed.subCategorySlug ] : [],
        isPrimary: true,
        primarySubCategorySlug: seed.subCategorySlug || undefined
      },
      ...( seed.secondaryCategories ?? [] ).map( ( secondary ) => ( {
        categorySlug: secondary.categorySlug,
        subCategorySlugs: [ ...secondary.subCategorySlugs ],
        isPrimary: false
      } ) )
    ];

    const images: ProductImageItem[] = [
      {
        id: `${ seed.id }-img-1`,
        url: seed.imageUrl,
        alt: seed.name,
        backgroundRemoved: false,
        variantId: null
      },
      ...( seed.extraImages ?? [] ).map( ( url, extraIndex ) => ( {
        id: `${ seed.id }-img-${ extraIndex + 2 }`,
        url,
        alt: `${ seed.name } — detalhe ${ extraIndex + 2 }`,
        backgroundRemoved: false,
        variantId: null
      } ) )
    ];

    const filterAttributes: ProductAttributeAssignment[] = [];
    if ( seed.filterMaterial && materialAttribute ) {
      const materialSlug = slugifyText( seed.filterMaterial );
      const matchedValue = materialAttribute.values.find( ( val ) => val.slug === materialSlug );
      if ( matchedValue ) {
        filterAttributes.push( {
          attributeId: materialAttribute.id,
          valueIds: [ matchedValue.id ]
        } );
      }
    }

    const effectiveStock = hasVariants
      ? variants.reduce( ( sum, variant ) => sum + ( variant.isActive ? variant.stock : 0 ), 0 )
      : seed.stock;

    return {
      id: seed.id,
      name: seed.name,
      slug: seed.slug,
      status: seed.status,
      sku: hasVariants ? undefined : seed.sku,
      shortDescription,
      longDescriptionHtml,
      priceCents,
      compareAtPriceCents,
      stock: effectiveStock,
      images,
      categories,
      tagIds: [ ...( seed.tagIds ?? [] ) ],
      filterAttributes,
      hasVariants,
      variantAttributes,
      variants,
      createdAt: daysAgoIso( seed.createdDaysAgo, baseMs, ( index * 47 ) % 600 ),
      updatedAt: daysAgoIso( seed.updatedDaysAgo, baseMs, ( index * 73 ) % 360 )
    };
  } );
};

export const cloneProductCollections = <T extends Pick<AdminProduct, 'images' | 'categories' | 'tagIds' | 'filterAttributes' | 'variantAttributes' | 'variants'>>(
  source: T
): Pick<AdminProduct, 'images' | 'categories' | 'tagIds' | 'filterAttributes' | 'variantAttributes' | 'variants'> => ( {
  images: source.images.map( ( img ) => ( { ...img } ) ),
  categories: source.categories.map( ( cat ) => ( {
    ...cat,
    subCategorySlugs: [ ...cat.subCategorySlugs ]
  } ) ),
  tagIds: [ ...source.tagIds ],
  filterAttributes: source.filterAttributes.map( ( attr ) => ( {
    ...attr,
    valueIds: [ ...attr.valueIds ]
  } ) ),
  variantAttributes: source.variantAttributes.map( ( attr ) => ( {
    ...attr,
    valueIds: [ ...attr.valueIds ]
  } ) ),
  variants: source.variants.map( ( variant ) => ( {
    ...variant,
    optionValueIds: { ...variant.optionValueIds }
  } ) )
} );

export const getStockStatus = ( stock: number ): StockStatus => {
  if ( stock <= 0 ) {
    return 'out_of_stock';
  }

  if ( stock <= LOW_STOCK_THRESHOLD ) {
    return 'low_stock';
  }

  return 'in_stock';
};

export const getDiscountPercentageCents = ( priceCents: number, compareAtPriceCents?: number ): number | null => {
  if ( compareAtPriceCents === undefined || compareAtPriceCents <= priceCents || priceCents <= 0 ) {
    return null;
  }

  return Math.round( ( ( compareAtPriceCents - priceCents ) / compareAtPriceCents ) * 100 );
};

export const getPixPriceCents = ( priceCents: number ): number => {
  return Math.round( priceCents * ( 1 - PIX_DISCOUNT_RATE ) );
};

export const getPrimaryCategoryAssignment = ( product: Pick<AdminProduct, 'categories'> ): ProductCategoryAssignment | undefined => {
  return product.categories.find( ( item ) => item.isPrimary ) ?? product.categories[ 0 ];
};

export const getPrimaryCategoryLabels = ( product: Pick<AdminProduct, 'categories'> ): {
  categorySlug: string;
  categoryLabel: string;
  subCategorySlug: string;
  subCategoryLabel: string;
  primaryDisplayLabel: string;
  extraCategoryCount: number;
  allCategoryLabels: string[];
} => {
  const primary = getPrimaryCategoryAssignment( product );
  const category = primary ? getCategoryBySlug( primary.categorySlug ) : undefined;
  const primarySubSlug = primary?.primarySubCategorySlug ?? '';
  const subCategory = primary && primarySubSlug ? getSubCategoryBySlug( primary.categorySlug, primarySubSlug ) : undefined;

  const fallbackSubLabels = primary && !subCategory && primary.subCategorySlugs.length > 0
    ? primary.subCategorySlugs.map( ( slug ) => getSubCategoryBySlug( primary.categorySlug, slug )?.label ?? slug )
    : [];

  const categoryLabel = category?.label ?? ( primary?.categorySlug || 'Sem categoria' );
  const subCategoryLabel = subCategory?.label
    ?? ( fallbackSubLabels.length > 0 ? fallbackSubLabels.join( ', ' ) : ( primary ? 'Categoria pai (principal)' : 'Sem subcategoria' ) );
  const primaryDisplayLabel = subCategory ? `${ categoryLabel } › ${ subCategory.label }` : categoryLabel;

  const allCategoryLabels = product.categories.map( ( assignment ) => {
    const catLabel = getCategoryBySlug( assignment.categorySlug )?.label ?? assignment.categorySlug;
    if ( assignment.subCategorySlugs.length === 0 ) {
      return catLabel;
    }

    const subLabels = assignment.subCategorySlugs.map( ( subSlug ) => (
      getSubCategoryBySlug( assignment.categorySlug, subSlug )?.label ?? subSlug
    ) );
    return `${ catLabel } (${ subLabels.join( ', ' ) })`;
  } );

  return {
    categorySlug: primary?.categorySlug ?? '',
    categoryLabel,
    subCategorySlug: primarySubSlug,
    subCategoryLabel,
    primaryDisplayLabel,
    extraCategoryCount: Math.max( 0, product.categories.length - 1 ),
    allCategoryLabels
  };
};

export const getCoverImageUrl = ( product: Pick<AdminProduct, 'images'> ): string => {
  const sharedCover = product.images.find( ( img ) => img.variantId === null );
  return sharedCover?.url ?? product.images[ 0 ]?.url ?? '';
};

export const getVariantDisplayName = ( productName: string, variant: Pick<ProductVariant, 'nameOverride' | 'optionSummary'> ): string => {
  const custom = variant.nameOverride?.trim();
  if ( custom ) {
    return custom;
  }

  const baseName = productName.trim() || 'Produto sem nome';
  return variant.optionSummary ? `${ baseName } - ${ variant.optionSummary }` : baseName;
};

export const getVariantGalleryImages = ( images: ProductImageItem[], variantId: string ): ProductImageItem[] => {
  const variantExtras = images.filter( ( img ) => img.variantId === variantId );
  const sharedImages = images.filter( ( img ) => img.variantId === null );
  return [ ...variantExtras, ...sharedImages ];
};

export const getEffectiveProductStock = ( product: Pick<AdminProduct, 'hasVariants' | 'variants' | 'stock'> ): number => {
  if ( !product.hasVariants ) {
    return Math.max( 0, Math.round( product.stock ) );
  }

  return product.variants.reduce( ( total, variant ) => {
    return total + ( variant.isActive ? Math.max( 0, Math.round( variant.stock ) ) : 0 );
  }, 0 );
};

export const getEffectivePriceRangeCents = ( product: {
  hasVariants: boolean;
  variants: ProductVariant[];
  priceCents: number | null;
} ): {
  minCents: number;
  maxCents: number;
  hasRange: boolean;
} => {
  if ( !product.hasVariants ) {
    const simplePrice = product.priceCents ?? 0;
    return {
      minCents: simplePrice,
      maxCents: simplePrice,
      hasRange: false
    };
  }

  const activeVariants = product.variants.filter( ( item ) => item.isActive );
  const pool = activeVariants.length > 0 ? activeVariants : product.variants;
  const validPrices = pool
    .map( ( item ) => item.priceCentsOverride )
    .filter( ( price ): price is number => price !== null && price > 0 );

  if ( validPrices.length === 0 ) {
    const fallbackPrice = product.priceCents ?? 0;
    return {
      minCents: fallbackPrice,
      maxCents: fallbackPrice,
      hasRange: false
    };
  }

  const minCents = Math.min( ...validPrices );
  const maxCents = Math.max( ...validPrices );

  return {
    minCents,
    maxCents,
    hasRange: minCents !== maxCents
  };
};

export const resolveLowestVariantPricing = ( variants: ProductVariant[] ): {
  priceCents: number;
  compareAtPriceCents?: number;
} => {
  const activePool = variants.filter( ( variant ) => variant.isActive );
  const pool = activePool.length > 0 ? activePool : variants;
  const priced = pool
    .filter( ( variant ) => variant.priceCentsOverride !== null && variant.priceCentsOverride > 0 )
    .sort( ( a, b ) => ( a.priceCentsOverride ?? 0 ) - ( b.priceCentsOverride ?? 0 ) );

  const lowest = priced[ 0 ];
  if ( !lowest || lowest.priceCentsOverride === null ) {
    return { priceCents: 0, compareAtPriceCents: undefined };
  }

  const compareAtPriceCents = lowest.compareAtPriceCentsOverride != null && lowest.compareAtPriceCentsOverride > lowest.priceCentsOverride
    ? lowest.compareAtPriceCentsOverride
    : undefined;

  return {
    priceCents: lowest.priceCentsOverride,
    compareAtPriceCents
  };
};

export const getProductAllSkus = ( product: Pick<AdminProduct, 'hasVariants' | 'sku' | 'variants'> ): string[] => {
  if ( !product.hasVariants ) {
    return product.sku ? [ product.sku ] : [];
  }

  return product.variants
    .map( ( variant ) => variant.sku )
    .filter( ( sku ) => sku.trim().length > 0 );
};

const currencyFormatter = new Intl.NumberFormat( 'pt-BR', {
  style: 'currency',
  currency: 'BRL'
} );

const shortDateFormatter = new Intl.DateTimeFormat( 'pt-BR', {
  day: '2-digit',
  month: 'short',
  year: 'numeric'
} );

const dateTimeFormatter = new Intl.DateTimeFormat( 'pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit'
} );

const timeFormatter = new Intl.DateTimeFormat( 'pt-BR', {
  hour: '2-digit',
  minute: '2-digit'
} );

const getLocalDayStartMs = ( date: Date ): number => {
  return new Date( date.getFullYear(), date.getMonth(), date.getDate() ).getTime();
};

export const formatCurrencyCents = ( cents: number ): string => {
  return currencyFormatter.format( cents / 100 );
};

export const formatShortDate = ( isoDate: string ): string => {
  return shortDateFormatter.format( new Date( isoDate ) );
};

export const formatDateTime = ( isoDate: string ): string => {
  return dateTimeFormatter.format( new Date( isoDate ) );
};

export const formatTime = ( isoDate: string ): string => {
  return timeFormatter.format( new Date( isoDate ) );
};

export const formatRelativeTimespan = ( isoDate: string ): string => {
  const todayStart = getLocalDayStartMs( new Date() );
  const targetStart = getLocalDayStartMs( new Date( isoDate ) );
  const diffDays = Math.max( 0, Math.round( ( todayStart - targetStart ) / DAY_MS ) );

  if ( diffDays === 0 ) {
    return 'hoje';
  }

  if ( diffDays === 1 ) {
    return 'ontem';
  }

  if ( diffDays < 30 ) {
    return `há ${ diffDays } dias`;
  }

  const diffMonths = Math.floor( diffDays / 30 );

  if ( diffMonths === 1 ) {
    return 'há 1 mês';
  }

  if ( diffMonths < 12 ) {
    return `há ${ diffMonths } meses`;
  }

  const diffYears = Math.floor( diffDays / 365 );

  return diffYears <= 1 ? 'há 1 ano' : `há ${ diffYears } anos`;
};

export const getProductStatusMeta = ( status: ProductStatus ): ProductStatusMeta => {
  return PRODUCT_STATUS_META[ status ];
};

export const getStockStatusMeta = ( stock: number ): StockStatusMeta => {
  return STOCK_STATUS_META[ getStockStatus( stock ) ];
};
