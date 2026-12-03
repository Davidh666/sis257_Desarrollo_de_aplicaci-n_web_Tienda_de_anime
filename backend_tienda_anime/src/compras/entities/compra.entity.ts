import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Proveedor } from '../../proveedores/entities/proveedor.entity';
import { Usuario } from '../../usuarios/entities/usuario.entity';
import { DetalleCompra } from './detalle-compra.entity';

export type CompraEstado = 'COMPLETADA' | 'ANULADA';

@Entity('compras')
export class Compra {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 30, unique: true })
  correlativo: string;

  @CreateDateColumn({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  fecha: Date;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  total: number;

  @Column({ name: 'proveedor_id', type: 'int' })
  proveedorId: number;

  @Column({ name: 'usuario_id', type: 'int' })
  usuarioId: number;

  @Column({ type: 'varchar', length: 20, default: 'COMPLETADA' })
  estado: CompraEstado;

  @ManyToOne(() => Proveedor, (proveedor) => proveedor.compras, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'proveedor_id' })
  proveedor: Proveedor;

  @ManyToOne(() => Usuario, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'usuario_id' })
  usuario: Usuario;

  @OneToMany(() => DetalleCompra, (detalle) => detalle.compra, {
    cascade: true,
  })
  detalles: DetalleCompra[];
}
