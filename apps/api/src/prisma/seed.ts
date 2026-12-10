import { PasswordService } from '../auth/password.service.js';
import { computeEffectiveProductStock, resolveLowestVariantPricing } from '../products/products.helpers.js';
import { db } from './db.js';

interface SeedSubCategory {
  slug: string;
  name: string;
}

interface SeedCategory {
  slug: string;
  name: string;
  eyebrow: string;
  description: string;
  subCategories: SeedSubCategory[];
}

interface SeedTag {
  slug: string;
  name: string;
  group: 'devotion' | 'sacrament' | 'seasonal';
  aliases?: string[];
}

interface SeedAttribute {
  slug: string;
  name: string;
  type: 'options' | 'free_text' | 'numeric' | 'boolean';
  values: string[];
  unit: string | null;
  isFilterable: boolean;
}

interface SeedProductVariant {
  sku: string;
  name: string | null;
  priceCents: number;
  compareAtPriceCents: number | null;
  stock: number | null;
  isActive: boolean;
  attributes: { attributeSlug: string; textValue: string }[];
}

interface SeedProductImage {
  url: string;
  alt: string;
  variantSku?: string;
}

interface SeedProductCategoryLink {
  categorySlug: string;
  subCategorySlugs: string[];
  isPrimary: boolean;
  primarySubCategorySlug?: string;
}

interface SeedProductAttributeLink {
  attributeSlug: string;
  textValues?: string[];
  numericValue?: number;
}

interface SeedProduct {
  slug: string;
  name: string;
  status: 'active' | 'draft' | 'archived';
  sku: string | null;
  shortDescription: string;
  longDescriptionHtml: string;
  seoTitle?: string;
  seoDescription?: string;
  priceCents: number;
  compareAtPriceCents: number | null;
  stock: number | null;
  images: SeedProductImage[];
  categories: SeedProductCategoryLink[];
  tagSlugs: string[];
  attributes: SeedProductAttributeLink[];
  variants?: SeedProductVariant[];
}

const CATEGORY_SEEDS: SeedCategory[] = [
  {
    slug: 'imagens',
    name: 'Imagens',
    eyebrow: 'Arte Sacra & Escultura',
    description: 'Esculturas selecionadas com reverência e acabamento artesanal para abençoar o seu oratório e fortalecer a oração em família.',
    subCategories: [
      { slug: 'presepios', name: 'Presépios' },
      { slug: 'sagrada-familia', name: 'Sagrada Família' },
      { slug: 'nossa-senhora', name: 'Nossa Senhora' },
      { slug: 'santos-de-devocao', name: 'Santos de Devoção' },
      { slug: 'anjos', name: 'Anjos' }
    ]
  },
  {
    slug: 'tercos',
    name: 'Terços',
    eyebrow: 'Oração Diária',
    description: 'Terços, rosários e dezenas em madeira nobre, cristal lapidado, pérola e hematita para acompanhar cada mistério com devoção.',
    subCategories: [
      { slug: 'tercos-tradicionais', name: 'Terços Tradicionais' },
      { slug: 'tercos-de-pulso', name: 'Terços de Pulso' },
      { slug: 'rosarios', name: 'Rosários' },
      { slug: 'dezenas', name: 'Dezenas' },
      { slug: 'tercos-infantis', name: 'Terços Infantis' }
    ]
  },
  {
    slug: 'biblias-e-livros',
    name: 'Bíblias & Livros',
    eyebrow: 'Palavra & Formação',
    description: 'Edições da Sagrada Escritura e obras de espiritualidade católica selecionadas para nutrir a fé no lar e na catequese.',
    subCategories: [
      { slug: 'espiritualidade', name: 'Espiritualidade' },
      { slug: 'familia-e-casais', name: 'Família e Casais' },
      { slug: 'santos-e-biografias', name: 'Santos e Biografias' },
      { slug: 'catequese', name: 'Catequese' },
      { slug: 'oracoes-e-novenas', name: 'Orações e Novenas' }
    ]
  },
  {
    slug: 'decoracao',
    name: 'Decoração',
    eyebrow: 'Igreja Doméstica',
    description: 'Crucifixos, capelinhas, mandalas e adornos devocionais que transformam cada ambiente da casa em um refúgio de paz.',
    subCategories: [
      { slug: 'enfeites-de-porta', name: 'Enfeites de Porta' },
      { slug: 'mandalas', name: 'Mandalas' },
      { slug: 'crucifixos-de-parede', name: 'Crucifixos de Parede' },
      { slug: 'capelinhas', name: 'Capelinhas' },
      { slug: 'quadros', name: 'Quadros' }
    ]
  },
  {
    slug: 'camisetas',
    name: 'Camisetas',
    eyebrow: 'Moda Católica',
    description: 'Peças em algodão confortável com estampas evangelizadoras inspiradas na Sagrada Família, em Nossa Senhora e nos santos.',
    subCategories: [
      { slug: 'santissima-trindade', name: 'Santíssima Trindade' },
      { slug: 'nossa-senhora', name: 'Nossa Senhora' },
      { slug: 'santos', name: 'Santos' },
      { slug: 'frases-biblicas', name: 'Frases Bíblicas' }
    ]
  },
  {
    slug: 'acessorios',
    name: 'Acessórios',
    eyebrow: 'Sinais de Fé',
    description: 'Medalhas, escapulários, pulseiras e pequenos lembretes cotidianos da proteção de Deus para usar e presentear.',
    subCategories: [
      { slug: 'pulseiras', name: 'Pulseiras' },
      { slug: 'escapularios', name: 'Escapulários de Porta e Pessoal' },
      { slug: 'medalhas', name: 'Medalhas' },
      { slug: 'correntes', name: 'Correntes' }
    ]
  },
  {
    slug: 'velas',
    name: 'Velas',
    eyebrow: 'Luz & Oração',
    description: 'Velas votivas, perfumadas e sacramentais preparadas para iluminar momentos de prece, vigília e celebrações especiais.',
    subCategories: [
      { slug: 'velas-de-7-dias', name: 'Velas de 7 Dias' },
      { slug: 'velas-votivas', name: 'Velas Votivas (Palito)' },
      { slug: 'velas-perfumadas', name: 'Velas Perfumadas' }
    ]
  },
  {
    slug: 'presentes',
    name: 'Presentes',
    eyebrow: 'Lembranças & Kits',
    description: 'Presentes com significado eterno e conjuntos especiais prontos para celebrar Batismo, Primeira Eucaristia e Matrimônio.',
    subCategories: [
      { slug: 'canecas', name: 'Canecas' },
      { slug: 'chaveiros', name: 'Chaveiros' },
      { slug: 'marcadores-de-pagina', name: 'Marcadores de Página' }
    ]
  }
];

