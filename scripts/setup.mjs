// Prepara o ambiente local. Idempotente.
import { copyFileSync, existsSync } from 'node:fs';

if (!existsSync('.env')) {
  copyFileSync('.env.example', '.env');
  console.log('setup: .env criado a partir de .env.example');
} else {
  console.log('setup: .env já existe, mantido');
}
