export type RoleOption = {
  id: number;
  label: string;
  code: string;
  moduleName: string;
};

export type UserRow = {
  id: number;
  userName: string;
  firstName: string;
  lastName: string;
  email: string;
  enabled: boolean;
  rolesLabel: string;
  roleIds: number[];
  /** Sunucudaki rol kodları – aynı kod birden fazla Role Id ile gelince filtre için kullanılır */
  roleCodes: string[];
  rowGuid: string | null;
};

export type UserFilters = {
  userName: string;
  firstName: string;
  lastName: string;
  email: string;
  enabledOnly: 'all' | 'yes' | 'no';
};

export const EMPTY_USER_FILTERS: UserFilters = {
  userName: '',
  firstName: '',
  lastName: '',
  email: '',
  enabledOnly: 'all',
};

export type UserFormDraft = {
  userName: string;
  firstName: string;
  lastName: string;
  email: string;
  title: string;
  defaultLanguage: string;
  phone: string;
  country: string;
  company: string;
  about: string;
  defaultFirmId: string;
  enabled: boolean;
  integrationUser: boolean;
  commercialComm: boolean;
  forcePasswordChange: boolean;
  emailVerified: boolean;
  phoneVerified: boolean;
  passwordVerified: boolean;
  roleIds: number[];
};

export const EMPTY_USER_FORM: UserFormDraft = {
  userName: '',
  firstName: '',
  lastName: '',
  email: '',
  title: '',
  defaultLanguage: '',
  phone: '',
  country: '',
  company: '',
  about: '',
  defaultFirmId: '',
  enabled: true,
  integrationUser: false,
  commercialComm: false,
  forcePasswordChange: false,
  emailVerified: false,
  phoneVerified: false,
  passwordVerified: false,
  roleIds: [],
};
