import { createEntityHooks } from "./use-entity";
import { Product, CreateProductInput, UpdateProductInput } from "@/types/product";

export const {
  keys: productKeys,
  useList: useProducts,
  useDetail: useProduct,
  useCreate: useCreateProduct,
  useUpdate: useUpdateProduct,
  useDelete: useDeleteProduct,
} = createEntityHooks<Product, CreateProductInput, UpdateProductInput>({
  entityName: "product",
  endpoint: "/products",
  responseKey: "products",
});
