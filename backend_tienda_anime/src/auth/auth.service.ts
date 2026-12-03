import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { UsuariosService } from '../usuarios/usuarios.service';
import { JwtService } from '@nestjs/jwt';
import { AuthLoginDto } from './dto/auth-login.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { RegisterUsuarioDto } from '../usuarios/dto/register-usuario.dto';
import { CreateUsuarioDto } from '../usuarios/dto/create-usuario.dto';
import { AuthLoginResponseDto } from './dto/auth-login-response.dto';

@Injectable()
export class AuthService {
  constructor(
    private usuarioService: UsuariosService,
    private jwtService: JwtService,
  ) {}

  async login(
    authLoginDto: AuthLoginDto,
  ): Promise<AuthLoginResponseDto> {
    const { usuario, clave } = authLoginDto;
    const usuarioOk = await this.usuarioService.validate(usuario, clave);

    return this.createSession(usuarioOk);
  }

  async register(
    registerUsuarioDto: RegisterUsuarioDto,
  ): Promise<AuthLoginResponseDto> {
    const createUsuarioDto: CreateUsuarioDto = {
      usuario: registerUsuarioDto.usuario,
      clave: registerUsuarioDto.clave,
      nombreCompleto: registerUsuarioDto.nombreCompleto,
      rol: 'CLIENTE',
      estado: true,
      nitCi: registerUsuarioDto.nitCi,
      telefono: registerUsuarioDto.telefono,
      email: registerUsuarioDto.email,
    };
    const usuario = await this.usuarioService.create(
      createUsuarioDto,
      'CLIENTE',
    );
    return this.createSession(usuario);
  }

  private async createSession(
    usuario: Pick<
      Usuario,
      'id' | 'usuario' | 'nombreCompleto' | 'rol' | 'estado'
    >,
  ): Promise<AuthLoginResponseDto> {
    const accessToken = await this.getAccessToken({ sub: usuario.id });
    return {
      id: usuario.id,
      usuario: usuario.usuario,
      nombreCompleto: usuario.nombreCompleto,
      rol: usuario.rol,
      estado: usuario.estado,
      accessToken,
      access_token: accessToken,
    };
  }

  async getAccessToken(payload: JwtPayload) {
    return this.jwtService.signAsync(payload);
  }

  async verifyPayload(payload: JwtPayload): Promise<Usuario> {
    let usuario: Usuario;
    try {
      usuario = await this.usuarioService.findOne(payload.sub);
    } catch (error: unknown) {
      if (error instanceof NotFoundException) {
        throw new UnauthorizedException('Token inválido');
      }
      throw error;
    }

    if (
      !usuario.estado ||
      !['ADMINISTRADOR', 'VENDEDOR', 'CLIENTE'].includes(usuario.rol)
    ) {
      throw new UnauthorizedException('La cuenta no está habilitada');
    }

    return usuario;
  }
}
