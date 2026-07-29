import { z } from "zod";

export const roleSchema = z.enum(["ADMIN", "SELLER"]);

export const userCreateSchema = z.object({
  name: z.string().trim().min(2, "El nombre es obligatorio."),
  email: z.string().trim().email("Correo invalido.").toLowerCase(),
  password: z.string().min(8, "La contrasena debe tener al menos 8 caracteres."),
  role: roleSchema,
  imageUrl: z.string().trim().optional().nullable(),
  isActive: z.boolean().default(true),
});

export const userUpdateSchema = z.object({
  name: z.string().trim().min(2, "El nombre es obligatorio.").optional(),
  email: z.string().trim().email("Correo invalido.").toLowerCase().optional(),
  password: z
    .string()
    .optional()
    .transform((value) => (value?.trim() ? value : undefined))
    .pipe(z.string().min(8, "La contrasena debe tener al menos 8 caracteres.").optional()),
  role: roleSchema.optional(),
  imageUrl: z.string().trim().optional().nullable(),
  isActive: z.boolean().optional(),
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2, "El nombre es obligatorio.").optional(),
  email: z.string().trim().email("Correo invalido.").toLowerCase().optional(),
  password: z
    .string()
    .optional()
    .transform((value) => (value?.trim() ? value : undefined))
    .pipe(z.string().min(8, "La contrasena debe tener al menos 8 caracteres.").optional()),
  imageUrl: z.string().trim().optional().nullable(),
});

export const productSchema = z.object({
  name: z.string().trim().min(2, "El nombre es obligatorio."),
  description: z.string().trim().optional().nullable(),
  sku: z.string().trim().min(2, "El SKU es obligatorio."),
  barcode: z.string().trim().optional().nullable(),
  category: z.string().trim().optional().nullable(),
  unit: z.string().trim().min(1, "La unidad es obligatoria."),
  salePrice: z.coerce.number().min(0, "El precio no puede ser negativo."),
  costPrice: z.coerce.number().min(0).optional().nullable(),
  stock: z.coerce.number().int().min(0, "El stock no puede ser negativo."),
  minStock: z.coerce.number().int().min(0, "El stock minimo no puede ser negativo."),
  isActive: z.boolean().default(true),
});

export const saleSchema = z.object({
  requestId: z.string().uuid("Operacion de venta invalida.").optional(),
  amountPaid: z.coerce.number().min(0),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.coerce.number().int().positive(),
      })
    )
    .min(1, "Agrega al menos un producto."),
});

export const quotationSchema = z.object({
  customerName: z.string().trim().max(120, "El nombre del cliente es demasiado largo.").optional(),
  notes: z.string().trim().max(500, "Las notas no pueden superar 500 caracteres.").optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.coerce.number().int().positive().max(9999),
      })
    )
    .min(1, "Agrega al menos un producto.")
    .max(100, "La cotizacion admite hasta 100 productos."),
});
