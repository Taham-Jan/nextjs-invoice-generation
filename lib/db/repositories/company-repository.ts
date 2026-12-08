import Company, { ICompany } from "../models/company";
import { BaseRepository } from "@/lib/api/base-repository";

class CompanyRepository extends BaseRepository<ICompany> {
  constructor() {
    super(Company);
  }

  async findByName(name: string): Promise<ICompany | null> {
    return this.findOne({ name } as any);
  }
}

export const companyRepository = new CompanyRepository();

export const findAllCompanies = (activeOnly?: boolean) => companyRepository.findAll(activeOnly);
export const findCompanyById = (id: string) => companyRepository.findById(id);
export const findCompanyByName = (name: string) => companyRepository.findByName(name);
export const createCompany = (data: any) => companyRepository.create(data);
export const updateCompany = (id: string, data: any) => companyRepository.update(id, data);
export const deleteCompany = (id: string) => companyRepository.softDelete(id);
export const hardDeleteCompany = (id: string) => companyRepository.hardDelete(id);
