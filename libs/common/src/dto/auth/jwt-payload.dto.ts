import { USER_ROLES } from '@app/common/constants/enums';
// import { Role } from 'apps/users/src/entities';

export interface JwtPayload {
  sub: string;
  email: string;
  name: string;
  roles: USER_ROLES[];
  iat?: number;
  exp?: number;
}
