import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { UsuariosService } from '../usuarios/usuarios.service';
import { JwtService } from '@nestjs/jwt';
import { NotFoundException, UnauthorizedException } from '@nestjs/common';

describe('AuthService', () => {
  let service: AuthService;
  const usuarioService = {
    validate: jest.fn(),
    create: jest.fn(),
    findOne: jest.fn(),
  };
  const jwtService = {
    signAsync: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsuariosService, useValue: usuarioService },
        { provide: JwtService, useValue: jwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('returns a camelCase access token without password data', async () => {
    usuarioService.validate.mockResolvedValue({
      id: 7,
      usuario: 'anime-user',
      nombreCompleto: 'Anime User',
      rol: 'VENDEDOR',
      estado: true,
    });
    jwtService.signAsync.mockResolvedValue('signed-token');

    await expect(
      service.login({ usuario: 'anime-user', clave: 'password' }),
    ).resolves.toEqual({
      id: 7,
      usuario: 'anime-user',
      nombreCompleto: 'Anime User',
      rol: 'VENDEDOR',
      estado: true,
      accessToken: 'signed-token',
      access_token: 'signed-token',
    });
    expect(jwtService.signAsync).toHaveBeenCalledWith({ sub: 7 });
  });

  it('creates a CLIENTE account and returns an authenticated session', async () => {
    usuarioService.create.mockResolvedValue({
      id: 8,
      usuario: 'new-client',
      nombreCompleto: 'New Client',
      rol: 'CLIENTE',
      estado: true,
    });
    jwtService.signAsync.mockResolvedValue('registered-token');

    await expect(
      service.register({
        usuario: 'new-client',
        clave: 'password',
        nombreCompleto: 'New Client',
      }),
    ).resolves.toEqual({
      id: 8,
      usuario: 'new-client',
      nombreCompleto: 'New Client',
      rol: 'CLIENTE',
      estado: true,
      accessToken: 'registered-token',
      access_token: 'registered-token',
    });
    expect(usuarioService.create).toHaveBeenCalledWith(
      expect.objectContaining({ rol: 'CLIENTE', estado: true }),
      'CLIENTE',
    );
    expect(jwtService.signAsync).toHaveBeenCalledWith({ sub: 8 });
  });

  it('accepts active CLIENTE accounts when validating a JWT', async () => {
    const cliente = {
      id: 9,
      usuario: 'cliente01',
      nombreCompleto: 'Cliente Uno',
      rol: 'CLIENTE',
      estado: true,
    };
    usuarioService.findOne.mockResolvedValue(cliente);

    await expect(service.verifyPayload({ sub: 9 })).resolves.toEqual(cliente);
  });

  it('rejects login when the user service rejects the credentials', async () => {
    usuarioService.validate.mockRejectedValue(
      new UnauthorizedException('Usuario o clave incorrectos'),
    );

    await expect(
      service.login({ usuario: 'unknown', clave: 'wrong' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(jwtService.signAsync).not.toHaveBeenCalled();
  });

  it('maps deleted accounts to an invalid-token error', async () => {
    usuarioService.findOne.mockRejectedValue(new NotFoundException());

    await expect(service.verifyPayload({ sub: 99 })).rejects.toThrow(
      new UnauthorizedException('Token inválido'),
    );
  });

  it('rejects inactive accounts and unsupported roles in a token payload', async () => {
    usuarioService.findOne
      .mockResolvedValueOnce({
        id: 10,
        usuario: 'inactive',
        nombreCompleto: 'Inactive',
        rol: 'CLIENTE',
        estado: false,
      })
      .mockResolvedValueOnce({
        id: 11,
        usuario: 'unknown-role',
        nombreCompleto: 'Unknown Role',
        rol: 'OTHER',
        estado: true,
      });

    await expect(service.verifyPayload({ sub: 10 })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(service.verifyPayload({ sub: 11 })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