const TAG_SEEDS: SeedTag[] = [
  // Devotions
  { slug: 'sagrada-familia', name: 'Sagrada Família', group: 'devotion' },
  { slug: 'espirito-santo', name: 'Espírito Santo', group: 'devotion', aliases: [ 'Divino Espírito Santo' ] },
  { slug: 'jesus-misericordioso', name: 'Jesus Misericordioso', group: 'devotion' },
  { slug: 'sagrado-coracao-de-jesus', name: 'Sagrado Coração de Jesus', group: 'devotion' },
  { slug: 'cristo-redentor', name: 'Cristo Redentor', group: 'devotion' },
  { slug: 'n-sra-aparecida', name: 'N. Sra. Aparecida', group: 'devotion' },
  { slug: 'n-sra-das-gracas', name: 'N. Sra. das Graças', group: 'devotion', aliases: [ 'Medalha Milagrosa' ] },
  { slug: 'n-sra-de-fatima', name: 'N. Sra. de Fátima', group: 'devotion' },
  { slug: 'n-sra-de-guadalupe', name: 'N. Sra. de Guadalupe', group: 'devotion' },
  { slug: 'n-sra-desatadora-dos-nos', name: 'N. Sra. Desatadora dos Nós', group: 'devotion' },
  { slug: 'n-sra-do-carmo', name: 'N. Sra. do Carmo', group: 'devotion' },
  { slug: 'n-sra-de-nazare', name: 'N. Sra. de Nazaré', group: 'devotion' },
  { slug: 'n-sra-de-lourdes', name: 'N. Sra. de Lourdes', group: 'devotion' },
  { slug: 'n-sra-do-perpetuo-socorro', name: 'N. Sra. do Perpétuo Socorro', group: 'devotion' },
  { slug: 'sao-miguel-arcanjo', name: 'São Miguel Arcanjo', group: 'devotion' },
  { slug: 'sao-bento', name: 'São Bento', group: 'devotion' },
  { slug: 'sao-jose', name: 'São José', group: 'devotion' },
  { slug: 'santo-antonio', name: 'Santo Antônio', group: 'devotion' },
  { slug: 'santa-teresinha', name: 'Santa Teresinha', group: 'devotion' },
  { slug: 'sao-francisco-de-assis', name: 'São Francisco de Assis', group: 'devotion' },
  { slug: 'sao-judas-tadeu', name: 'São Judas Tadeu', group: 'devotion' },
  { slug: 'santa-rita-de-cassia', name: 'Santa Rita de Cássia', group: 'devotion' },
  { slug: 'sao-padre-pio', name: 'São Padre Pio', group: 'devotion', aliases: [ 'Padre Pio', 'São Pio de Pietrelcina' ] },
  { slug: 'sao-gabriel-e-sao-rafael', name: 'São Gabriel e São Rafael', group: 'devotion' },
  { slug: 'anjo-da-guarda', name: 'Anjo da Guarda', group: 'devotion' },
  { slug: 'sao-damiao', name: 'São Damião', group: 'devotion', aliases: [ 'Cruz de São Damião' ] },

  // Sacraments
  { slug: 'batismo', name: 'Batismo', group: 'sacrament', aliases: [ 'Batizado' ] },
  { slug: 'primeira-eucaristia', name: 'Primeira Eucaristia', group: 'sacrament', aliases: [ 'Primeira Comunhão' ] },
  { slug: 'casamento', name: 'Casamento', group: 'sacrament', aliases: [ 'Matrimônio', 'Noivos' ] },

  // Seasonal
  { slug: 'natal', name: 'Natal', group: 'seasonal', aliases: [ 'Presépio' ] },
  { slug: 'pascoa', name: 'Páscoa', group: 'seasonal', aliases: [ 'Semana Santa', 'Ressurreição' ] },
  { slug: 'quaresma', name: 'Quaresma', group: 'seasonal', aliases: [ 'Via Sacra' ] },
  { slug: 'advento', name: 'Advento', group: 'seasonal' },
  { slug: 'dia-das-maes', name: 'Dia das Mães', group: 'seasonal' }
];

