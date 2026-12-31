// Shapes returned by the Phase 2 API (see docs/api-documentation.md).

export interface VehicleCategory {
  id: number;
  code: string;
  nameEn: string;
  nameMr: string;
  sortOrder: number;
}

export interface Vehicle {
  id: number;
  slug: string;
  nameEn: string;
  nameMr: string;
  description: string | null;
  imagePath: string | null;
  isActive: boolean;
  categoryId: number;
  category: VehicleCategory;
}

export interface ProductCategory {
  id: number;
  code: string;
  nameEn: string;
  nameMr: string;
}

export interface Categories {
  vehicleCategories: VehicleCategory[];
  productCategories: ProductCategory[];
}

export interface HealthResponse {
  status: string;
  database: string;
  time: string;
}
