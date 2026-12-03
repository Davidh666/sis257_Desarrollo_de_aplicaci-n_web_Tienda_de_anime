import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Proveedor } from './entities/proveedor.entity';
import { Compra } from '../compras/entities/compra.entity';
import { ProveedoresController } from './proveedores.controller';
import { ProveedoresService } from './proveedores.service';

@Module({
  imports: [TypeOrmModule.forFeature([Proveedor, Compra])],
  controllers: [ProveedoresController],
  providers: [ProveedoresService],
  exports: [TypeOrmModule],
})
export class ProveedoresModule {}