const ATTRIBUTE_SEEDS: SeedAttribute[] = [
  {
    slug: 'material',
    name: 'Material',
    type: 'options',
    values: [
      'Resina',
      'Gesso',
      'Madeira',
      'Pó de Mármore',
      'Cristal',
      'Pérola',
      'Hematita',
      'Aço Inox',
      'Porcelana',
      'Algodão',
      'Cera Natural',
      'Couro Legítimo',
      'Silicone'
    ],
    unit: null,
    isFilterable: true
  },
  {
    slug: 'tamanho',
    name: 'Tamanho',
    type: 'options',
    values: [ 'P', 'M', 'G', 'GG' ],
    unit: null,
    isFilterable: true
  },
  {
    slug: 'acabamento',
    name: 'Acabamento',
    type: 'options',
    values: [
      'Pintura Clássica',
      'Ouro Envelhecido',
      'Marfim Sacro',
      'Policromia Artesanal',
      'Filetes em Ouro',
      'Acabamento Perolado',
      'Branco Provençal',
      'Dourado Antigo',
      'Moldura Dourada',
      'Moldura Carvalho',
      'Imbuia Escura',
      'Nogueira Clara',
      'Pérola Branca',
      'Cristal Champagne'
    ],
    unit: null,
    isFilterable: true
  },
  {
    slug: 'cor',
    name: 'Cor',
    type: 'options',
    values: [
      'Azul Celeste',
      'Rosa Nude',
      'Azul Pastel',
      'Rosa Claro',
      'Marrom Café',
      'Off-White',
      'Bordô Litúrgico',
      'Preto',
      'Couro Caramelo',
      'Couro Tabaco'
    ],
    unit: null,
    isFilterable: true
  },
  {
    slug: 'aroma',
    name: 'Aroma',
    type: 'options',
    values: [ 'Mirra & Incenso', 'Lavanda Suave', 'Sem Perfume' ],
    unit: null,
    isFilterable: true
  },
  {
    slug: 'kit',
    name: 'Kit / Embalagem',
    type: 'options',
    values: [ 'Unitário', 'Kit 10 un.', 'Kit 20 un.', 'Kit 30 un.' ],
    unit: null,
    isFilterable: true
  },
  {
    slug: 'altura',
    name: 'Altura',
    type: 'numeric',
    values: [],
    unit: 'cm',
    isFilterable: true
  },
  {
    slug: 'peso',
    name: 'Peso',
    type: 'numeric',
    values: [],
    unit: 'g',
    isFilterable: false
  }
];

const SEED_IMAGES = {
  resinaClassica: 'https://images.unsplash.com/photo-1559005446-facbaebc2537?auto=format&fit=crop&w=800&q=80',
  natal: 'https://images.unsplash.com/photo-1512389142860-9c449e58a543?auto=format&fit=crop&w=800&q=80',
  escultura: 'https://images.unsplash.com/photo-1564965176772-f7ad1035e947?auto=format&fit=crop&w=800&q=80',
  biblia: 'https://images.unsplash.com/photo-1504052434569-70ad5836ab65?auto=format&fit=crop&w=800&q=80',
  livros: 'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?auto=format&fit=crop&w=800&q=80',
  parede: 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=800&q=80',
  ambiente: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=800&q=80',
  camiseta1: 'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?auto=format&fit=crop&w=800&q=80',
  acessorio1: 'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=800&q=80',
  vela1: 'https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=800&q=80',
  presente1: 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=800&q=80',
  presente2: 'https://images.unsplash.com/photo-1513201099705-a9746e1e201f?auto=format&fit=crop&w=800&q=80'
};

const DEFAULT_LONG_DESC_HTML = '<p>Peça selecionada com cuidado pela curadoria da <strong>Sagrada Família</strong>, unindo beleza sacra, durabilidade e significado para abençoar o seu lar ou compor um presente especial.</p><ul><li>Acabamento artesanal conferido individualmente;</li><li>Embalagem reforçada para envio protegido.</li></ul>';

