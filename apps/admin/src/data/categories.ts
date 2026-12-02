export const CATEGORY_NAME_MAX_LENGTH = 60;
export const CATEGORY_SLUG_MAX_LENGTH = 80;
export const CATEGORY_EYEBROW_MAX_LENGTH = 45;
export const CATEGORY_DESCRIPTION_MAX_LENGTH = 260;
export const CATEGORY_SEO_TITLE_RECOMMENDED_LENGTH = 60;
export const CATEGORY_SEO_DESCRIPTION_RECOMMENDED_LENGTH = 160;

export interface AdminSubCategory {
  id: string;
  parentId: string;
  name: string;
  slug: string;
  seoTitle?: string;
  seoDescription?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  eyebrow: string;
  description: string;
  megaMenuImageUrl: string;
  seoTitle?: string;
  seoDescription?: string;
  subCategories: AdminSubCategory[];
  createdAt: string;
  updatedAt: string;
}

export type AdminCategoryInput = Omit<AdminCategory, 'id' | 'subCategories' | 'createdAt' | 'updatedAt'>;
export type AdminSubCategoryInput = Omit<AdminSubCategory, 'id' | 'parentId' | 'createdAt' | 'updatedAt'>;

interface CategorySeedSubItem {
  slug: string;
  name: string;
}

interface CategorySeedItem {
  slug: string;
  name: string;
  eyebrow: string;
  description: string;
  megaMenuImageUrl: string;
  subCategories: CategorySeedSubItem[];
  createdDaysAgo: number;
  updatedDaysAgo: number;
}

const DAY_MS = 86_400_000;

const daysAgoIso = ( daysAgo: number, baseMs: number ): string => {
  return new Date( baseMs - daysAgo * DAY_MS ).toISOString();
};

