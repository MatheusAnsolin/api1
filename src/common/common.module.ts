import { Global, Module } from '@nestjs/common';
import { Relogio } from './relogio.js';

@Global()
@Module({
  providers: [Relogio],
  exports: [Relogio],
})
export class CommonModule {}