const PRODUCT_SEEDS: SeedProduct[] = [
  // 1. Simple · Active · On Sale · In Stock · Multi-category + Tags + Attributes
  {
    slug: 'imagem-nossa-senhora-aparecida-resina-25cm',
    name: 'Imagem Nossa Senhora Aparecida Manto Azul em Resina 25cm',
    status: 'active',
    sku: 'SF-IMG-004',
    shortDescription: 'Escultura devocional de Nossa Senhora Aparecida em resina importada com acabamento clássico.',
    longDescriptionHtml: DEFAULT_LONG_DESC_HTML,
    priceCents: 13990,
    compareAtPriceCents: 17990,
    stock: 15,
    images: [
      { url: SEED_IMAGES.natal, alt: 'Imagem Nossa Senhora Aparecida 25cm' },
      { url: SEED_IMAGES.ambiente, alt: 'Imagem Nossa Senhora Aparecida em oratório' }
    ],
    categories: [
      { categorySlug: 'imagens', subCategorySlugs: [ 'nossa-senhora' ], isPrimary: true, primarySubCategorySlug: 'nossa-senhora' },
      { categorySlug: 'decoracao', subCategorySlugs: [ 'capelinhas' ], isPrimary: false }
    ],
    tagSlugs: [ 'n-sra-aparecida', 'dia-das-maes' ],
    attributes: [
      { attributeSlug: 'material', textValues: [ 'Resina' ] },
      { attributeSlug: 'altura', numericValue: 25 }
    ]
  },
  // 2. Simple · Active · Low Stock (3) · No Promo
  {
    slug: 'crucifixo-de-parede-sao-damiao',
    name: 'Crucifixo de Parede São Damião em Madeira Maciça 35cm',
    status: 'active',
    sku: 'SF-DEC-006',
    shortDescription: 'Cruz de São Damião em madeira nobre para sala ou oratório doméstico.',
    longDescriptionHtml: DEFAULT_LONG_DESC_HTML,
    priceCents: 12990,
    compareAtPriceCents: null,
    stock: 3,
    images: [
      { url: SEED_IMAGES.parede, alt: 'Crucifixo de Parede São Damião' }
    ],
    categories: [
      { categorySlug: 'decoracao', subCategorySlugs: [ 'crucifixos-de-parede' ], isPrimary: true, primarySubCategorySlug: 'crucifixos-de-parede' }
    ],
    tagSlugs: [ 'sao-damiao' ],
    attributes: [
      { attributeSlug: 'material', textValues: [ 'Madeira' ] },
      { attributeSlug: 'altura', numericValue: 35 }
    ]
  },
  // 3. Simple · Active · Out of Stock (0) · On Sale
  {
    slug: 'biblia-de-jerusalem-capa-luxo-ziper',
    name: 'Bíblia de Jerusalém Edição Especial Capa Sintética com Zíper',
    status: 'active',
    sku: 'SF-BIB-013',
    shortDescription: 'Edição completa da Bíblia de Jerusalém com zíper protetor e notas de rodapé.',
    longDescriptionHtml: DEFAULT_LONG_DESC_HTML,
    priceCents: 14990,
    compareAtPriceCents: 18990,
    stock: 0,
    images: [
      { url: SEED_IMAGES.biblia, alt: 'Bíblia de Jerusalém Capa Luxo' }
    ],
    categories: [
      { categorySlug: 'biblias-e-livros', subCategorySlugs: [ 'espiritualidade' ], isPrimary: true, primarySubCategorySlug: 'espiritualidade' }
    ],
    tagSlugs: [ 'primeira-eucaristia' ],
    attributes: []
  },
  // 4. Simple · Active · Untracked Stock (null) · Parent-only Category (no primary subcategory)
  {
    slug: 'caneca-porcelana-santa-teresinha-chuva-de-rosas',
    name: 'Caneca de Porcelana Santa Teresinha Chuva de Rosas 325ml',
    status: 'active',
    sku: 'SF-PRE-018',
    shortDescription: 'Caneca devocional em porcelana branca com ilustração exclusiva de Santa Teresinha.',
    longDescriptionHtml: DEFAULT_LONG_DESC_HTML,
    priceCents: 3990,
    compareAtPriceCents: null,
    stock: null,
    images: [
      { url: SEED_IMAGES.presente1, alt: 'Caneca de Porcelana Santa Teresinha' }
    ],
    categories: [
      { categorySlug: 'presentes', subCategorySlugs: [], isPrimary: true }
    ],
    tagSlugs: [ 'santa-teresinha', 'dia-das-maes' ],
    attributes: [
      { attributeSlug: 'material', textValues: [ 'Porcelana' ] }
    ]
  },
  // 5. Variants (3 acabamentos, distinct prices -> price range, 1 inactive variant) · Active · On Sale · Multi-category
  {
    slug: 'imagem-sagrada-familia-resina-30cm',
    name: 'Imagem Sagrada Família em Resina Importada 30cm',
    status: 'active',
    sku: null,
    shortDescription: 'Peça central para o lar cristão com acabamento artesanal em três variações clássicas.',
    longDescriptionHtml: DEFAULT_LONG_DESC_HTML,
    priceCents: 18990,
    compareAtPriceCents: 23990,
    stock: 18,
    images: [
      { url: SEED_IMAGES.resinaClassica, alt: 'Imagem Sagrada Família 30cm' },
      { url: SEED_IMAGES.escultura, alt: 'Detalhe da escultura Sagrada Família' },
      { url: SEED_IMAGES.ambiente, alt: 'Sagrada Família em mesa de oração', variantSku: 'SF-IMG-001-OUROE' }
    ],
    categories: [
      { categorySlug: 'imagens', subCategorySlugs: [ 'sagrada-familia' ], isPrimary: true, primarySubCategorySlug: 'sagrada-familia' },
      { categorySlug: 'decoracao', subCategorySlugs: [], isPrimary: false }
    ],
    tagSlugs: [ 'sagrada-familia', 'casamento' ],
    attributes: [
      { attributeSlug: 'material', textValues: [ 'Resina' ] },
      { attributeSlug: 'altura', numericValue: 30 }
    ],
    variants: [
      {
        sku: 'SF-IMG-001-PINTU',
        name: null,
        priceCents: 18990,
        compareAtPriceCents: 23990,
        stock: 10,
        isActive: true,
        attributes: [ { attributeSlug: 'acabamento', textValue: 'Pintura Clássica' } ]
      },
      {
        sku: 'SF-IMG-001-OUROE',
        name: null,
        priceCents: 21990,
        compareAtPriceCents: 25990,
        stock: 8,
        isActive: true,
        attributes: [ { attributeSlug: 'acabamento', textValue: 'Ouro Envelhecido' } ]
      },
      {
        sku: 'SF-IMG-001-MARFI',
        name: null,
        priceCents: 19990,
        compareAtPriceCents: null,
        stock: 4,
        isActive: false,
        attributes: [ { attributeSlug: 'acabamento', textValue: 'Marfim Sacro' } ]
      }
    ]
  },
  // 6. Variants (2 cores x 3 tamanhos = 6 variants) · Active · In Stock
  {
    slug: 'camiseta-catolica-medalha-sao-bento-algodao',
    name: 'Camiseta Católica Medalha de São Bento 100% Algodão',
    status: 'active',
    sku: null,
    shortDescription: 'Camiseta em malha macia com estampa exclusiva da Medalha de São Bento.',
    longDescriptionHtml: DEFAULT_LONG_DESC_HTML,
    priceCents: 6990,
    compareAtPriceCents: null,
    stock: 27,
    images: [
      { url: SEED_IMAGES.camiseta1, alt: 'Camiseta Católica São Bento' }
    ],
    categories: [
      { categorySlug: 'camisetas', subCategorySlugs: [ 'santos' ], isPrimary: true, primarySubCategorySlug: 'santos' }
    ],
    tagSlugs: [ 'sao-bento' ],
    attributes: [
      { attributeSlug: 'material', textValues: [ 'Algodão' ] }
    ],
    variants: [
      { sku: 'SF-CAM-015-MC-P', name: null, priceCents: 6990, compareAtPriceCents: null, stock: 5, isActive: true, attributes: [ { attributeSlug: 'cor', textValue: 'Marrom Café' }, { attributeSlug: 'tamanho', textValue: 'P' } ] },
      { sku: 'SF-CAM-015-MC-M', name: null, priceCents: 6990, compareAtPriceCents: null, stock: 6, isActive: true, attributes: [ { attributeSlug: 'cor', textValue: 'Marrom Café' }, { attributeSlug: 'tamanho', textValue: 'M' } ] },
      { sku: 'SF-CAM-015-MC-G', name: null, priceCents: 6990, compareAtPriceCents: null, stock: 4, isActive: true, attributes: [ { attributeSlug: 'cor', textValue: 'Marrom Café' }, { attributeSlug: 'tamanho', textValue: 'G' } ] },
      { sku: 'SF-CAM-015-OW-P', name: null, priceCents: 6990, compareAtPriceCents: null, stock: 4, isActive: true, attributes: [ { attributeSlug: 'cor', textValue: 'Off-White' }, { attributeSlug: 'tamanho', textValue: 'P' } ] },
      { sku: 'SF-CAM-015-OW-M', name: null, priceCents: 6990, compareAtPriceCents: null, stock: 5, isActive: true, attributes: [ { attributeSlug: 'cor', textValue: 'Off-White' }, { attributeSlug: 'tamanho', textValue: 'M' } ] },
      { sku: 'SF-CAM-015-OW-G', name: null, priceCents: 6990, compareAtPriceCents: null, stock: 3, isActive: true, attributes: [ { attributeSlug: 'cor', textValue: 'Off-White' }, { attributeSlug: 'tamanho', textValue: 'G' } ] }
    ]
  },
  // 7. Variants (3 aromas) · Active · Untracked Stock (null) · On Sale
  {
    slug: 'vela-votiva-perfumada-sete-dias',
    name: 'Vela Votiva Perfumada de 7 Dias Sagrada Família no Copo',
    status: 'active',
    sku: null,
    shortDescription: 'Vela votiva em cera natural com queima limpa e três opções aromáticas.',
    longDescriptionHtml: DEFAULT_LONG_DESC_HTML,
    priceCents: 2990,
    compareAtPriceCents: 3690,
    stock: null,
    images: [
      { url: SEED_IMAGES.vela1, alt: 'Vela Votiva de 7 Dias Sagrada Família' }
    ],
    categories: [
      { categorySlug: 'velas', subCategorySlugs: [ 'velas-de-7-dias' ], isPrimary: true, primarySubCategorySlug: 'velas-de-7-dias' }
    ],
    tagSlugs: [ 'sagrada-familia' ],
    attributes: [
      { attributeSlug: 'material', textValues: [ 'Cera Natural' ] }
    ],
    variants: [
      { sku: 'SF-VEL-005-MIRRA', name: null, priceCents: 2990, compareAtPriceCents: 3690, stock: null, isActive: true, attributes: [ { attributeSlug: 'aroma', textValue: 'Mirra & Incenso' } ] },
      { sku: 'SF-VEL-005-LAVAN', name: null, priceCents: 2990, compareAtPriceCents: 3690, stock: null, isActive: true, attributes: [ { attributeSlug: 'aroma', textValue: 'Lavanda Suave' } ] },
      { sku: 'SF-VEL-005-SEMP', name: null, priceCents: 2790, compareAtPriceCents: 3490, stock: null, isActive: true, attributes: [ { attributeSlug: 'aroma', textValue: 'Sem Perfume' } ] }
    ]
  },
  // 8. Variants (2 tamanhos) · Active · Low Stock (sum = 4)
  {
    slug: 'pulseira-nossa-senhora-das-gracas-banho-ouro',
    name: 'Pulseira Medalha Milagrosa com Pérolas e Banho de Ouro 18k',
    status: 'active',
    sku: null,
    shortDescription: 'Pulseira delicada em pérolas sintéticas com medalha de Nossa Senhora das Graças.',
    longDescriptionHtml: DEFAULT_LONG_DESC_HTML,
    priceCents: 6990,
    compareAtPriceCents: null,
    stock: 4,
    images: [
      { url: SEED_IMAGES.acessorio1, alt: 'Pulseira Medalha Milagrosa com Pérolas' }
    ],
    categories: [
      { categorySlug: 'acessorios', subCategorySlugs: [ 'pulseiras' ], isPrimary: true, primarySubCategorySlug: 'pulseiras' }
    ],
    tagSlugs: [ 'n-sra-das-gracas', 'dia-das-maes' ],
    attributes: [
      { attributeSlug: 'material', textValues: [ 'Pérola' ] }
    ],
    variants: [
      { sku: 'SF-ACE-023-P', name: null, priceCents: 6990, compareAtPriceCents: null, stock: 2, isActive: true, attributes: [ { attributeSlug: 'tamanho', textValue: 'P' } ] },
      { sku: 'SF-ACE-023-G', name: null, priceCents: 6990, compareAtPriceCents: null, stock: 2, isActive: true, attributes: [ { attributeSlug: 'tamanho', textValue: 'G' } ] }
    ]
  },
  // 9. Variants (3 kits, distinct prices) · Active · Out of Stock (0)
  {
    slug: 'kit-lembrancinha-batismo-dezena-marcador',
    name: 'Kit Lembrancinha de Batismo com Dezena e Marcador em Linho',
    status: 'active',
    sku: null,
    shortDescription: 'Conjunto especial para celebrar o Sacramento do Batismo com dezena e marcador.',
    longDescriptionHtml: DEFAULT_LONG_DESC_HTML,
    priceCents: 11800,
    compareAtPriceCents: null,
    stock: 0,
    images: [
      { url: SEED_IMAGES.presente2, alt: 'Kit Lembrancinha de Batismo' }
    ],
    categories: [
      { categorySlug: 'presentes', subCategorySlugs: [ 'marcadores-de-pagina' ], isPrimary: true, primarySubCategorySlug: 'marcadores-de-pagina' },
      { categorySlug: 'tercos', subCategorySlugs: [ 'dezenas' ], isPrimary: false }
    ],
    tagSlugs: [ 'batismo' ],
    attributes: [],
    variants: [
      { sku: 'SF-PRE-024-KIT10', name: null, priceCents: 11800, compareAtPriceCents: null, stock: 0, isActive: true, attributes: [ { attributeSlug: 'kit', textValue: 'Kit 10 un.' } ] },
      { sku: 'SF-PRE-024-KIT20', name: null, priceCents: 21900, compareAtPriceCents: null, stock: 0, isActive: true, attributes: [ { attributeSlug: 'kit', textValue: 'Kit 20 un.' } ] },
      { sku: 'SF-PRE-024-KIT30', name: null, priceCents: 31500, compareAtPriceCents: null, stock: 0, isActive: true, attributes: [ { attributeSlug: 'kit', textValue: 'Kit 30 un.' } ] }
    ]
  },
  // 10. Simple · Draft · Low Stock (4) · On Sale
  {
    slug: 'livro-tratado-da-verdadeira-devocao-capa-luxo',
    name: 'Livro Tratado da Verdadeira Devoção à Santíssima Virgem — Luxo',
    status: 'draft',
    sku: 'SF-BIB-027',
    shortDescription: 'Clássico da espiritualidade mariana por São Luís Maria Grignion de Montfort.',
    longDescriptionHtml: DEFAULT_LONG_DESC_HTML,
    priceCents: 4990,
    compareAtPriceCents: 6490,
    stock: 4,
    images: [
      { url: SEED_IMAGES.livros, alt: 'Livro Tratado da Verdadeira Devoção' }
    ],
    categories: [
      { categorySlug: 'biblias-e-livros', subCategorySlugs: [ 'santos-e-biografias' ], isPrimary: true, primarySubCategorySlug: 'santos-e-biografias' }
    ],
    tagSlugs: [ 'n-sra-das-gracas' ],
    attributes: []
  },
  // 11. Variants (2 cores) · Draft · In Stock
  {
    slug: 'anjo-da-guarda-infantil-resina-15cm',
    name: 'Anjo da Guarda Infantil em Resina Pintura Suave 15cm',
    status: 'draft',
    sku: null,
    shortDescription: 'Imagem delicada do Anjo da Guarda para quarto infantil e presente de batizado.',
    longDescriptionHtml: DEFAULT_LONG_DESC_HTML,
    priceCents: 9290,
    compareAtPriceCents: null,
    stock: 10,
    images: [
      { url: SEED_IMAGES.resinaClassica, alt: 'Anjo da Guarda Infantil 15cm' }
    ],
    categories: [
      { categorySlug: 'imagens', subCategorySlugs: [ 'anjos' ], isPrimary: true, primarySubCategorySlug: 'anjos' }
    ],
    tagSlugs: [ 'anjo-da-guarda', 'batismo' ],
    attributes: [
      { attributeSlug: 'material', textValues: [ 'Resina' ] },
      { attributeSlug: 'altura', numericValue: 15 }
    ],
    variants: [
      { sku: 'SF-IMG-025-AZUL', name: null, priceCents: 9290, compareAtPriceCents: null, stock: 5, isActive: true, attributes: [ { attributeSlug: 'cor', textValue: 'Azul Celeste' } ] },
      { sku: 'SF-IMG-025-ROSA', name: null, priceCents: 9290, compareAtPriceCents: null, stock: 5, isActive: true, attributes: [ { attributeSlug: 'cor', textValue: 'Rosa Nude' } ] }
    ]
  },
  // 12. Simple · Archived · Out of Stock
  {
    slug: 'imagem-sao-jose-operario-po-de-marmore-20cm',
    name: 'Imagem São José Operário em Pó de Mármore 20cm (Edição Anterior)',
    status: 'archived',
    sku: 'SF-IMG-032',
    shortDescription: 'Escultura de São José Operário em pó de mármore com acabamento fosco.',
    longDescriptionHtml: DEFAULT_LONG_DESC_HTML,
    priceCents: 13490,
    compareAtPriceCents: null,
    stock: 0,
    images: [
      { url: SEED_IMAGES.escultura, alt: 'Imagem São José Operário 20cm' }
    ],
    categories: [
      { categorySlug: 'imagens', subCategorySlugs: [ 'santos-de-devocao' ], isPrimary: true, primarySubCategorySlug: 'santos-de-devocao' }
    ],
    tagSlugs: [ 'sao-jose' ],
    attributes: [
      { attributeSlug: 'material', textValues: [ 'Pó de Mármore' ] },
      { attributeSlug: 'altura', numericValue: 20 }
    ]
  }
];