const CATEGORY_SEEDS: CategorySeedItem[] = [
  {
    slug: 'imagens',
    name: 'Imagens',
    eyebrow: 'Arte Sacra & Escultura',
    description: 'Esculturas selecionadas com reverência e acabamento artesanal para abençoar o seu oratório e fortalecer a oração em família.',
    megaMenuImageUrl: 'https://images.unsplash.com/photo-1512389142860-9c449e58a543?auto=format&fit=crop&w=800&q=80',
    subCategories: [
      { slug: 'presepios', name: 'Presépios' },
      { slug: 'sagrada-familia', name: 'Sagrada Família' },
      { slug: 'nossa-senhora', name: 'Nossa Senhora' },
      { slug: 'santos-de-devocao', name: 'Santos de Devoção' },
      { slug: 'anjos', name: 'Anjos' }
    ],
    createdDaysAgo: 280,
    updatedDaysAgo: 14
  },
  {
    slug: 'tercos',
    name: 'Terços',
    eyebrow: 'Oração Diária',
    description: 'Terços, rosários e dezenas em madeira nobre, cristal lapidado, pérola e hematita para acompanhar cada mistério com devoção.',
    megaMenuImageUrl: 'https://images.unsplash.com/photo-1561738506-604920ddde0b?auto=format&fit=crop&w=800&q=80',
    subCategories: [
      { slug: 'tercos-tradicionais', name: 'Terços Tradicionais' },
      { slug: 'tercos-de-pulso', name: 'Terços de Pulso' },
      { slug: 'rosarios', name: 'Rosários' },
      { slug: 'dezenas', name: 'Dezenas' },
      { slug: 'tercos-infantis', name: 'Terços Infantis' }
    ],
    createdDaysAgo: 275,
    updatedDaysAgo: 19
  },
  {
    slug: 'biblias-e-livros',
    name: 'Bíblias & Livros',
    eyebrow: 'Palavra & Formação',
    description: 'Edições da Sagrada Escritura e obras de espiritualidade católica selecionadas para nutrir a fé no lar e na catequese.',
    megaMenuImageUrl: 'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?auto=format&fit=crop&w=800&q=80',
    subCategories: [
      { slug: 'espiritualidade', name: 'Espiritualidade' },
      { slug: 'familia-e-casais', name: 'Família e Casais' },
      { slug: 'santos-e-biografias', name: 'Santos e Biografias' },
      { slug: 'catequese', name: 'Catequese' },
      { slug: 'oracoes-e-novenas', name: 'Orações e Novenas' }
    ],
    createdDaysAgo: 270,
    updatedDaysAgo: 23
  },
  {
    slug: 'decoracao',
    name: 'Decoração',
    eyebrow: 'Igreja Doméstica',
    description: 'Crucifixos, capelinhas, mandalas e adornos devocionais que transformam cada ambiente da casa em um refúgio de paz.',
    megaMenuImageUrl: 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=800&q=80',
    subCategories: [
      { slug: 'enfeites-de-porta', name: 'Enfeites de Porta' },
      { slug: 'mandalas', name: 'Mandalas' },
      { slug: 'crucifixos-de-parede', name: 'Crucifixos de Parede' },
      { slug: 'capelinhas', name: 'Capelinhas' },
      { slug: 'quadros', name: 'Quadros' }
    ],
    createdDaysAgo: 265,
    updatedDaysAgo: 30
  },
  {
    slug: 'camisetas',
    name: 'Camisetas',
    eyebrow: 'Moda Católica',
    description: 'Peças em algodão confortável com estampas evangelizadoras inspiradas na Sagrada Família, em Nossa Senhora e nos santos.',
    megaMenuImageUrl: 'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?auto=format&fit=crop&w=800&q=80',
    subCategories: [
      { slug: 'santissima-trindade', name: 'Santíssima Trindade' },
      { slug: 'nossa-senhora', name: 'Nossa Senhora' },
      { slug: 'santos', name: 'Santos' },
      { slug: 'frases-biblicas', name: 'Frases Bíblicas' }
    ],
    createdDaysAgo: 260,
    updatedDaysAgo: 42
  },
  {
    slug: 'acessorios',
    name: 'Acessórios',
    eyebrow: 'Sinais de Fé',
    description: 'Medalhas, escapulários, pulseiras e pequenos lembretes cotidianos da proteção de Deus para usar e presentear.',
    megaMenuImageUrl: 'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=800&q=80',
    subCategories: [
      { slug: 'pulseiras', name: 'Pulseiras' },
      { slug: 'escapularios', name: 'Escapulários de Porta e Pessoal' },
      { slug: 'medalhas', name: 'Medalhas' },
      { slug: 'correntes', name: 'Correntes' }
    ],
    createdDaysAgo: 255,
    updatedDaysAgo: 35
  },
  {
    slug: 'velas',
    name: 'Velas',
    eyebrow: 'Luz & Oração',
    description: 'Velas votivas, perfumadas e sacramentais preparadas para iluminar momentos de prece, vigília e celebrações especiais.',
    megaMenuImageUrl: 'https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=800&q=80',
    subCategories: [
      { slug: 'velas-de-7-dias', name: 'Velas de 7 Dias' },
      { slug: 'velas-votivas', name: 'Velas Votivas (Palito)' },
      { slug: 'velas-perfumadas', name: 'Velas Perfumadas' }
    ],
    createdDaysAgo: 250,
    updatedDaysAgo: 50
  },
  {
    slug: 'presentes',
    name: 'Presentes',
    eyebrow: 'Lembranças & Kits',
    description: 'Presentes com significado eterno e conjuntos especiais prontos para celebrar Batismo, Primeira Eucaristia e Matrimônio.',
    megaMenuImageUrl: 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=800&q=80',
    subCategories: [
      { slug: 'canecas', name: 'Canecas' },
      { slug: 'chaveiros', name: 'Chaveiros' },
      { slug: 'marcadores-de-pagina', name: 'Marcadores de Página' }
    ],
    createdDaysAgo: 245,
    updatedDaysAgo: 60
  }
];

export const createInitialCategories = (): AdminCategory[] => {
  const baseMs = Date.now();

  return CATEGORY_SEEDS.map( ( seed ) => {
    const categoryId = `cat-${ seed.slug }`;
    const createdAt = daysAgoIso( seed.createdDaysAgo, baseMs );
    const updatedAt = daysAgoIso( seed.updatedDaysAgo, baseMs );

    return {
      id: categoryId,
      name: seed.name,
      slug: seed.slug,
      eyebrow: seed.eyebrow,
      description: seed.description,
      megaMenuImageUrl: seed.megaMenuImageUrl,
      subCategories: seed.subCategories.map( ( sub ) => ( {
        id: `sub-${ seed.slug }-${ sub.slug }`,
        parentId: categoryId,
        name: sub.name,
        slug: sub.slug,
        createdAt,
        updatedAt
      } ) ),
      createdAt,
      updatedAt
    };
  } );
};

export const findCategoryBySlug = ( list: AdminCategory[], slug: string ): AdminCategory | undefined => {
  return list.find( ( category ) => category.slug === slug );
};

export const findSubCategoryBySlug = (
  list: AdminCategory[],
  categorySlug: string,
  subCategorySlug: string
): AdminSubCategory | undefined => {
  return findCategoryBySlug( list, categorySlug )?.subCategories.find( ( sub ) => sub.slug === subCategorySlug );
};
