import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Producto } from '../../productos/entities/producto.entity';

@Entity('marcas')
export class Marca {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 80, unique: true })
  nombre: string;

  @Column({ type: 'varchar', length: 30, default: 'FRANQUICIA' })
  tipo: string;

  @Column({ type: 'boolean', default: true })
  estado: boolean;

  @OneToMany(() => Producto, (producto) => producto.marca)
  productos: Producto[];
}