async function seedAdminUser() {
  // db.ts has already loaded the root .env into process.env.
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if ( !email || !password ) {
    throw new Error( 'ADMIN_EMAIL and ADMIN_PASSWORD must be set in the root .env file' );
  }

  const name = process.env.ADMIN_NAME?.trim() || 'Admin';
  const passwordHash = await new PasswordService().hash( password );
  const existing = await db.orm.public.User.first( { email } );

  if ( existing ) {
    // Re-running the seed after changing ADMIN_PASSWORD in .env resets the password.
    await db.orm.public.User.where( { email } ).update( { name, password: passwordHash } );
    console.log( `Admin user updated: ${ email }` );
  } else {
    await db.orm.public.User.create( { email, name, password: passwordHash } );
    console.log( `Admin user created: ${ email }` );
  }
}

async function seedCategories() {
  let createdCategories = 0;
  let createdSubCategories = 0;

  for ( const item of CATEGORY_SEEDS ) {
    // Idempotent check by slug so existing categories edited in /admin are preserved.
    let category = await db.orm.public.Category.first( { slug: item.slug } );
    if ( !category ) {
      category = await db.orm.public.Category.create( {
        name: item.name,
        slug: item.slug,
        eyebrow: item.eyebrow,
        description: item.description
      } );
      createdCategories += 1;
    }

    for ( const sub of item.subCategories ) {
      const existingSub = await db.orm.public.SubCategory.first( {
        categoryId: category.id,
        slug: sub.slug
      } );
      if ( !existingSub ) {
        await db.orm.public.SubCategory.create( {
          categoryId: category.id,
          name: sub.name,
          slug: sub.slug
        } );
        createdSubCategories += 1;
      }
    }
  }

  console.log( `Categories seed complete (created ${ createdCategories } categories, ${ createdSubCategories } subcategories)` );
}

