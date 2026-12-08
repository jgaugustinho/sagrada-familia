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

async function seed() {
  await seedAdminUser();
  await seedCategories();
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
