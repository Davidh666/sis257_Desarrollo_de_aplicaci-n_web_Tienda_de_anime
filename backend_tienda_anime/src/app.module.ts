import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { resolve } from 'node:path';
import { CategoriasModule } from './categorias/categorias.module';
import { ProductosModule } from './productos/productos.module';
import { UsuariosModule } from './usuarios/usuarios.module';
import { VentasModule } from './ventas/ventas.module';
import { DetalleVentasModule } from './detalle_ventas/detalle_ventas.module';
import { AuthModule } from './auth/auth.module';
import { ConsolidateClientesIntoUsuarios1760000000000 } from './migrations/1760000000000-ConsolidateClientesIntoUsuarios';
import { AddInventoryPurchasesAndBrands1760000001000 } from './migrations/1760000001000-AddInventoryPurchasesAndBrands';
import { AddMetodoPagoToVentas1760000002000 } from './migrations/1760000002000-AddMetodoPagoToVentas';
import { AddProductPurchaseCostsAndSalesCostSnapshot1760000003000 } from './migrations/1760000003000-AddProductPurchaseCostsAndSalesCostSnapshot';
import { MarcasModule } from './marcas/marcas.module';
import { ProveedoresModule } from './proveedores/proveedores.module';
import { ComprasModule } from './compras/compras.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [
        resolve(process.cwd(), 'backend_tienda_anime', '.env'),
        resolve(process.cwd(), '.env'),
      ],
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const portValue = configService.getOrThrow<string>('DB_PORT');
        const port = Number(portValue);
        if (!Number.isInteger(port) || port < 1 || port > 65535) {
          throw new Error('DB_PORT must be an integer between 1 and 65535');
        }

        return {
          type: 'postgres' as const,
          host: configService.getOrThrow<string>('DB_HOST'),
          port,
          username: configService.getOrThrow<string>('DB_USERNAME'),
          password: configService.getOrThrow<string>('DB_PASSWORD'),
          database: configService.getOrThrow<string>('DB_DATABASE'),
          entities: [__dirname + '/**/*.entity{.ts,.js}'],
          migrations: [
            ConsolidateClientesIntoUsuarios1760000000000,
            AddInventoryPurchasesAndBrands1760000001000,
            AddMetodoPagoToVentas1760000002000,
            AddProductPurchaseCostsAndSalesCostSnapshot1760000003000,
          ],
          migrationsRun: true,
          synchronize: true,
          autoLoadEntities: true,
        };
      },
    }),
    CategoriasModule,
    ProductosModule,
    UsuariosModule,
    VentasModule,
    DetalleVentasModule,
    AuthModule,
    MarcasModule,
    ProveedoresModule,
    ComprasModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
