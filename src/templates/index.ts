import type { StoreTemplate } from "@/types";
import { grocery } from "./grocery";
import { apparel } from "./apparel";
import { beauty } from "./beauty";
import { arcade } from "./arcade";
import { bakery } from "./bakery";

/**
 * The template registry. Adding a category is one file plus one line here.
 * Nothing in the 3D layer is hardcoded to a category.
 */
export const templates: Record<string, StoreTemplate> = {
  arcade,
  bakery,
  grocery,
  apparel,
  beauty,
};

export const templateList: StoreTemplate[] = Object.values(templates);

export function getTemplate(id: string | undefined): StoreTemplate {
  return (id && templates[id]) || grocery;
}