async function seedTags() {
  let createdTags = 0;
  let updatedTagAliases = 0;

  for ( const item of TAG_SEEDS ) {
    // Idempotent check by slug so existing tags edited in /admin are preserved.
    const existing = await db.orm.public.Tag.first( { slug: item.slug } );
    if ( !existing ) {
      await db.orm.public.Tag.create( {
        name: item.name,
        slug: item.slug,
        group: item.group,
        aliases: item.aliases ?? []
      } );
      createdTags += 1;
    } else if ( existing.aliases.length === 0 && item.aliases && item.aliases.length > 0 ) {
      await db.orm.public.Tag.where( { id: existing.id } ).update( {
        aliases: item.aliases
      } );
      updatedTagAliases += 1;
    }
  }

  console.log( `Tags seed complete (created ${ createdTags } tags, backfilled aliases on ${ updatedTagAliases } tags)` );
}

async function seedAttributes() {
  let createdAttributes = 0;

  for ( const item of ATTRIBUTE_SEEDS ) {
    // Idempotent check by slug so existing attributes edited in /admin are preserved.
    const existing = await db.orm.public.Attribute.first( { slug: item.slug } );
    if ( !existing ) {
      await db.orm.public.Attribute.create( {
        name: item.name,
        slug: item.slug,
        type: item.type,
        values: item.values,
        unit: item.unit,
        isFilterable: item.isFilterable
      } );
      createdAttributes += 1;
    }
  }

  console.log( `Attributes seed complete (created ${ createdAttributes } attributes)` );
}

