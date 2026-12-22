import { IsEmail, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  @IsEmail()
  @MaxLength(120)
  email!: string;

  @IsString()
  @MaxLength(200)
  senha!: string;
}

export class UsuarioDto {
  email!: string;
  nome!: string;
}
