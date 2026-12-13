export interface ProfessionalProps {
  id: string;
  tenantId: string;
  name: string;
  bio: string | null;
  photoUrl: string | null;
  active: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export class Professional {
  readonly id: string;
  readonly tenantId: string;
  readonly name: string;
  readonly bio: string | null;
  readonly photoUrl: string | null;
  readonly active: boolean;
  readonly sortOrder: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: ProfessionalProps) {
    this.id = props.id;
    this.tenantId = props.tenantId;
    this.name = props.name;
    this.bio = props.bio;
    this.photoUrl = props.photoUrl;
    this.active = props.active;
    this.sortOrder = props.sortOrder;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }
}
