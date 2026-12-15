import { PasswordService } from '../auth/password.service.js';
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

async function seed() {
  await seedAdminUser();
  await seedCategories();
  await seedTags();
  await seedAttributes();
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
