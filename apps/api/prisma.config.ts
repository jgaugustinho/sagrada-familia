import { config } from 'dotenv';
import { definePrismaConfig } from '@prisma/cli-engine';
import { defineConfig as ormConfig, postgres18, postgresDriver } from '@prisma/orm-postgres/config';

config( { path: '../../.env', quiet: true } );

export default definePrismaConfig( {
  orm: ormConfig( {
    contract: {
      path: './src/prisma/contract.prisma',
      requiredCapabilities: [ ...postgres18, ...postgresDriver ],
    },
    db: {
      connection: process.env[ 'DATABASE_URL' ]!,
    },
  } ),
} );