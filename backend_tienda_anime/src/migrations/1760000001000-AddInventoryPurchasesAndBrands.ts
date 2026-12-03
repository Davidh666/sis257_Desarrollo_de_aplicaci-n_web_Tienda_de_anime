import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableColumn,
  TableForeignKey,
} from 'typeorm';

export class AddInventoryPurchasesAndBrands1760000001000
  implements MigrationInterface
{
  name = 'AddInventoryPurchasesAndBrands1760000001000';

  async up(queryRunner: QueryRunner): Promise<void> {
    if (
      !(await queryRunner.hasTable('productos')) ||
      !(await queryRunner.hasTable('usuarios'))
    ) {
      return;
    }

    if (!(await queryRunner.hasTable('marcas'))) {
      await queryRunner.createTable(
        new Table({
          name: 'marcas',
          columns: [
            { name: 'id', type: 'integer', isPrimary: true, isGenerated: true, generationStrategy: 'increment' },
            { name: 'nombre', type: 'varchar', length: '80', isUnique: true, isNullable: false },
            { name: 'tipo', type: 'varchar', length: '30', default: "'FRANQUICIA'", isNullable: false },
            { name: 'estado', type: 'boolean', default: true, isNullable: false },
          ],
        }),
      );
    }

    if (!(await queryRunner.hasColumn('productos', 'marca_id'))) {
      await queryRunner.addColumn('productos', new TableColumn({
        name: 'marca_id',
        type: 'integer',
        isNullable: true,
      }));
    }
    const productsTable = await queryRunner.getTable('productos');
    if (
      productsTable &&
      !productsTable.foreignKeys.some((key) => key.columnNames.includes('marca_id'))
    ) {
      await queryRunner.createForeignKey(
        'productos',
        new TableForeignKey({
          name: 'FK_productos_marca',
          columnNames: ['marca_id'],
          referencedTableName: 'marcas',
          referencedColumnNames: ['id'],
          onDelete: 'SET NULL',
        }),
      );
    }

    if (!(await queryRunner.hasTable('proveedores'))) {
      await queryRunner.createTable(
        new Table({
          name: 'proveedores',
          columns: [
            { name: 'id', type: 'integer', isPrimary: true, isGenerated: true, generationStrategy: 'increment' },
            { name: 'nombre', type: 'varchar', length: '120', isNullable: false },
            { name: 'nit_ruc', type: 'varchar', length: '30', isUnique: true, isNullable: true },
            { name: 'telefono', type: 'varchar', length: '30', isNullable: true },
            { name: 'email', type: 'varchar', length: '120', isNullable: true },
            { name: 'direccion', type: 'varchar', length: '255', isNullable: true },
            { name: 'estado', type: 'boolean', default: true, isNullable: false },
          ],
        }),
      );
    }

    if (!(await queryRunner.hasTable('compras'))) {
      await queryRunner.createTable(
        new Table({
          name: 'compras',
          columns: [
            { name: 'id', type: 'integer', isPrimary: true, isGenerated: true, generationStrategy: 'increment' },
            { name: 'correlativo', type: 'varchar', length: '30', isUnique: true, isNullable: false },
            { name: 'fecha', type: 'timestamp', default: 'CURRENT_TIMESTAMP', isNullable: false },
            { name: 'total', type: 'decimal', precision: 10, scale: 2, isNullable: false },
            { name: 'proveedor_id', type: 'integer', isNullable: false },
            { name: 'usuario_id', type: 'integer', isNullable: false },
            { name: 'estado', type: 'varchar', length: '20', default: "'COMPLETADA'", isNullable: false },
          ],
          foreignKeys: [
            new TableForeignKey({
              name: 'FK_compras_proveedor',
              columnNames: ['proveedor_id'],
              referencedTableName: 'proveedores',
              referencedColumnNames: ['id'],
              onDelete: 'RESTRICT',
            }),
            new TableForeignKey({
              name: 'FK_compras_usuario',
              columnNames: ['usuario_id'],
              referencedTableName: 'usuarios',
              referencedColumnNames: ['id'],
              onDelete: 'RESTRICT',
            }),
          ],
        }),
      );
    }

    if (!(await queryRunner.hasTable('detalle_compras'))) {
      await queryRunner.createTable(
        new Table({
          name: 'detalle_compras',
          columns: [
            { name: 'id', type: 'integer', isPrimary: true, isGenerated: true, generationStrategy: 'increment' },
            { name: 'compra_id', type: 'integer', isNullable: false },
            { name: 'producto_id', type: 'integer', isNullable: false },
            { name: 'cantidad', type: 'integer', isNullable: false },
            { name: 'costo_unitario', type: 'decimal', precision: 10, scale: 2, isNullable: false },
            { name: 'subtotal', type: 'decimal', precision: 10, scale: 2, isNullable: false },
          ],
          foreignKeys: [
            new TableForeignKey({
              name: 'FK_detalle_compras_compra',
              columnNames: ['compra_id'],
              referencedTableName: 'compras',
              referencedColumnNames: ['id'],
              onDelete: 'CASCADE',
            }),
            new TableForeignKey({
              name: 'FK_detalle_compras_producto',
              columnNames: ['producto_id'],
              referencedTableName: 'productos',
              referencedColumnNames: ['id'],
              onDelete: 'RESTRICT',
            }),
          ],
        }),
      );
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasTable('detalle_compras')) {
      await queryRunner.dropTable('detalle_compras');
    }
    if (await queryRunner.hasTable('compras')) {
      await queryRunner.dropTable('compras');
    }
    if (await queryRunner.hasTable('proveedores')) {
      await queryRunner.dropTable('proveedores');
    }
    if (await queryRunner.hasColumn('productos', 'marca_id')) {
      const table = await queryRunner.getTable('productos');
      const foreignKey = table?.foreignKeys.find((key) =>
        key.columnNames.includes('marca_id'),
      );
      if (foreignKey) await queryRunner.dropForeignKey('productos', foreignKey);
      await queryRunner.dropColumn('productos', 'marca_id');
    }
    if (await queryRunner.hasTable('marcas')) {
      await queryRunner.dropTable('marcas');
    }
  }
}
