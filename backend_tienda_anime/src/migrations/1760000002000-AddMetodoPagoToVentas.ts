import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddMetodoPagoToVentas1760000002000
  implements MigrationInterface
{
  name = 'AddMetodoPagoToVentas1760000002000';

  async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('ventas'))) return;

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "ventas_metodo_pago_enum" AS ENUM ('EFECTIVO', 'QR');
      EXCEPTION
        WHEN duplicate_object THEN NULL;
      END $$
    `);

    if (!(await queryRunner.hasColumn('ventas', 'metodo_pago'))) {
      await queryRunner.addColumn(
        'ventas',
        new TableColumn({
          name: 'metodo_pago',
          type: 'enum',
          enum: ['EFECTIVO', 'QR'],
          enumName: 'ventas_metodo_pago_enum',
          isNullable: true,
        }),
      );
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasColumn('ventas', 'metodo_pago')) {
      await queryRunner.dropColumn('ventas', 'metodo_pago');
    }
    await queryRunner.query('DROP TYPE IF EXISTS "ventas_metodo_pago_enum"');
  }
}
