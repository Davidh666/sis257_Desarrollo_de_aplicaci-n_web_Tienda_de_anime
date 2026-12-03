import { Test } from '@nestjs/testing';
import { createServiceMock } from '../common/testing/mocks';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController', () => {
  const service = createServiceMock<AuthService, 'login' | 'register'>([
    'login',
    'register',
  ]);
  let controller: AuthController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: service }],
    }).compile();
    controller = module.get(AuthController);
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates login and registration with their DTOs', () => {
    const loginDto = { usuario: 'akira', clave: 'secret' };
    const registerDto = {
      usuario: 'akira',
      clave: 'secret',
      nombreCompleto: 'Akira Tanaka',
    };

    void controller.login(loginDto);
    void controller.register(registerDto);

    expect(service.login).toHaveBeenCalledWith(loginDto);
    expect(service.register).toHaveBeenCalledWith(registerDto);
  });
});
