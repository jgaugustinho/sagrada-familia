import { config } from 'dotenv';
import { definePrismaConfig } from '@prisma/cli-engine';
import { defineConfig as ormConfig } from '@prisma/orm-postgres/config';

config( { path: '../../.env' } );

export default definePrismaConfig( {
  orm: ormConfig( {
    contract: './src/prisma/contract.prisma',
    db: {
      connection: process.env[ 'DATABASE_URL' ]!,
    },
  } ),
} );