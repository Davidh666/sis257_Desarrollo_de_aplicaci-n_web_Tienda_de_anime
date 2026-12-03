import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddProductPurchaseCostsAndSalesCostSnapshot1760000003000
  implements MigrationInterface
{
  name = 'AddProductPurchaseCostsAndSalesCostSnapshot1760000003000';

  async up(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasTable('productos')) {
      if (!(await queryRunner.hasColumn('productos', 'precio_compra'))) {
        await queryRunner.addColumn(
          'productos',
          new TableColumn({
            name: 'precio_compra',
            type: 'decimal',
            precision: 10,
            scale: 2,
            isNullable: true,
          }),
        );
      }

      if (
        (await queryRunner.hasTable('compras')) &&
        (await queryRunner.hasTable('detalle_compras'))
      ) {
        await queryRunner.query(`
          UPDATE "productos" AS "producto"
          SET "precio_compra" = (
            SELECT "detalle_compra"."costo_unitario"
            FROM "detalle_compras" AS "detalle_compra"
            INNER JOIN "compras" AS "compra"
              ON "compra"."id" = "detalle_compra"."compra_id"
            WHERE "detalle_compra"."producto_id" = "producto"."id"
              AND "compra"."estado" = 'COMPLETADA'
            ORDER BY "compra"."fecha" DESC, "compra"."id" DESC, "detalle_compra"."id" DESC
            LIMIT 1
          )
          WHERE "producto"."precio_compra" IS NULL
        `);
      }
    }

    if (
      (await queryRunner.hasTable('detalle_ventas')) &&
      !(await queryRunner.hasColumn('detalle_ventas', 'costo_unitario'))
    ) {
      await queryRunner.addColumn(
        'detalle_ventas',
        new TableColumn({
          name: 'costo_unitario',
          type: 'decimal',
          precision: 10,
          scale: 2,
          isNullable: true,
        }),
      );
    }

    if (
      (await queryRunner.hasTable('detalle_ventas')) &&
      (await queryRunner.hasTable('ventas')) &&
      (await queryRunner.hasTable('compras')) &&
      (await queryRunner.hasTable('detalle_compras'))
    ) {
      await queryRunner.query(`
        UPDATE "detalle_ventas" AS "detalle_venta"
        SET "costo_unitario" = (
          SELECT "detalle_compra"."costo_unitario"
          FROM "ventas" AS "venta"
          INNER JOIN "detalle_compras" AS "detalle_compra"
            ON "detalle_compra"."producto_id" = "detalle_venta"."producto_id"
          INNER JOIN "compras" AS "compra"
            ON "compra"."id" = "detalle_compra"."compra_id"
          WHERE "venta"."id" = "detalle_venta"."venta_id"
            AND "compra"."estado" = 'COMPLETADA'
            AND "compra"."fecha" < "venta"."fecha"
          ORDER BY "compra"."fecha" DESC, "compra"."id" DESC, "detalle_compra"."id" DESC
          LIMIT 1
        )
        WHERE "detalle_venta"."costo_unitario" IS NULL
      `);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (
      (await queryRunner.hasTable('detalle_ventas')) &&
      (await queryRunner.hasColumn('detalle_ventas', 'costo_unitario'))
    ) {
      await queryRunner.dropColumn('detalle_ventas', 'costo_unitario');
    }
    if (
      (await queryRunner.hasTable('productos')) &&
      (await queryRunner.hasColumn('productos', 'precio_compra'))
    ) {
      await queryRunner.dropColumn('productos', 'precio_compra');
    }
  }
}
