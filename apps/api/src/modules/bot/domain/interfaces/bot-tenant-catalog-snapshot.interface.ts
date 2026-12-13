export interface BotCatalogServiceOption {
  id: string;
  name: string;
  durationMin: number;
}

export interface BotProfessionalOption {
  id: string;
  name: string;
  serviceIds: string[];
}

export interface BotTenantCatalogSnapshot {
  tenantName: string;
  tenantSlug: string;
  timezone: string;
  services: BotCatalogServiceOption[];
  professionals: BotProfessionalOption[];
}