async function seedProducts() {
  const [ categories, subCategories, tags, attributes ] = await Promise.all( [
    db.orm.public.Category.select( 'id', 'slug' ).all(),
    db.orm.public.SubCategory.select( 'id', 'categoryId', 'slug' ).all(),
    db.orm.public.Tag.select( 'id', 'slug' ).all(),
    db.orm.public.Attribute.select( 'id', 'slug' ).all()
  ] );

  const categoryIdBySlug = new Map( categories.map( ( c ) => [ c.slug, c.id ] ) );
  const subCategoryIdByKey = new Map( subCategories.map( ( s ) => [ `${ s.categoryId }:${ s.slug }`, s.id ] ) );
  const tagIdBySlug = new Map( tags.map( ( t ) => [ t.slug, t.id ] ) );
  const attributeIdBySlug = new Map( attributes.map( ( a ) => [ a.slug, a.id ] ) );

  let createdProducts = 0;

  for ( const item of PRODUCT_SEEDS ) {
    // Idempotent check by slug so existing products edited in /admin are preserved.
    const existing = await db.orm.public.Product.first( { slug: item.slug } );
    if ( existing ) {
      continue;
    }

    const variants = item.variants ?? [];
    const hasVariants = variants.length > 0;
    const resolvedPricing = hasVariants
      ? resolveLowestVariantPricing( variants, item.priceCents )
      : { priceCents: item.priceCents, compareAtPriceCents: item.compareAtPriceCents };
    const resolvedStock = computeEffectiveProductStock( hasVariants, variants, item.stock );

    await db.transaction( async ( tx ) => {
      const created = await tx.orm.public.Product.create( {
        name: item.name,
        slug: item.slug,
        status: item.status,
        sku: hasVariants ? null : item.sku,
        shortDescription: item.shortDescription,
        longDescriptionHtml: item.longDescriptionHtml,
        seoTitle: item.seoTitle ?? null,
        seoDescription: item.seoDescription ?? null,
        priceCents: resolvedPricing.priceCents,
        compareAtPriceCents: resolvedPricing.compareAtPriceCents,
        stock: resolvedStock,
        hasVariants
      } );

      const variantIdBySku = new Map<string, number>();
      for ( const variant of variants ) {
        const createdVariant = await tx.orm.public.ProductVariant.create( {
          productId: created.id,
          sku: variant.sku,
          name: variant.name,
          priceCents: variant.priceCents,
          compareAtPriceCents: variant.compareAtPriceCents,
          stock: variant.stock,
          isActive: variant.isActive
        } );
        variantIdBySku.set( variant.sku, createdVariant.id );

        for ( const vAttr of variant.attributes ) {
          const attributeId = attributeIdBySlug.get( vAttr.attributeSlug );
          if ( attributeId === undefined ) {
            continue;
          }
          await tx.orm.public.ProductVariantAttributeValue.create( {
            variantId: createdVariant.id,
            attributeId,
            textValue: vAttr.textValue
          } );
        }
      }

      for ( const [ index, image ] of item.images.entries() ) {
        await tx.orm.public.ProductImage.create( {
          productId: created.id,
          variantId: image.variantSku ? ( variantIdBySku.get( image.variantSku ) ?? null ) : null,
          url: image.url,
          alt: image.alt,
          backgroundRemoved: false,
          position: index
        } );
      }

      for ( const catLink of item.categories ) {
        const categoryId = categoryIdBySlug.get( catLink.categorySlug );
        if ( categoryId === undefined ) {
          continue;
        }
        await tx.orm.public.ProductCategory.create( {
          productId: created.id,
          categoryId,
          isPrimary: catLink.isPrimary
        } );

        for ( const subSlug of catLink.subCategorySlugs ) {
          const subCategoryId = subCategoryIdByKey.get( `${ categoryId }:${ subSlug }` );
          if ( subCategoryId === undefined ) {
            continue;
          }
          await tx.orm.public.ProductSubCategory.create( {
            productId: created.id,
            subCategoryId,
            isPrimary: catLink.isPrimary && catLink.primarySubCategorySlug === subSlug
          } );
        }
      }

      for ( const tagSlug of item.tagSlugs ) {
        const tagId = tagIdBySlug.get( tagSlug );
        if ( tagId === undefined ) {
          continue;
        }
        await tx.orm.public.ProductTag.create( {
          productId: created.id,
          tagId
        } );
      }

      for ( const pAttr of item.attributes ) {
        const attributeId = attributeIdBySlug.get( pAttr.attributeSlug );
        if ( attributeId === undefined ) {
          continue;
        }
        await tx.orm.public.ProductAttributeValue.create( {
          productId: created.id,
          attributeId,
          textValues: pAttr.textValues ?? [],
          numericValue: pAttr.numericValue ?? null
        } );
      }
    } );

    createdProducts += 1;
  }

  console.log( `Products seed complete (created ${ createdProducts } products)` );
}

async function seed() {
  await seedAdminUser();
  await seedCategories();
  await seedTags();
  await seedAttributes();
  await seedProducts();
}

try {
  await seed();
} catch ( error ) {
  console.error( error );
  process.exitCode = 1;
} finally {
  // The pg pool keeps Node alive until it is closed.
  await db.close();
}
