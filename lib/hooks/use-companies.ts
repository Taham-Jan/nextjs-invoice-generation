import { createEntityHooks } from "./use-entity";
import { Company, CreateCompanyInput, UpdateCompanyInput } from "@/types/company";

export const {
  keys: companyKeys,
  useList: useCompanies,
  useDetail: useCompany,
  useCreate: useCreateCompany,
  useUpdate: useUpdateCompany,
  useDelete: useDeleteCompany,
} = createEntityHooks<Company, CreateCompanyInput, UpdateCompanyInput>({
  entityName: "company",
  endpoint: "/companies",
  responseKey: "companies",
});
