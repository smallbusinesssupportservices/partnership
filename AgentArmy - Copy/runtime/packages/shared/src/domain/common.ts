import { z } from "zod";

export const IdSchema = z
  .string()
  .min(1)
  .refine((v) => !v.includes("/"), "Id must not contain '/'");

export const IsoDateSchema = z.string();

export const EntityMetaSchema = z.object({
  createdAt: IsoDateSchema,
  updatedAt: IsoDateSchema,
});
